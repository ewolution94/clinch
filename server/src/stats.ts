/**
 * League statistics: what ESPN sends, cut down to what the Stats view shows.
 *
 * Three sources, sixteen requests, all public and undocumented like the rest:
 *
 *  - **Players**, one sorted request per stat. ESPN also has a `leaders`
 *    endpoint with every category in one answer, and it isn't used on purpose:
 *    it is 2.5 MB, and asked for a past season it answers 500 to anything above
 *    the top eight or nine. This one answers for every season on the list, with
 *    the team the player was on *that* year (checked 2026-12-22: the same top
 *    tens as `leaders` for all eleven stats it has in common).
 *  - **Teams**, one request for all 32, with each team's own numbers and its
 *    opponents' (`splitId` 0 and 900). What a defence allows is what its
 *    opponents managed.
 *  - **The season's games**, for the eight facts about the season. Those are
 *    worked out here from final scores; ESPN has no such list.
 *
 * Everything below `fetch…` is pure, so it is tested on small made-up inputs.
 */
import { SITE, getJson } from "./espn.js";
import type {
  FactGame,
  PlayerStatKey,
  PlayerStatRow,
  SeasonFacts,
  TeamStatKey,
  TeamStatRow,
} from "./types.js";

const STATISTICS = "https://site.web.api.espn.com/apis/common/v3/sports/football/nfl/statistics";

/** How many players a list holds. */
const TOP = 10;

/**
 * The NFL's own rule for who counts in the passer rating: 14 throws for every
 * game his team has played. ESPN's sorted list doesn't apply it, and without it
 * the lead belongs to whoever came on for two good quarters.
 */
const THROWS_PER_GAME = 14;

interface RawCategory {
  name: string;
  splitId?: string;
  values?: (number | null)[];
}
interface RawNames {
  name: string;
  names?: string[];
}
interface RawAthletes {
  categories?: RawNames[];
  athletes?: {
    athlete: {
      displayName: string;
      teamShortName?: string;
      position?: { abbreviation?: string };
    };
    categories: RawCategory[];
  }[];
}
interface RawTeams {
  categories?: RawNames[];
  teams?: { team: { abbreviation: string }; categories: RawCategory[] }[];
}

/** Reads one number out of ESPN's parallel arrays of names and values. */
function reader(names: RawNames[] | undefined) {
  const index = new Map<string, number>();
  for (const category of names ?? []) {
    category.names?.forEach((stat, i) => index.set(`${category.name.toLowerCase()}.${stat}`, i));
  }
  return (categories: RawCategory[], category: string, stat: string, split?: string): number | null => {
    const at = index.get(`${category.toLowerCase()}.${stat}`);
    if (at === undefined) return null;
    const found = categories.find(
      (c) =>
        c.name.toLowerCase() === category.toLowerCase() &&
        (split === undefined || c.splitId === split),
    );
    const value = found?.values?.[at];
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  };
}

/** One decimal: what is printed is also what is compared, so equal numbers tie. */
const tenth = (value: number): number => Math.round(value * 10) / 10;

/* ----------------------------------------------------------------- players */

export const PLAYER_STATS: Record<PlayerStatKey, [category: string, stat: string]> = {
  passingYards: ["passing", "passingYards"],
  passingTouchdowns: ["passing", "passingTouchdowns"],
  passerRating: ["passing", "QBRating"],
  rushingYards: ["rushing", "rushingYards"],
  rushingTouchdowns: ["rushing", "rushingTouchdowns"],
  receivingYards: ["receiving", "receivingYards"],
  receptions: ["receiving", "receptions"],
  receivingTouchdowns: ["receiving", "receivingTouchdowns"],
  sacks: ["defensive", "sacks"],
  interceptions: ["defensiveInterceptions", "interceptions"],
  tackles: ["defensive", "totalTackles"],
  touchdowns: ["scoring", "totalTouchdowns"],
};

export function parsePlayers(
  raw: RawAthletes,
  key: PlayerStatKey,
  gamesPlayed: ReadonlyMap<string, number>,
): PlayerStatRow[] {
  const read = reader(raw.categories);
  const [category, stat] = PLAYER_STATS[key];
  const rows: PlayerStatRow[] = [];

  for (const { athlete, categories } of raw.athletes ?? []) {
    const value = read(categories, category, stat);
    const team = athlete.teamShortName;
    if (value === null || value <= 0 || !team) continue;
    if (key === "passerRating") {
      const throws = read(categories, "passing", "passingAttempts") ?? 0;
      if (throws < THROWS_PER_GAME * (gamesPlayed.get(team) ?? Infinity)) continue;
    }
    rows.push({
      name: athlete.displayName,
      position: athlete.position?.abbreviation ?? "",
      team,
      value: tenth(value),
    });
  }

  return rows.sort((a, b) => b.value - a.value).slice(0, TOP);
}

