/**
 * The Stats view's numbers, built when somebody opens it.
 *
 * On demand rather than in the poll loop, and never in the snapshot: sixteen
 * requests upstream every 25 seconds would be rude, and the snapshot is pushed
 * to every reader whether or not they ever open this tab.
 */
import { config } from "./config.js";
import { describeError } from "./describeError.js";
import {
  PLAYER_STATS,
  fetchGames,
  fetchPlayers,
  fetchTeams,
  gamesPerTeam,
  seasonFacts,
} from "./stats.js";
import type { LeagueStats, PlayerStatKey } from "./types.js";

/** How long an answer is good for. A finished season's is good for ever. */
const LIVE_MS = 5 * 60_000;
const QUIET_MS = 30 * 60_000;
/** Something was missing, or a game just ended: worth asking again soon. */
const SOON_MS = 60_000;

/** Players at once: twelve lists, and this is somebody else's server. */
const BATCH = 4;

interface Entry {
  stats: LeagueStats;
  complete: boolean;
  fetchedAt: number;
  /** Which results it was built on; see `season()`. */
  results: string;
}

export async function buildStats(season: number): Promise<{ stats: LeagueStats; complete: boolean }> {
  const timeout = config.requestTimeoutMs;
  const games = await fetchGames(season, timeout);
  const stats: LeagueStats = {
    season,
    throughWeek: games.at(-1)?.week ?? 0,
    players: {},
    teams: null,
    facts: seasonFacts(games),
  };
  // Before the first kickoff there is nothing to ask for.
  if (games.length === 0) return { stats, complete: true };

  let complete = true;
  /** One list that fails costs that list, not the page. */
  const attempt = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (error) {
      complete = false;
      console.error(`[clinch] stats ${season} ${what} failed:`, describeError(error));
    }
  };

  const played = gamesPerTeam(games);
  const keys = Object.keys(PLAYER_STATS) as PlayerStatKey[];
  const teams = attempt("teams", async () => {
    stats.teams = await fetchTeams(season, timeout);
  });
  for (let i = 0; i < keys.length; i += BATCH) {
    await Promise.all(
      keys.slice(i, i + BATCH).map((key) =>
        attempt(key, async () => {
          stats.players[key] = await fetchPlayers(season, key, played, timeout);
        }),
      ),
    );
  }
  await teams;
  return { stats, complete };
}

export class StatsStore {
  private entries = new Map<number, Entry>();
  private inFlight = new Map<number, Promise<LeagueStats>>();

  constructor(
    private readonly build = buildStats,
    private readonly now = Date.now,
  ) {}

  /** A finished season: built once, and again only while something is missing. */
  archived(year: number): Promise<LeagueStats> {
    return this.get(year, "final", Infinity);
  }

  /**
   * The season being played. `results` names the results so far, so a game that
   * has just ended is counted within a minute instead of half an hour.
   */
  season(year: number, results: string, live: boolean): Promise<LeagueStats> {
    return this.get(year, results, live ? LIVE_MS : QUIET_MS);
  }

  private async get(year: number, results: string, ttl: number): Promise<LeagueStats> {
    const entry = this.entries.get(year);
    if (entry) {
      const settled = entry.complete && entry.results === results;
      if (this.now() - entry.fetchedAt < (settled ? ttl : SOON_MS)) return entry.stats;
    }

    const running = this.inFlight.get(year);
    if (running) return running;

    const request = this.build(year)
      .then(({ stats, complete }) => {
        // Half an answer never replaces a whole one.
        const kept = !complete && entry?.complete ? entry.stats : stats;
        this.entries.set(year, { stats: kept, complete, fetchedAt: this.now(), results });
        return kept;
      })
      .catch((error: unknown) => {
        // An old copy beats an error page when the upstream blips.
        if (entry) return entry.stats;
        throw error;
      })
      .finally(() => this.inFlight.delete(year));

    this.inFlight.set(year, request);
    return request;
  }
}
