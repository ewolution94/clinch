/**
 * Which views the bar offers, and in what order.
 *
 * The reader's setting holds the tabs they put away, not the ones they kept: a
 * view added later then turns up for everybody, instead of only for people who
 * never touched the setting. A hidden view is still there. Its links open it,
 * and its tab is back for as long as it is the page on screen, because a bar
 * with nothing marked in it doesn't say where you are.
 */
import type { Route } from "./routes";

/** Settings can't be put away: it is the way back to this very choice. */
export type OptionalTab = Exclude<Route, "settings">;

/** The usual order: where the season is now, then where it's heading. */
export const OPTIONAL_TABS: OptionalTab[] = [
  "standings",
  "week",
  "team",
  "playoffs",
  "bracket",
  "stats",
];

/** What was stored, cut down to real tabs; hiding every one of them hides none. */
export function parseHiddenTabs(value: unknown): OptionalTab[] {
  if (!Array.isArray(value)) return [];
  const hidden = OPTIONAL_TABS.filter((tab) => value.includes(tab));
  return hidden.length === OPTIONAL_TABS.length ? [] : hidden;
}

/**
 * The reader's order, with every view in it once. A view their stored order has
 * never heard of goes where the app would put it: behind the one it follows in
 * the usual order.
 */
export function orderTabs(stored: unknown): OptionalTab[] {
  const order = Array.isArray(stored)
    ? [...new Set(stored)].filter((tab): tab is OptionalTab => OPTIONAL_TABS.includes(tab))
    : [];
  OPTIONAL_TABS.forEach((tab, i) => {
    if (!order.includes(tab)) order.splice(i === 0 ? 0 : order.indexOf(OPTIONAL_TABS[i - 1]) + 1, 0, tab);
  });
  return order;
}

export function visibleTabs(
  order: readonly OptionalTab[],
  hidden: readonly OptionalTab[],
  current: Route,
): Route[] {
  return [
    ...order.filter((tab) => !hidden.includes(tab) || tab === current),
    "settings",
  ];
}

/** The view to open on: the wanted one while it has a tab, else the first that does. */
export function landingTab(
  wanted: OptionalTab,
  order: readonly OptionalTab[],
  hidden: readonly OptionalTab[],
): OptionalTab {
  if (!hidden.includes(wanted)) return wanted;
  return order.find((tab) => !hidden.includes(tab)) ?? "standings";
}