export async function fetchPlayers(
  season: number,
  key: PlayerStatKey,
  gamesPlayed: ReadonlyMap<string, number>,
  timeoutMs: number,
): Promise<PlayerStatRow[]> {
  // The rating needs everyone who threw, because who counts is decided here.
  const limit = key === "passerRating" ? 100 : TOP;
  const raw = await getJson<RawAthletes>(
    `${STATISTICS}/byathlete?season=${season}&seasontype=2&limit=${limit}&sort=${PLAYER_STATS[key].join(".")}:desc`,
    timeoutMs,
  );
  const rows = parsePlayers(raw, key, gamesPlayed);
  if (rows.length === 0) throw new Error(`no players for ${key} in ${season}`);
  return rows;
}

/* ------------------------------------------------------------------- teams */

const OWN = "0";
const OPPONENT = "900";

/** `best` is which end of the list leads: fewer points allowed is better. */
export const TEAM_STATS: Record<
  TeamStatKey,
  { category: string; stat: string; split: string; best: "high" | "low" }
> = {
  points: { category: "passing", stat: "totalPointsPerGame", split: OWN, best: "high" },
  pointsAllowed: { category: "passing", stat: "totalPointsPerGame", split: OPPONENT, best: "low" },
  yards: { category: "passing", stat: "netYardsPerGame", split: OWN, best: "high" },
  yardsAllowed: { category: "passing", stat: "netYardsPerGame", split: OPPONENT, best: "low" },
  passing: { category: "passing", stat: "netPassingYardsPerGame", split: OWN, best: "high" },
  rushing: { category: "rushing", stat: "rushingYardsPerGame", split: OWN, best: "high" },
  thirdDowns: { category: "miscellaneous", stat: "thirdDownConvPct", split: OWN, best: "high" },
  turnovers: { category: "miscellaneous", stat: "turnOverDifferential", split: OWN, best: "high" },
  // The sacks a team made are the ones its opponents' passers took.
  sacks: { category: "passing", stat: "sacks", split: OPPONENT, best: "high" },
  penalties: { category: "miscellaneous", stat: "totalPenaltyYards", split: OWN, best: "low" },
};

export function parseTeams(raw: RawTeams): Record<TeamStatKey, TeamStatRow[]> {
  const read = reader(raw.categories);
  const out = {} as Record<TeamStatKey, TeamStatRow[]>;
  for (const key of Object.keys(TEAM_STATS) as TeamStatKey[]) {
    const { category, stat, split, best } = TEAM_STATS[key];
    out[key] = (raw.teams ?? [])
      .flatMap(({ team, categories }) => {
        const value = read(categories, category, stat, split);
        return value === null ? [] : [{ team: team.abbreviation, value: tenth(value) }];
      })
      .sort((a, b) => (best === "high" ? b.value - a.value : a.value - b.value));
  }
  return out;
}

export async function fetchTeams(
  season: number,
  timeoutMs: number,
): Promise<Record<TeamStatKey, TeamStatRow[]>> {
  const teams = parseTeams(
    await getJson<RawTeams>(
      `${STATISTICS}/byteam?season=${season}&seasontype=2&limit=32`,
      timeoutMs,
    ),
  );
  if (teams.points.length === 0) throw new Error(`no team stats for ${season}`);
  return teams;
}

/* ------------------------------------------------------------------ season */

/** A finished game, with its quarters: a comeback is in how it got there. */
export interface PlayedGame extends FactGame {
  neutral: boolean;
  overtime: boolean;
  homeQuarters: number[];
  awayQuarters: number[];
}

interface RawGames {
  events?: {
    id: string;
    season?: { year?: number; type?: number };
    week?: { number?: number };
    competitions: {
      neutralSite?: boolean;
      status?: { period?: number; type?: { state?: string; completed?: boolean } };
      competitors: {
        homeAway: "home" | "away";
        team: { abbreviation: string };
        score?: string;
        linescores?: { value?: number }[];
      }[];
    }[];
  }[];
}

export function parseGames(raw: RawGames, season: number): PlayedGame[] {
  return (raw.events ?? []).flatMap((event) => {
    // `dates=2026` is the calendar year, so it brings last January's games too.
    if (event.season?.year !== season || event.season.type !== 2) return [];
    const game = event.competitions[0];
    // `completed` as well: a game called off is "post" too, and never played.
    if (game?.status?.type?.state !== "post" || game.status.type.completed === false) return [];
    const home = game.competitors.find((c) => c.homeAway === "home");
    const away = game.competitors.find((c) => c.homeAway === "away");
    if (!home || !away) return [];
    const quarters = (side: typeof home) => (side.linescores ?? []).map((l) => l.value ?? 0);
    return [
      {
        id: event.id,
        week: event.week?.number ?? 0,
        home: home.team.abbreviation,
        away: away.team.abbreviation,
        homeScore: Number(home.score ?? 0),
        awayScore: Number(away.score ?? 0),
        neutral: game.neutralSite === true,
        overtime: (game.status.period ?? 4) > 4,
        homeQuarters: quarters(home),
        awayQuarters: quarters(away),
      },
    ];
  });
}

