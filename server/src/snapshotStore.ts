import { fetchScoreboard, fetchStandings } from "./espn.js";
import { buildConferences } from "./derive.js";
import { broadcastStore } from "./broadcastStore.js";
import { config } from "./config.js";
import { describeError } from "./describeError.js";
import { withDeadline } from "./deadline.js";
import { assembleTeamSchedule } from "./teamSchedule.js";
import type {
  PostseasonGame,
  PostseasonRound,
  ScoreboardGame,
  Snapshot,
  TeamSchedule,
  WeekView,
} from "./types.js";

const REGULAR_SEASON_WEEKS = 18;

/** A manual refresh inside this window is answered from what we already have. */
const MIN_MANUAL_REFRESH_MS = 5_000;

interface CachedWeek {
  games: ScoreboardGame[];
  fetchedAt: number;
  /** A week whose games have all finished never changes again. */
  settled: boolean;
  byeTeams: string[];
}

/** One cache for every week of either season type. */
function weekKey(seasonType: number, week: number): string {
  return `${seasonType}:${week}`;
}

const SEASON_TYPE_LABEL: Record<number, string> = { 1: "Preseason", 2: "Regular season", 3: "Postseason" };

/** ESPN's postseason weeks. Week 4 is the Pro Bowl, which isn't a round. */
const POSTSEASON_WEEKS: [number, PostseasonRound][] = [
  [1, "wildcard"],
  [2, "divisional"],
  [3, "championship"],
  [5, "superbowl"],
];

export class SnapshotStore {
  private snapshot: Snapshot | null = null;
  private weeks = new Map<string, CachedWeek>();
  /** The season those weeks belong to. */
  private weeksOf: number | null = null;

  private listeners = new Set<(snapshot: Snapshot) => void>();
  private timer: NodeJS.Timeout | null = null;
  /** The poll in flight, which a second caller joins rather than starting another. */
  private refreshing: Promise<void> | null = null;
  /** When the last poll finished, either way. */
  private lastPollAt = Date.now();

  get current(): Snapshot | null {
    return this.snapshot;
  }

  /**
   * Whether the loop is still going round: a poll has finished, well or badly,
   * within the longest gap a working loop leaves between two.
   *
   * Not the same as fresh data. ESPN being down for an hour is a failing poll
   * every minute and a page marked stale, which is the loop working. This is
   * false only when nothing finishes at all, which no reader can tell from a
   * table that still looks current. `/api/health` answers 503 on it, so Docker
   * and Pulse can.
   */
  get polling(): boolean {
    return Date.now() - this.lastPollAt < config.pollDeadlineMs + config.refreshMs + 60_000;
  }

  subscribe(listener: (snapshot: Snapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    void this.refresh();
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /**
   * Poll now, because a reader asked.
   *
   * An installed app has no pull-to-refresh, so the header has a button — and a
   * button that only re-reads what the server already had would do nothing
   * visible when the last poll was a minute ago. This goes upstream instead.
   *
   * Two things keep it from becoming a way to hammer ESPN: `refresh()` joins
   * the poll already in flight rather than starting a second, and a poll that
   * happened within the last few seconds is treated as good enough. Both mean the answer
   * to "refresh" is sometimes "you already have it", which is the correct
   * answer and costs nobody a request.
   */
  async refreshNow(): Promise<Snapshot | null> {
    const age = this.snapshot ? Date.now() - this.snapshot.generatedAt : Infinity;
    if (age > MIN_MANUAL_REFRESH_MS) await this.refresh();
    return this.snapshot;
  }

  private schedule(delayMs: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), delayMs);
  }

  private async weekGames(season: number, week: number): Promise<ScoreboardGame[]> {
    const cached = this.weeks.get(weekKey(2, week));
    if (cached?.settled) return cached.games;
    if (cached && Date.now() - cached.fetchedAt < config.scheduleTtlMs) return cached.games;

    const payload = await fetchScoreboard({ season, seasonType: 2, week }, config.requestTimeoutMs);
    const settled = payload.games.length > 0 && payload.games.every((g) => g.state === "post");
    this.weeks.set(weekKey(2, week), {
      games: payload.games,
      fetchedAt: Date.now(),
      settled,
      byeTeams: payload.byeTeams,
    });
    return payload.games;
  }

