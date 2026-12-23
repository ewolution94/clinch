/**
 * Whether something is a table this build can show.
 *
 * The page opens on the last table this browser kept, before anything has been
 * asked for. That copy can be older than the build reading it: a deploy that
 * adds a field to the snapshot leaves every saved one without it, and a table
 * that throws while it renders takes the whole page with it. Nothing gets to
 * fetch a good one then, so the page would stay empty on every visit.
 *
 * So the shape is checked whole, against what the views read. It costs nothing
 * worth measuring, and a copy that doesn't fit is only a copy: the live table
 * arrives a moment later.
 */
import type { Snapshot } from "./types";

type Check = (value: unknown) => boolean;

const text: Check = (v) => typeof v === "string";
const number: Check = (v) => typeof v === "number";
const yesNo: Check = (v) => typeof v === "boolean";
const orNull =
  (check: Check): Check =>
  (v) =>
    v === null || check(v);
const listOf =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check);
const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    typeof v === "object" &&
    v !== null &&
    Object.entries(fields).every(([key, check]) => check((v as Record<string, unknown>)[key]));

const gameRef = shape({ id: text, week: number, kickoff: text, opponent: text, home: yesNo, state: text });

const team = shape({
  abbr: text,
  location: text,
  name: text,
  accent: text,
  conference: text,
  division: text,
  wins: number,
  losses: number,
  ties: number,
  winPct: number,
  record: text,
  pointsFor: number,
  pointsAgainst: number,
  pointDiff: number,
  streak: text,
  streakKind: orNull(text),
  divisionRecord: text,
  conferenceRecord: text,
  homeRecord: text,
  roadRecord: text,
  seed: number,
  divisionRank: number,
  gamesPlayed: number,
  gamesRemaining: number,
  status: text,
  gamesBack: number,
  gamesAhead: number,
  form: listOf(text),
  recent: listOf(gameRef),
  nextGame: orNull(gameRef),
});

const game = {
  id: text,
  kickoff: text,
  state: text,
  statusDetail: text,
  home: text,
  away: text,
  homeScore: orNull(number),
  awayScore: orNull(number),
};

const table = shape({
  generatedAt: number,
  season: shape({ year: number, type: number, label: text }),
  week: shape({ number, label: text, total: number }),
  live: yesNo,
  stale: yesNo,
  conferences: listOf(
    shape({
      id: text,
      name: text,
      divisions: listOf(shape({ id: text, name: text, teams: listOf(team) })),
      seeds: listOf(team),
      byeTeam: orNull(text),
      wildCardGames: listOf(shape({})),
    }),
  ),
  games: listOf(shape({ ...game, week: number })),
  postseason: listOf(shape({ ...game, round: text })),
  calendar: listOf(shape({ seasonType: number, week: number, label: text })),
  archiveSeasons: listOf(number),
  currentSeason: number,
});

export function isTable(value: unknown): value is Snapshot {
  return table(value) && (value as Snapshot).conferences.length > 0;
}
