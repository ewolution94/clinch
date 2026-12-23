import { useEffect, useState } from "react";
import { statsUrl } from "../lib/api";
import type { LeagueStats, Snapshot } from "../lib/types";

/**
 * A season's statistics, held for the session once fetched.
 *
 * The same shape as `useTeamSchedule`: the answer is worked out during render
 * from the cache and the last arrival, and the effect only fetches. A finished
 * season is asked for once. The current one is asked again when a game ends and
 * otherwise about as often as the server builds it anew, not on every score:
 * these are totals over a season, and nobody watches them tick.
 *
 * After a failure, `snapshot` counts as well: whatever brings a new one (the
 * next poll, the refresh button, coming back to the app) asks again, instead of
 * leaving the error up until a score changes.
 */
const cache = new Map<string, LeagueStats>();

function versionOf(snapshot: Snapshot): string {
  if (snapshot.archived) return "final";
  const finished = snapshot.games.filter((g) => g.state === "post").length;
  const every = (snapshot.live ? 5 : 30) * 60_000;
  return `${snapshot.week.number}:${finished}:${Math.floor(snapshot.generatedAt / every)}`;
}

export function useStats(snapshot: Snapshot): { stats: LeagueStats | null; error: boolean } {
  const season = snapshot.archived ? snapshot.season.year : null;
  const id = String(season ?? "current");
  const version = versionOf(snapshot);
  const [arrived, setArrived] = useState<{ id: string; error: boolean } | null>(null);

  const retry = arrived?.id === id && arrived.error ? snapshot : null;

  useEffect(() => {
    if (season !== null && cache.has(id)) return;

    let cancelled = false;
    fetch(statsUrl(season))
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: LeagueStats) => {
        cache.set(id, data);
        if (!cancelled) setArrived({ id, error: false });
      })
      .catch(() => {
        if (!cancelled) setArrived({ id, error: true });
      });

    return () => {
      cancelled = true;
    };
  }, [season, id, version, retry]);

  const stats = cache.get(id) ?? null;
  return { stats, error: !stats && arrived?.id === id && arrived.error };
}