/**
 * Every finished regular-season game of a season.
 *
 * ESPN takes a year here but not a range of dates, and a season's last two
 * weeks are played in the next year, so those are asked for by number.
 */
export async function fetchGames(season: number, timeoutMs: number): Promise<PlayedGame[]> {
  const answers = await Promise.all(
    ["limit=400", "week=17", "week=18"].map((query) =>
      getJson<RawGames>(`${SITE}/scoreboard?dates=${season}&seasontype=2&${query}`, timeoutMs),
    ),
  );
  const games = new Map<string, PlayedGame>();
  for (const raw of answers) for (const game of parseGames(raw, season)) games.set(game.id, game);
  return [...games.values()].sort((a, b) => a.week - b.week);
}

/** Eight points is one score in this sport: a touchdown and a two-point try. */
const ONE_SCORE = 8;

const margin = (g: FactGame) => Math.abs(g.homeScore - g.awayScore);
const total = (g: FactGame) => g.homeScore + g.awayScore;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

const fact = ({ id, week, home, away, homeScore, awayScore }: PlayedGame): FactGame => ({
  id,
  week,
  home,
  away,
  homeScore,
  awayScore,
});

/** The first game to reach the most of something; null when none has any. */
function most(games: PlayedGame[], measure: (g: PlayedGame) => number): PlayedGame | null {
  let best: PlayedGame | null = null;
  for (const game of games) {
    if (measure(game) > (best ? measure(best) : 0)) best = game;
  }
  return best;
}

/** How far behind the winner was, at the end of the quarter it was worst. */
function trailed(game: PlayedGame): { by: number; after: 1 | 2 | 3 } {
  let by = 0;
  let after: 1 | 2 | 3 = 1;
  if (margin(game) > 0) {
    const homeWon = game.homeScore > game.awayScore;
    const winner = homeWon ? game.homeQuarters : game.awayQuarters;
    const loser = homeWon ? game.awayQuarters : game.homeQuarters;
    for (const quarter of [1, 2, 3] as const) {
      const behind = sum(loser.slice(0, quarter)) - sum(winner.slice(0, quarter));
      // The later quarter when level: the same deficit with less time left.
      if (behind > 0 && behind >= by) [by, after] = [behind, quarter];
    }
  }
  return { by, after };
}

function longestRun(games: PlayedGame[]): SeasonFacts["longestRun"] {
  const current = new Map<string, number>();
  let length = 1;
  let teams = new Set<string>();
  for (const game of [...games].sort((a, b) => a.week - b.week)) {
    for (const [team, mine, theirs] of [
      [game.home, game.homeScore, game.awayScore],
      [game.away, game.awayScore, game.homeScore],
    ] as const) {
      const run = mine > theirs ? (current.get(team) ?? 0) + 1 : 0;
      current.set(team, run);
      if (run > length) [length, teams] = [run, new Set([team])];
      else if (run === length && run > 1) teams.add(team);
    }
  }
  return teams.size > 0 ? { length, teams: [...teams] } : null;
}

export function seasonFacts(games: PlayedGame[]): SeasonFacts | null {
  if (games.length === 0) return null;
  // Nobody is at home on neutral ground, so London and Munich don't count here.
  const atHome = games.filter((g) => !g.neutral);
  const wildest = most(games, total);
  const biggestWin = most(games, margin);
  const comeback = most(games, (g) => trailed(g).by);
  return {
    games: games.length,
    averagePoints: tenth(sum(games.map(total)) / games.length),
    homeGames: atHome.length,
    homeWins: atHome.filter((g) => g.homeScore > g.awayScore).length,
    oneScore: games.filter((g) => margin(g) <= ONE_SCORE).length,
    overtime: games.filter((g) => g.overtime).length,
    ties: games.filter((g) => margin(g) === 0).length,
    wildest: wildest && fact(wildest),
    biggestWin: biggestWin && fact(biggestWin),
    comeback: comeback && { ...fact(comeback), ...trailed(comeback) },
    longestRun: longestRun(games),
  };
}

export function gamesPerTeam(games: PlayedGame[]): Map<string, number> {
  const played = new Map<string, number>();
  for (const { home, away } of games) {
    for (const team of [home, away]) played.set(team, (played.get(team) ?? 0) + 1);
  }
  return played;
}
