import { useEffect, useState } from "react";
import { weekUrl } from "../lib/api";
import type { Snapshot, WeekView } from "../lib/types";

const cache = new Map<string, WeekView>();
const inFlight = new Map<string, Promise<WeekView>>();

function key(seasonType: number, week: number, season: number | null): string {
  return `${season ?? "live"}:${seasonType}:${week}`;
}

async function load(seasonType: number, week: number, season: number | null): Promise<WeekView> {
  const id = key(seasonType, week, season);
  const cached = cache.get(id);
  if (cached) return cached;

  const existing = inFlight.get(id);
  if (existing) return existing;

  const request = fetch(weekUrl(seasonType, week, season))
    .then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      const view = (await res.json()) as WeekView;
      // A settled week is frozen upstream too, so it can be held indefinitely.
      // Anything else is dropped so a revisit re-reads it.
      if (view.settled) cache.set(id, view);
      return view;
    })
    .finally(() => inFlight.delete(id));

  inFlight.set(id, request);
  return request;
}

/** Warms a week without rendering it, so the arrows feel instant. */
export function prefetchWeek(seasonType: number, week: number, season: number | null): void {
  void load(seasonType, week, season).catch(() => undefined);
}

interface WeekState {
  view: WeekView | null;
  loading: boolean;
  error: boolean;
}

/**
 * One week of games.
 *
 * `version` is the snapshot's `scoresVersion`: when a game moves, an unsettled
 * week is read again, in place, without going back to loading. A settled week
 * answers from the cache above and never asks.
 *
 * After a failure, `snapshot` counts as well: whatever brings a new one (the
 * next poll, the refresh button, coming back to the app) asks again, instead of
 * leaving the error up until a score changes.
 */
export function useWeek(
  seasonType: number,
  week: number,
  season: number | null,
  version: string,
  snapshot: Snapshot,
): WeekState {
  const [loaded, setLoaded] = useState<{
    id: string;
    view: WeekView | null;
    error: boolean;
  } | null>(() => {
    const cached = cache.get(key(seasonType, week, season));
    return cached
      ? { id: key(seasonType, week, season), view: cached, error: false }
      : null;
  });

  const current =
    loaded && loaded.id === key(seasonType, week, season) ? loaded : null;
  const retry = current?.error ? snapshot : null;

  useEffect(() => {
    let cancelled = false;
    const id = key(seasonType, week, season);

    load(seasonType, week, season)
      .then((view) => {
        if (!cancelled) setLoaded({ id, view, error: false });
      })
      .catch(() => {
        // A reload that fails keeps the week already on screen; only a first
        // load has nothing better to show than the error.
        if (!cancelled)
          setLoaded((prev) => (prev?.id === id && prev.view ? prev : { id, view: null, error: true }));
      });

    return () => {
      cancelled = true;
    };
  }, [seasonType, week, season, version, retry]);

  return {
    view: current?.view ?? null,
    loading: current === null,
    error: current?.error ?? false,
  };
}
