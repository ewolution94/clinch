import express from "express";
import type { Response } from "express";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { createCensus } from "./census.js";
import { createFeedback } from "./feedback.js";
import { describeError } from "./describeError.js";
import { gameEvent, googleCalendarPage, toIcs, type GameEvent } from "./calendar.js";
import type { Request } from "express";
import { SnapshotStore } from "./snapshotStore.js";
import { GameDetailStore } from "./gameDetailStore.js";
import { archiveStore } from "./archiveStore.js";
import { StatsStore } from "./statsStore.js";
import { teamMeta } from "./teams.js";
// Folio's side of Dashboard's config channel, vendored with the client's elements.
import { createConfig } from "../../client/vendor/ewo/elements/config-server.js";

const here = dirname(fileURLToPath(import.meta.url));
const clientDist = join(here, "..", "..", "client", "dist");

const store = new SnapshotStore();
store.start();

const games = new GameDetailStore();
const stats = new StatsStore();

const app = express();
app.disable("x-powered-by");

// Visit counts: /_e.js and /_e go to Census (census.ts) before anything else can answer them.
const census = createCensus({ target: config.census, site: "clinch" });
app.use((req, res, next) => {
  census(req, res).then((handled) => {
    if (!handled) next();
  }, next);
});

// The feedback button's script and its reports go to Dashboard (feedback.ts), likewise first.
const feedback = createFeedback({ target: config.dashboard, site: "clinch" });
app.use((req, res, next) => {
  feedback(req, res).then((handled) => {
    if (!handled) next();
  }, next);
});

app.get("/api/health", (_req, res) => {
  const snapshot = store.current;
  // A poll loop that has stopped serves a table that looks current and isn't,
  // and nothing on the page can tell. 503 is what Docker and Pulse can tell.
  const ok = store.polling;
  res.status(ok ? 200 : 503).json({
    ok,
    ready: snapshot !== null,
    stale: snapshot?.stale ?? null,
    updatedAt: snapshot?.generatedAt ?? null,
  });
});

app.get("/api/snapshot", (_req, res) => {
  const snapshot = store.current;
  if (!snapshot) {
    res.status(503).json({ error: "warming up" });
    return;
  }
  // Live data, and the offline shell keeps its own copy — a browser holding a
  // second one behind our back is how a stale table arrives looking current.
  res.setHeader("cache-control", "no-store");
  res.json(snapshot);
});

/**
 * Poll upstream now. The installed app has no pull-to-refresh, so its header
 * has a button, and this is what that button asks for. Rate-limited in the
 * store: a poll from the last few seconds is answered as-is.
 */
