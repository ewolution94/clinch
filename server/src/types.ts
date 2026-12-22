export type ConferenceId = "AFC" | "NFC";
export type DivisionName = "East" | "North" | "South" | "West";

/** Where a team sits relative to the playoff cut, worst to best. */
export type PlayoffStatus =
  | "eliminated"
  | "longshot"
  | "hunt"
  | "bubble"
  | "in"
  | "clinched"
  | "clinched-division"
  | "clinched-bye";

export type GameResult = "W" | "L" | "T";

export interface GameRef {
  /** ESPN event id. */
  id: string;
  week: number;
  kickoff: string;
  opponent: string;
  home: boolean;
  /** Null until the game has been played. */
  result: GameResult | null;
  teamScore: number | null;
  opponentScore: number | null;
  state: "pre" | "in" | "post";
}

export interface TeamEntry {
  abbr: string;
  location: string;
  name: string;
  accent: string;
  conference: ConferenceId;
  division: DivisionName;

  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  record: string;

  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;

  streak: string;
  streakKind: GameResult | null;

  divisionRecord: string;
  conferenceRecord: string;
  homeRecord: string;
  roadRecord: string;

  /** Conference seed 1–16 as ESPN ranks it, tiebreakers already applied. */
  seed: number;
  divisionRank: number;
  gamesPlayed: number;
  gamesRemaining: number;

  status: PlayoffStatus;
  /** Games behind the current 7th seed; 0 for teams already in. */
  gamesBack: number;
  /** Games ahead of the first team outside the cut; only for teams in. */
  gamesAhead: number;

  /** Most recent results, oldest first, at most 5. */
  form: GameResult[];
  recent: GameRef[];
  nextGame: GameRef | null;
}

export interface DivisionView {
  id: string;
  name: DivisionName;
  teams: TeamEntry[];
}

export interface SeriesMatchup {
  round: "wildcard";
  higher: string;
  lower: string;
  higherSeed: number;
  lowerSeed: number;
}

export interface ConferenceView {
  id: ConferenceId;
  name: string;
  divisions: DivisionView[];
  /** All 16 teams ordered by seed. */
  seeds: TeamEntry[];
  byeTeam: string | null;
  wildCardGames: SeriesMatchup[];
}

export interface ScoreboardGame {
  id: string;
  week: number;
  kickoff: string;
  state: "pre" | "in" | "post";
  statusDetail: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  /** Absent for played games and whenever the lookup is switched off. */
  broadcast?: GameBroadcast;
  /** Only for games outside the US — Munich, London, Madrid and the like. */
  abroad?: GameAbroad;
}

/** As ESPN writes them: "Munich" / "Germany", "London" / "England". */
export interface GameAbroad {
  city: string;
  country: string;
}

/* ------------------------------------------------------- german broadcasts */

export type Outlet = "RTL" | "RTL+" | "Nitro" | "Sky";

/**
 * Deliberately four states, not a boolean. "Nobody has announced this yet" and
 * "this is not being shown" look identical to a yes/no field and are completely
 * different to a reader — RTL names its Sunday picks about a week out, so for
 * half the time next week is worth looking at, the truthful answer is that the
 * pick is still open.
 */
export type BroadcastStatus =
  /** Named on an outlet you have. */
  | "confirmed"
  /** In a slot your outlet will use, whose matchup isn't announced yet. */
  | "candidate"
  /** Listings for this day exist and this game isn't in them. */
  | "unavailable"
  /** Beyond the listings horizon, or the lookup failed. */
  | "unknown";

export interface BroadcastSlot {
  outlet: Outlet;
  /** Programme start, which is 0–20 minutes before kickoff for the pregame. */
  startsAt: string;
}

export interface GameBroadcast {
  status: BroadcastStatus;
  /** Only ever populated for `confirmed`. */
  slots: BroadcastSlot[];
  /** `candidate` only — how many games are competing for the same slot. */
  contenders: number | null;
  /** `candidate` only — whose pick is still open. */
  pendingOutlet: Outlet | null;
}

export interface WeekBroadcasts {
  /** False when nobody has published listings covering this week yet. */
  published: boolean;
  /** Games named on an outlet you have. */
  confirmed: number;
  /** Games still waiting on an unannounced pick. */
  candidates: number;
  /** Games in the week that haven't been played. */
  upcoming: number;
  /** The outlets this was judged against. */
  outlets: Outlet[];
  checkedAt: number;
}

export type PostseasonRound = "wildcard" | "divisional" | "championship" | "superbowl";

export interface PostseasonGame {
  id: string;
  round: PostseasonRound;
  kickoff: string;
  state: "pre" | "in" | "post";
  statusDetail: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}

/** One selectable week, straight from ESPN's own season calendar. */
export interface CalendarWeek {
  seasonType: number;
  week: number;
  label: string;
  startDate: string;
  endDate: string;
}

export interface WeekView {
  seasonType: number;
  week: number;
  label: string;
  games: ScoreboardGame[];
  /** Abbreviations of the teams idle that week. */
  byeTeams: string[];
  /** Every game final, so this week will never change again. */
  settled: boolean;
  /** Absent for a settled week — a played game needs no channel. */
  broadcasts?: WeekBroadcasts;
}

