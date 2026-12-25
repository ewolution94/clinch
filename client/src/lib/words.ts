/**
 * What ESPN's own words become in the reader's language: week names, a game's
 * state, the team numbers. The server passes them through in English, and the
 * addresses and the logic are built on that; only what is shown goes through here.
 */
import { fill, type Strings, type TextKey } from "./strings";

/** "Week 16" → "Woche 16". The rounds keep their English names. */
export function weekName(label: string, t: Strings): string {
  return label.replace(/\bWeek\b/, t.weekWord);
}

/** "3rd" → "Q3", as the game's own table says it: "3. Viertel" has no room in the week's strip. Overtime stays OT. */
function quarterName(quarter: string, t: Strings): string {
  const n = /^([1-4])(?:st|nd|rd|th)$/.exec(quarter)?.[1];
  return n && t.weekWord !== "Week" ? `Q${n}` : quarter;
}

/** "Final/OT", "8:24 - 3rd", "End of 1st", "Halftime": ESPN's short word for how a game stands. */
export function gameStatus(detail: string, t: Strings): string {
  const [clock, quarter] = detail.split(" - ");
  if (quarter) return `${clock} - ${quarterName(quarter, t)}`;
  const end = /^End of (\S+)$/.exec(detail);
  if (end) return fill(t.statusEndOf, { quarter: quarterName(end[1], t) });
  return detail
    .replace(/^Final\b/, t.statusFinal)
    .replace(/^Halftime$/, t.statusHalftime)
    .replace(/^Postponed$/, t.statusPostponed)
    .replace(/^Canceled$/, t.statusCanceled)
    .replace(/^Delayed$/, t.statusDelayed);
}

const STATS: Record<string, TextKey> = {
  "Total yards": "statTotalYards",
  Turnovers: "statTurnovers",
  "3rd down": "statThirdDown",
  Possession: "statPossession",
};

export function statName(label: string, t: Strings): string {
  const key = STATS[label];
  return key ? t[key] : label;
}
