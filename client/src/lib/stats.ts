/**
 * What the Stats view shows, in which order, and the arithmetic behind it.
 *
 * The numbers arrive sorted best first and rounded to what is printed, so a
 * rank is only a matter of finding the first row with the same number: teams
 * that print the same share a place.
 */
import type { PlayerStatKey, TeamStatKey, TeamStatRow } from "./types";

export type StatsTab = "players" | "teams" | "season";
export const STATS_TABS: StatsTab[] = ["players", "teams", "season"];

export type PlayerGroup = "passing" | "rushing" | "receiving" | "defence" | "scoring";
export type TeamGroup = "attack" | "defence" | "discipline";

export const PLAYER_ORDER: { key: PlayerStatKey; group: PlayerGroup }[] = [
  { key: "passingYards", group: "passing" },
  { key: "passingTouchdowns", group: "passing" },
  { key: "passerRating", group: "passing" },
  { key: "rushingYards", group: "rushing" },
  { key: "rushingTouchdowns", group: "rushing" },
  { key: "receivingYards", group: "receiving" },
  { key: "receptions", group: "receiving" },
  { key: "receivingTouchdowns", group: "receiving" },
  { key: "sacks", group: "defence" },
  { key: "interceptions", group: "defence" },
  { key: "tackles", group: "defence" },
  { key: "touchdowns", group: "scoring" },
];

export const TEAM_ORDER: { key: TeamStatKey; group: TeamGroup }[] = [
  { key: "points", group: "attack" },
  { key: "pointsAllowed", group: "defence" },
  { key: "yards", group: "attack" },
  { key: "yardsAllowed", group: "defence" },
  { key: "passing", group: "attack" },
  { key: "rushing", group: "attack" },
  { key: "thirdDowns", group: "attack" },
  { key: "turnovers", group: "discipline" },
  { key: "sacks", group: "defence" },
  { key: "penalties", group: "discipline" },
];

/** Always one decimal: "24" among "24.1" and "23.8" reads as a mistake. */
const ONE_DECIMAL = new Set<string>([
  "passerRating",
  "points",
  "pointsAllowed",
  "yards",
  "yardsAllowed",
  "passing",
  "rushing",
  "thirdDowns",
]);

export function formatStat(
  key: PlayerStatKey | TeamStatKey,
  value: number,
  locale: string,
): string {
  const digits = ONE_DECIMAL.has(key) ? 1 : 0;
  // Half a sack is a real thing, so a count still shows its half.
  const text = value.toLocaleString(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: 1,
    signDisplay: key === "turnovers" ? "exceptZero" : "auto",
  });
  return key === "thirdDowns" ? `${text}%` : text;
}

/** The place each row takes, ties sharing one: 1, 2, 2, 4. */
export function ranks(rows: { value: number }[]): number[] {
  const out: number[] = [];
  rows.forEach((row, i) => {
    out.push(i > 0 && rows[i - 1].value === row.value ? out[i - 1] : i + 1);
  });
  return out;
}

export function rankOf(rows: TeamStatRow[], team: string): number | null {
  const at = rows.findIndex((row) => row.team === team);
  return at < 0 ? null : ranks(rows)[at];
}

const ENGLISH_ORDINAL = new Intl.PluralRules("en", { type: "ordinal" });
const ENGLISH_SUFFIX: Partial<Record<Intl.LDMLPluralRule, string>> = {
  one: "st",
  two: "nd",
  few: "rd",
};

/** What makes a number read as a place: 11th, 22nd; in German the full stop, 11. */
export function placeSuffix(place: number, locale: string): string {
  if (locale.startsWith("de")) return ".";
  return ENGLISH_SUFFIX[ENGLISH_ORDINAL.select(place)] ?? "th";
}

/* --------------------------------------------------------------------- map */

export interface MapSpot {
  team: string;
  scored: number;
  allowed: number;
  /** The mark's centre, in px. */
  x: number;
  y: number;
}

export interface StrengthMapLayout {
  spots: MapSpot[];
  /** Where the league average falls. */
  average: { x: number; y: number };
}

/**
 * Attack to the right, defence up: a team's points scored against the points
 * it allows. Marks that would cover each other are pushed apart, each pulled
 * back towards its own spot, so a cluster stays a cluster you can read.
 */
export function layoutMap(
  scored: TeamStatRow[],
  allowed: TeamStatRow[],
  box: { width: number; height: number; mark: number; padX: number; padY: number },
): StrengthMapLayout | null {
  const against = new Map(allowed.map((row) => [row.team, row.value]));
  const teams = scored.flatMap((row) => {
    const conceded = against.get(row.team);
    return conceded === undefined
      ? []
      : [{ team: row.team, scored: row.value, allowed: conceded }];
  });
  if (teams.length === 0 || box.width <= 0) return null;

  const left = box.padX + box.mark / 2;
  const right = box.width - left;
  const top = box.padY + box.mark / 2;
  const bottom = box.height - top;
  const scale = (values: number[], from: number, to: number) => {
    const low = Math.min(...values);
    const span = Math.max(...values) - low;
    // Everyone level, as after a single scoreless game: the middle.
    return (v: number) => (span === 0 ? (from + to) / 2 : from + ((v - low) / span) * (to - from));
  };
  const toX = scale(teams.map((t) => t.scored), left, right);
  // Fewer points allowed is higher up.
  const toY = scale(teams.map((t) => t.allowed), top, bottom);
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

  const home = teams.map((t) => ({ x: toX(t.scored), y: toY(t.allowed) }));
  const spots = teams.map((t, i) => ({ ...t, ...home[i] }));
  const gap = box.mark + 2;
  for (let round = 0; round < 160; round += 1) {
    for (let i = 0; i < spots.length; i += 1) {
      for (let j = i + 1; j < spots.length; j += 1) {
        const [a, b] = [spots[i], spots[j]];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        // The same numbers exactly: some direction has to be picked.
        if (dx === 0 && dy === 0) [dx, dy] = [(i % 2) * 2 - 1, 1];
        const distance = Math.hypot(dx, dy);
        if (distance >= gap) continue;
        const push = (gap - distance) / 2 / distance;
        a.x += dx * push;
        a.y += dy * push;
        b.x -= dx * push;
        b.y -= dy * push;
      }
    }
    // The last rounds only push, so nothing ends up overlapping again.
    const pull = round < 130 ? 0.04 : 0;
    spots.forEach((spot, i) => {
      spot.x = clamp(spot.x + (home[i].x - spot.x) * pull, left, right);
      spot.y = clamp(spot.y + (home[i].y - spot.y) * pull, top, bottom);
    });
  }

  return {
    spots,
    average: {
      x: toX(mean(teams.map((t) => t.scored))),
      y: toY(mean(teams.map((t) => t.allowed))),
    },
  };
}