/** One game from a single team's point of view. */
export interface TeamScheduleGame {
  id: string;
  seasonType: number;
  week: number;
  /** "Week 5", "Wild Card" — the season's own name for it. */
  label: string;
  kickoff: string;
  state: "pre" | "in" | "post";
  statusDetail: string;
  opponent: string;
  home: boolean;
  teamScore: number | null;
  opponentScore: number | null;
  /** Null until the game is final. */
  result: GameResult | null;
  broadcast?: GameBroadcast;
  abroad?: GameAbroad;
}

export interface TeamSchedule {
  team: string;
  season: number;
  games: TeamScheduleGame[];
  /** The week with no game in it. Null before the schedule says. */
  byeWeek: number | null;
  /** Wins-losses-ties over the games that have been played. */
  record: string;
}

export interface Snapshot {
  generatedAt: number;
  season: { year: number; type: number; label: string };
  week: { number: number; label: string; total: number };
  live: boolean;
  /** True when the last upstream refresh failed and this is the previous payload. */
  stale: boolean;
  conferences: ConferenceView[];
  games: ScoreboardGame[];
  /**
   * Real playoff results, once there are any. Empty for the whole regular
   * season — the bracket leaves its later rounds blank rather than guessing.
   */
  postseason: PostseasonGame[];
  /** Every week that can be browsed, in order. */
  calendar: CalendarWeek[];
  /**
   * Set only on a finished season served from the archive. The live snapshot
   * leaves it off, so "is this the current season?" is one check everywhere.
   */
  archived?: boolean;
  /** Finished seasons that can be browsed instead of this one, newest first. */
  archiveSeasons: number[];
  /**
   * The season actually being played. Carried on every snapshot, including an
   * archived one — otherwise a reader who lands straight on a 2023 link has no
   * way to know which year to offer them as the way back.
   */
  currentSeason: number;
}

/* ------------------------------------------------------------ game detail */

export interface GameTeamDetail {
  abbr: string;
  location: string;
  name: string;
  accent: string;
  homeAway: "home" | "away";
  score: number | null;
  /** Overall record, from the `total` entry rather than a positional guess. */
  record: string | null;
  /** One entry per period played; entries past `period` are not yet real. */
  linescores: number[];
  stats: { label: string; value: string }[];
  leaders: { category: string; athlete: string; line: string }[];
}

export interface ScoringPlayDetail {
  id: string;
  period: number;
  clock: string;
  teamAbbr: string;
  /** "Passing Touchdown", "Field Goal Good", "Interception Return Touchdown"… */
  type: string;
  /** Already names the players, so nothing here needs parsing. */
  text: string;
  away: number;
  home: number;
}

export interface GameDetail {
  id: string;
  state: "pre" | "in" | "post";
  statusDetail: string;
  /** Live only. Quarters past this one haven't been played. */
  period: number | null;
  clock: string | null;
  kickoff: string;
  /** Which scoreboard week the game sits in — lets a calendar entry find its channel. */
  seasonType: number;
  week: number;
  venue: { name: string; city: string; state: string; country: string } | null;
  attendance: number | null;
  odds: string | null;
  /** Anything past this period is overtime. */
  regulationPeriods: number;
  /** Always [away, home] — the order a football game is written in. */
  teams: GameTeamDetail[];
  scoring: ScoringPlayDetail[];
}

/* ------------------------------------------------------------------- stats */

export type PlayerStatKey =
  | "passingYards"
  | "passingTouchdowns"
  | "passerRating"
  | "rushingYards"
  | "rushingTouchdowns"
  | "receivingYards"
  | "receptions"
  | "receivingTouchdowns"
  | "sacks"
  | "interceptions"
  | "tackles"
  | "touchdowns";

export type TeamStatKey =
  | "points"
  | "pointsAllowed"
  | "yards"
  | "yardsAllowed"
  | "passing"
  | "rushing"
  | "thirdDowns"
  | "turnovers"
  | "sacks"
  | "penalties";

export interface PlayerStatRow {
  name: string;
  position: string;
  team: string;
  value: number;
}

export interface TeamStatRow {
  team: string;
  value: number;
}

export interface FactGame {
  id: string;
  week: number;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
}

export interface SeasonFacts {
  games: number;
  averagePoints: number;
  /** Games with a home team, so without the ones on neutral ground. */
  homeGames: number;
  homeWins: number;
  oneScore: number;
  overtime: number;
  ties: number;
  wildest: FactGame | null;
  biggestWin: FactGame | null;
  /** How far behind the winner was, and after which quarter. */
  comeback: (FactGame & { by: number; after: 1 | 2 | 3 }) | null;
  /** Everyone who has won that many in a row at some point this season. */
  longestRun: { length: number; teams: string[] } | null;
}

/** The regular season's statistics. Each list leads with the best. */
export interface LeagueStats {
  season: number;
  /** The last week with a finished game; 0 before the first. */
  throughWeek: number;
  /** A list ESPN didn't answer for is left out. */
  players: Partial<Record<PlayerStatKey, PlayerStatRow[]>>;
  teams: Record<TeamStatKey, TeamStatRow[]> | null;
  facts: SeasonFacts | null;
}
