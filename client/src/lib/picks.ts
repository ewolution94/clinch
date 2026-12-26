/**
 * The reader's own bracket picks, kept on this device by season.
 *
 * The device is what counts, not the page's copy of it: each change re-reads the
 * stored picks and puts its one pick in, so two open tabs add to one bracket
 * instead of each writing back the one it started with.
 */
import type { Picks } from "./bracket";

export const PICKS_KEY = "clinch-picks-v1";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The device's storage; null where the browser refuses even to hand it over. */
export function device(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Everything stored that is a season with picks in it; anything else is left out. */
function parse(raw: string | null): Record<string, Picks> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    const out: Record<string, Picks> = {};
    for (const [season, picks] of Object.entries(value)) {
      if (!/^\d{4}$/.test(season) || typeof picks !== "object" || picks === null) continue;
      const kept = Object.entries(picks as Record<string, unknown>).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      );
      if (kept.length) out[season] = Object.fromEntries(kept);
    }
    return out;
  } catch {
    return {};
  }
}

function readAll(store: Store | null): Record<string, Picks> {
  try {
    return parse(store?.getItem(PICKS_KEY) ?? null);
  } catch {
    return {};
  }
}

export function loadPicks(store: Store | null, season: number): Picks {
  return readAll(store)[season] ?? {};
}

/** Stores whose last write failed: the page holds more than they do. */
const behind = new WeakSet<Store>();

function save(store: Store | null, season: number, picks: Picks): boolean {
  if (!store) return false;
  const all = readAll(store);
  if (Object.keys(picks).length) all[season] = picks;
  else delete all[season];
  try {
    if (Object.keys(all).length) store.setItem(PICKS_KEY, JSON.stringify(all));
    else store.removeItem(PICKS_KEY);
    behind.delete(store);
    return true;
  } catch {
    // Storage full or blocked: the picks last as long as the page.
    behind.add(store);
    return false;
  }
}

/** One more pick, on top of what the device holds: a pick cleared in another tab stays cleared.
    `shown` counts only where the device keeps nothing, or missed the last write. */
export function addPick(store: Store | null, season: number, shown: Picks, matchId: string, abbr: string): Picks {
  const ahead = store !== null && behind.has(store) ? shown : {};
  const next = { ...ahead, ...loadPicks(store, season), [matchId]: abbr };
  return save(store, season, next) ? next : { ...shown, [matchId]: abbr };
}

export function clearPicks(store: Store | null, season: number): void {
  save(store, season, {});
}
