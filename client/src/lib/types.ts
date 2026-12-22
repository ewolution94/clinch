export type ConferenceId = "AFC" | "NFC";
export type DivisionName = "East" | "North" | "South" | "West";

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
  id: string;
  week: number;
  kickoff: string;
  opponent: string;
  home: boolean;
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

  seed: number;
  divisionRank: number;
  gamesPlayed: number;
  gamesRemaining: number;

  status: PlayoffStatus;
  gamesBack: number;
  gamesAhead: number;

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
 * Four states rather than a boolean, because "nobody has announced this yet" and
 * "this is not being shown" are completely different answers to the only
 * question the week view is being asked.
 */
export type BroadcastStatus =
  "confirmed" | "candidate" | "unavailable" | "unknown";

export interface BroadcastSlot {
  outlet: Outlet;
  /** Programme start — 0–20 minutes before kickoff, for the pregame. */
  startsAt: string;
}

export interface GameBroadcast {
  status: BroadcastStatus;
  slots: BroadcastSlot[];
  contenders: number | null;
  pendingOutlet: Outlet | null;
}

export interface WeekBroadcasts {
  published: boolean;
  confirmed: number;
  candidates: number;
  upcoming: number;
  outlets: Outlet[];
  checkedAt: number;
}

export type RoundId = "wildcard" | "divisional" | "championship" | "superbowl";

export interface PostseasonGame {
  id: string;
  round: RoundId;
  kickoff: string;
  state: "pre" | "in" | "post";
  statusDetail: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}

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
  byeTeams: string[];
  settled: boolean;
  /** Absent for a settled week — a played game needs no channel. */
  broadcasts?: WeekBroadcasts;
}

/** One game from a single team's point of view. */
export interface TeamScheduleGame {
  id: string;
  seasonType: number;
  week: number;
  label: string;
  kickoff: string;
  state: "pre" | "in" | "post";
  statusDetail: string;
  opponent: string;
  home: boolean;
  teamScore: number | null;
  opponentScore: number | null;
  result: GameResult | null;
  broadcast?: GameBroadcast;
  abroad?: GameAbroad;
}

export interface TeamSchedule {
  team: string;
  season: number;
  games: TeamScheduleGame[];
  byeWeek: number | null;
  record: string;
}

export interface Snapshot {
  generatedAt: number;
  season: { year: number; type: number; label: string };
  week: { number: number; label: string; total: number };
  live: boolean;
  stale: boolean;
  conferences: ConferenceView[];
  games: ScoreboardGame[];
  postseason: PostseasonGame[];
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

export type ConnectionState = "connecting" | "live" | "offline";

export interface GameTeamDetail {
  abbr: string;
  location: string;
  name: string;
  accent: string;
  homeAway: "home" | "away";
  score: number | null;
  record: string | null;
  linescores: number[];
  stats: { label: string; value: string }[];
  leaders: { category: string; athlete: string; line: string }[];
}

export interface ScoringPlayDetail {
  id: string;
  period: number;
  clock: string;
  teamAbbr: string;
  type: string;
  text: string;
  away: number;
  home: number;
}

export interface GameDetail {
  id: string;
  state: "pre" | "in" | "post";
  statusDetail: string;
  period: number | null;
  clock: string | null;
  kickoff: string;
  seasonType: number;
  week: number;
  venue: { name: string; city: string; state: string; country: string } | null;
  attendance: number | null;
  odds: string | null;
  regulationPeriods: number;
  /** Always [away, home]. */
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