app.post("/api/refresh", async (_req, res) => {
  try {
    const snapshot = await store.refreshNow();
    if (!snapshot) {
      res.status(503).json({ error: "warming up" });
      return;
    }
    res.setHeader("cache-control", "no-store");
    res.json(snapshot);
  } catch (error) {
    console.error("[clinch] manual refresh failed:", describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

app.get("/api/week/:seasonType/:week", async (req, res) => {
  const seasonType = Number.parseInt(req.params.seasonType, 10);
  const week = Number.parseInt(req.params.week, 10);
  // Both land in an upstream URL, so both are checked rather than trusted.
  if ((seasonType !== 2 && seasonType !== 3) || !Number.isFinite(week) || week < 1 || week > 25) {
    res.status(400).json({ error: "bad week" });
    return;
  }

  try {
    res.setHeader("cache-control", "no-store");
    res.json(await store.week(seasonType, week));
  } catch (error) {
    console.error("[clinch] week failed:", describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

/**
 * A finished season. Built once and then held, because it cannot change — so
 * unlike everything else here it is worth letting a browser keep a copy too.
 */
app.get("/api/season/:year", async (req, res) => {
  const year = Number.parseInt(req.params.year, 10);
  if (!archiveStore.offers(year)) {
    res.status(404).json({ error: "no such season" });
    return;
  }

  try {
    const snapshot = await archiveStore.snapshot(year);
    // One with a gap in it is worth showing, not worth keeping.
    res.setHeader("cache-control", archiveStore.isWhole(year) ? "public, max-age=86400" : "no-store");
    // Added here rather than baked into the cached season: which year is
    // current changes, and a finished season does not.
    res.json({ ...snapshot, currentSeason: store.current?.season.year ?? year });
  } catch (error) {
    console.error(`[clinch] season ${year} failed:`, describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

app.get("/api/season/:year/week/:seasonType/:week", async (req, res) => {
  const year = Number.parseInt(req.params.year, 10);
  const seasonType = Number.parseInt(req.params.seasonType, 10);
  const week = Number.parseInt(req.params.week, 10);
  if (!archiveStore.offers(year)) {
    res.status(404).json({ error: "no such season" });
    return;
  }
  // Both land in an upstream URL, so both are checked rather than trusted.
  if ((seasonType !== 2 && seasonType !== 3) || !Number.isFinite(week) || week < 1 || week > 25) {
    res.status(400).json({ error: "bad week" });
    return;
  }

  try {
    const view = await archiveStore.week(year, seasonType, week);
    // Only once there is an answer: set before, it would go out on the error too.
    res.setHeader("cache-control", "public, max-age=86400");
    res.json(view);
  } catch (error) {
    console.error(`[clinch] season ${year} week failed:`, describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

/** The regular season's statistics so far. See statsStore.ts for how fresh. */
app.get("/api/stats", async (_req, res) => {
  const snapshot = store.current;
  if (!snapshot) {
    res.status(503).json({ error: "warming up" });
    return;
  }
  const finished = snapshot.games.filter((g) => g.state === "post").length;

  try {
    const season = await stats.season(
      snapshot.season.year,
      `${snapshot.week.number}:${finished}`,
      snapshot.live,
    );
    res.setHeader("cache-control", "no-store");
    res.json(season);
  } catch (error) {
    console.error("[clinch] stats failed:", describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

/** The same for a season that is over. */
app.get("/api/season/:year/stats", async (req, res) => {
  const year = Number.parseInt(req.params.year, 10);
  if (!archiveStore.offers(year)) {
    res.status(404).json({ error: "no such season" });
    return;
  }

  try {
    const season = await stats.archived(year);
    // An hour, not a day like the season's other pages: a list ESPN didn't
    // answer for is left out, and shouldn't stay out for that long.
    res.setHeader("cache-control", "public, max-age=3600");
    res.json(season);
  } catch (error) {
    console.error(`[clinch] season ${year} stats failed:`, describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

/**
 * One team's season in order. The abbreviation is checked against the 32 we
 * know rather than passed along, since it decides which games are read out.
 */
app.get("/api/team/:abbr/schedule", async (req, res) => {
  const abbr = req.params.abbr.toUpperCase();
  if (!teamMeta(abbr)) {
    res.status(404).json({ error: "no such team" });
    return;
  }

  try {
    res.setHeader("cache-control", "no-store");
    res.json(await store.teamSchedule(abbr));
  } catch (error) {
    console.error(`[clinch] team schedule ${abbr} failed:`, describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

/** The same, for a season that is over. Its weeks live in the archive store. */
app.get("/api/season/:year/team/:abbr/schedule", async (req, res) => {
  const year = Number.parseInt(req.params.year, 10);
  const abbr = req.params.abbr.toUpperCase();
  if (!archiveStore.offers(year)) {
    res.status(404).json({ error: "no such season" });
    return;
  }
  if (!teamMeta(abbr)) {
    res.status(404).json({ error: "no such team" });
    return;
  }

  try {
    // A finished season cannot change, so this is worth holding on to.
    const schedule = await archiveStore.teamSchedule(year, abbr);
    res.setHeader("cache-control", archiveStore.isWhole(year) ? "public, max-age=86400" : "no-store");
    res.json(schedule);
  } catch (error) {
    console.error(
      `[clinch] season ${year} team schedule ${abbr} failed:`,
      describeError(error),
    );
    res.status(502).json({ error: "upstream unavailable" });
  }
});

app.get("/api/game/:id", async (req, res) => {
  const { id } = req.params;
  // The id lands in an upstream URL, so it is checked rather than trusted.
  if (!/^\d{6,12}$/.test(id)) {
    res.status(400).json({ error: "bad game id" });
    return;
  }

  try {
    res.setHeader("cache-control", "no-store");
    res.json(await games.get(id));
  } catch (error) {
    console.error("[clinch] game detail failed:", describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

/**
 * One game as a calendar entry, for both calendar routes. Null for an id that
 * isn't a game id — it lands in an upstream URL, so it is checked, not trusted.
 */
async function loadGameEvent(req: Request<{ id: string }>): Promise<GameEvent | null> {
  const { id } = req.params;
  if (!/^\d{6,12}$/.test(id)) return null;
  const lang = req.query.lang === "de" ? "de" : "en";
  const detail = await games.get(id);
  // The channel lives on the week's scoreboard, not in the game summary. If
  // that lookup fails the entry is still worth having, just without it.
  const week =
    (detail.seasonType === 2 || detail.seasonType === 3) && detail.week >= 1 && detail.week <= 25
      ? await store.week(detail.seasonType, detail.week).catch(() => null)
      : null;
  const game = week?.games.find((g) => g.id === id);
  const origin = `${req.get("x-forwarded-proto") ?? req.protocol}://${req.get("host")}`;
  // Off by default in the app's settings, so the entry leaves the channel out too.
  const germanTv = req.query.tv !== "off";
  return gameEvent({ detail, game, lang, origin, germanTv });
}

app.get("/api/game/:id/calendar.ics", async (req, res) => {
  try {
    const event = await loadGameEvent(req);
    if (!event) {
      res.status(400).json({ error: "bad game id" });
      return;
    }
    res.setHeader("content-type", "text/calendar; charset=utf-8");
    /*
     * Safari turns an *inline* calendar into its "Add to Calendar" sheet, and
     * would only download an attachment — so it gets inline. Every other
     * browser ignores the sheet and does nothing visible with inline: on
     * Chrome for iOS the tap looked like it had failed. As an attachment they
     * show their download UI, which can be opened into a calendar from there.
     */
    const ua = req.get("user-agent") ?? "";
    const safari =
      /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|FxiOS|Android/.test(ua);
    res.setHeader(
      "content-disposition",
      `${safari ? "inline" : "attachment"}; filename="${event.filename}"`,
    );
    res.setHeader("cache-control", "no-store");
    res.send(toIcs(event));
  } catch (error) {
    console.error("[clinch] calendar failed:", describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

app.get("/api/game/:id/google-calendar", async (req, res) => {
  try {
    const event = await loadGameEvent(req);
    if (!event) {
      res.status(400).json({ error: "bad game id" });
      return;
    }
    // A page that forwards itself rather than a redirect — see calendar.ts.
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.send(googleCalendarPage(event, req.query.lang === "de" ? "de" : "en"));
  } catch (error) {
    console.error("[clinch] google calendar failed:", describeError(error));
    res.status(502).json({ error: "upstream unavailable" });
  }
});

/**
 * Open event streams. An SSE response is a connection that by design never
 * finishes, so `server.close()` — which waits for connections to end — would
 * wait on them forever. Shutdown has to end them itself.
 */
const streams = new Set<() => void>();

app.get("/api/stream", (req, res) => {
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    // Cloudflare and nginx both buffer SSE without this.
    "x-accel-buffering": "no",
  });

  const send = (snapshot: unknown) => res.write(`data: ${JSON.stringify(snapshot)}\n\n`);
  if (store.current) send(store.current);

  const unsubscribe = store.subscribe(send);
  const heartbeat = setInterval(() => res.write(": ping\n\n"), 25_000);

  const close = () => {
    clearInterval(heartbeat);
    unsubscribe();
    streams.delete(close);
    res.end();
  };

  streams.add(close);
  req.on("close", close);
});

if (existsSync(clientDist)) {
  /*
   * Dashboard's values for Clinch (the theme, language and motion a device that
   * hasn't picked starts from), checked against the manifest the build copies
   * from client/public/ewo.config.json. Until Dashboard answers, and whenever
   * it's down or DASHBOARD_URL is empty, the built-in ones: the page as it
   * ships. Never part of /api/health — Dashboard being down must not turn
   * Clinch red.
   */
  const dashboard = createConfig({
    manifest: JSON.parse(readFileSync(join(clientDist, "ewo.config.json"), "utf8")),
    url: config.dashboard,
  });
  void dashboard.start();

  // The page carries the values as #ewo-config, so it is kept for the current
  // values (and build) only.
  const shellFile = join(clientDist, "index.html");
  let shell = { key: "", body: "" };
  const sendShell = (res: Response) => {
    const key = `${dashboard.etag()}:${statSync(shellFile).mtimeMs}`;
    if (shell.key !== key) shell = { key, body: dashboard.inject(readFileSync(shellFile, "utf8")) };
    // What sendFile said about it before, so caching is as it was.
    res.setHeader("cache-control", "public, max-age=0");
    res.type("html").send(shell.body);
  };

  // Before the static files, which would otherwise answer / with the plain file.
  app.get(["/", "/index.html"], (_req, res) => sendShell(res));
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders(res, path) {
        // Vite fingerprints everything under /assets; logos are content-stable.
        if (path.includes("/assets/") || path.includes("/logos/")) {
          res.setHeader("cache-control", "public, max-age=31536000, immutable");
        }
      },
    })
  );
  // A file that isn't there is a 404, never the page: a browser, the service worker and Cloudflare
  // would all keep that page as the script or the picture it was asked for.
  app.use(["/assets", "/logos", "/fonts", "/icons", "/splash"], (_req, res) => {
    res.status(404).setHeader("cache-control", "no-store").type("text").send("Not found");
  });
  app.get(/^(?!\/api\/).*/, (_req, res) => sendShell(res));
} else {
  console.warn(`[clinch] no client build at ${clientDist} — API only`);
}

const server = app.listen(config.port, () => {
  console.log(`[clinch] listening on :${config.port}`);
});

/**
 * Shutdown used to hang whenever anyone had the page open.
 *
 * `server.close()` stops accepting new connections and then waits for the
 * existing ones to end — but an SSE stream never ends, so with a single browser
 * tab connected the callback never ran and the process sat there. Pressing
 * Ctrl+C again didn't help: each press called `server.close(cb)` again, and each
 * call registers another one-shot `close` listener, which is where
 * "MaxListenersExceededWarning: 11 close listeners added to [Server]" came from.
 * The warning was the symptom; the open stream was the cause.
 *
 * In a container it showed up as every restart taking the full ten seconds
 * before Docker gave up on SIGTERM and sent SIGKILL.
 */
let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) {
    // A second signal means the reader is no longer asking politely — and
    // returning here is what stops the listeners from stacking up.
    console.warn(`[clinch] ${signal} again — exiting now`);
    process.exit(1);
  }
  shuttingDown = true;
  console.log(`[clinch] ${signal} — shutting down`);

  store.stop();
  for (const close of [...streams]) close();

  server.close(() => process.exit(0));
  // Keep-alive sockets with nothing in flight would otherwise hold the door.
  server.closeIdleConnections();

  // Nothing here is worth waiting on: no writes, no disk, no state. If the
  // drain hasn't finished shortly, drop what's left and go. Unref'd so a clean
  // shutdown still exits immediately rather than sitting out the grace period.
  setTimeout(() => {
    console.warn("[clinch] drain timed out — forcing exit");
    server.closeAllConnections();
    process.exit(0);
  }, 3_000).unref();
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => shutdown(signal));
}