  /**
   * Playoff games as they're actually played. Unlike regular-season weeks these
   * are re-fetched until every game in the round is final — a round in progress
   * is exactly when someone is watching the bracket.
   */
  private async fetchPostseason(season: number): Promise<PostseasonGame[]> {
    const out: PostseasonGame[] = [];

    for (const [week, round] of POSTSEASON_WEEKS) {
      const cached = this.weeks.get(weekKey(3, week));
      if (cached?.settled) {
        out.push(...cached.games.map((g) => ({ ...g, round })));
        continue;
      }
      try {
        const payload = await fetchScoreboard({ season, seasonType: 3, week }, config.requestTimeoutMs);
        const settled = payload.games.length > 0 && payload.games.every((g) => g.state === "post");
        this.weeks.set(weekKey(3, week), {
          games: payload.games,
          fetchedAt: Date.now(),
          settled,
          byeTeams: payload.byeTeams,
        });
        out.push(...payload.games.map((g) => ({ ...g, round })));
      } catch {
        if (cached) out.push(...cached.games.map((g) => ({ ...g, round })));
      }
    }

    return out;
  }

  /**
   * Any week, for the browser. Shares the cache the poll loop already fills, so
   * asking for the current week costs nothing and a settled week is fetched
   * once ever.
   */
  async week(seasonType: number, week: number): Promise<WeekView> {
    const season = this.snapshot?.season.year ?? config.season ?? new Date().getFullYear();
    const key = weekKey(seasonType, week);
    const cached = this.weeks.get(key);
    const label =
      this.snapshot?.calendar.find((c) => c.seasonType === seasonType && c.week === week)?.label ??
      `Week ${week}`;

    // Settled weeks are frozen. Everything else has a short life: kickoff times
    // and odds move, and the live week is refreshed by the poll loop anyway.
    const ttl = cached?.settled ? Number.POSITIVE_INFINITY : config.weekTtlMs;
    const fresh =
      cached && Date.now() - cached.fetchedAt < ttl
        ? cached
        : await (async () => {
            const payload = await fetchScoreboard(
              { season, seasonType, week },
              config.requestTimeoutMs
            );
            const settled = payload.games.length > 0 && payload.games.every((g) => g.state === "post");
            const entry = {
              games: payload.games,
              fetchedAt: Date.now(),
              settled,
              byeTeams: payload.byeTeams,
            };
            this.weeks.set(key, entry);
            return entry;
          })();

    // Broadcasts are annotated on the way out rather than stored: they come from
    // a different source on a different clock, and a settled week never needs
    // them. The store below is cached and swallows its own failures, so a bad
    // day of listings costs a badge and nothing else.
    const { games, broadcasts } = await broadcastStore.annotate(week, fresh.games);

    return {
      seasonType,
      week,
      label,
      games,
      byeTeams: fresh.byeTeams,
      settled: fresh.settled,
      broadcasts,
    };
  }

  /**
   * One team's whole season, in order — this season's.
   *
   * The weeks come from the same per-week cache everything else here uses, so
   * whatever the poll loop has already read costs nothing. `assembleTeamSchedule`
   * holds the rest, shared with the archive.
   */
  teamSchedule(abbr: string): Promise<TeamSchedule> {
    return assembleTeamSchedule({
      abbr,
      season: this.snapshot?.season.year ?? config.season ?? new Date().getFullYear(),
      week: (seasonType, week) => this.week(seasonType, week),
      // Already in the snapshot; no need to ask again.
      postseason: this.snapshot?.postseason ?? [],
    });
  }

  private refresh(): Promise<void> {
    this.refreshing ??= this.poll().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private async poll(): Promise<void> {
    try {
      // Every request below has its own deadline. This one is for the poll as
      // a whole, so that nothing in it, request or not, can hold the loop.
      const snapshot = await withDeadline(config.pollDeadlineMs, () => this.read());
      this.publish(snapshot);
      this.schedule(snapshot.live ? config.liveRefreshMs : config.refreshMs);
    } catch (error) {
      console.error("[clinch] refresh failed:", describeError(error));
      if (this.snapshot) this.publish({ ...this.snapshot, stale: true });
      this.schedule(Math.min(config.refreshMs, 60_000));
    } finally {
      this.lastPollAt = Date.now();
    }
  }

  /** One poll's worth of reading, as a snapshot nobody has seen yet. */
  private async read(): Promise<Snapshot> {
    // Always ask unpinned: it's the only call that reports which week the
    // league is actually on. Asking it for a specific season without a week
    // is not the same question — ESPN reads `dates=YYYY` as the calendar
    // year, and hands back January's games from the *previous* season.
    const live = await fetchScoreboard({}, config.requestTimeoutMs);
    const pinnedToPast = config.season !== null && config.season !== live.season;
    const season = config.season ?? live.season;
    const seasonType = pinnedToPast ? 2 : live.seasonType;

    // The week cache knows no years, and a settled week is kept for good. A
    // server that runs into the next season must not show last year's week 1.
    if (this.weeksOf !== season) {
      this.weeks.clear();
      this.weeksOf = season;
    }

    const currentWeek = pinnedToPast
      ? REGULAR_SEASON_WEEKS
      : seasonType === 1
        ? 0
        : seasonType === 3
          ? REGULAR_SEASON_WEEKS
          : live.week;

    // The live response is this week's games — but only when "this week" is
    // the week we're rendering. For a pinned season every week is fetched by
    // number instead.
    const liveIsCurrent = !pinnedToPast && seasonType === 2;
    if (liveIsCurrent) {
      this.weeks.set(weekKey(2, currentWeek), {
        games: live.games,
        fetchedAt: Date.now(),
        settled: live.games.length > 0 && live.games.every((g) => g.state === "post"),
        byeTeams: live.byeTeams,
      });
    }

    // Weeks 1..N feed recent form; the week after feeds "next game". Settled
    // weeks are only ever fetched once, so steady state is one request here.
    const wanted: number[] = [];
    for (let w = 1; w <= Math.min(currentWeek + 1, REGULAR_SEASON_WEEKS); w++) {
      if (!liveIsCurrent || w !== currentWeek) wanted.push(w);
    }
    const allGames: ScoreboardGame[] = liveIsCurrent ? [...live.games] : [];
    for (const week of wanted) {
      try {
        allGames.push(...(await this.weekGames(season, week)));
      } catch {
        // A single missing week costs us some form history, not the page.
      }
    }

    // There is no postseason to read during a regular season, so don't ask.
    const postseason =
      pinnedToPast || seasonType === 3 ? await this.fetchPostseason(season) : [];

    const standings = await fetchStandings(config.season, config.requestTimeoutMs);
    const conferences = buildConferences(standings, allGames);
    const weekGames = allGames.filter((g) => g.week === (currentWeek || 1));
    const anyLive = weekGames.some((g) => g.state === "in");

    return {
      generatedAt: Date.now(),
      season: { year: season, type: seasonType, label: SEASON_TYPE_LABEL[seasonType] ?? "Season" },
      week: {
        number: currentWeek,
        label: seasonType === 2 ? `Week ${currentWeek}` : (SEASON_TYPE_LABEL[seasonType] ?? "Season"),
        total: REGULAR_SEASON_WEEKS,
      },
      live: anyLive,
      stale: false,
      conferences,
      games: weekGames,
      postseason,
      calendar: live.calendar,
      archiveSeasons: config.archiveSeasons.filter((y) => y !== season),
      currentSeason: season,
    };
  }

  private publish(snapshot: Snapshot): void {
    this.snapshot = snapshot;
    for (const listener of this.listeners) listener(snapshot);
  }
}
