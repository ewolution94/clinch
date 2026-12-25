import { useCallback, useEffect, useState } from "react";
import type { Picks } from "../lib/bracket";
import { PICKS_KEY, addPick, clearPicks, device, loadPicks } from "../lib/picks";

/** This season's picks, the same in every open tab. */
export function usePicks(season: number) {
  const [picks, setPicks] = useState<Picks>(() => loadPicks(device(), season));

  useEffect(() => {
    setPicks(loadPicks(device(), season));
    // `key` is null when everything was cleared.
    const onStorage = (event: StorageEvent) => {
      if (event.key === PICKS_KEY || event.key === null) setPicks(loadPicks(device(), season));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [season]);

  const pick = useCallback(
    (matchId: string, abbr: string) => setPicks((shown) => addPick(device(), season, shown, matchId, abbr)),
    [season],
  );
  const clear = useCallback(() => {
    clearPicks(device(), season);
    setPicks({});
  }, [season]);

  return { picks, pick, clear };
}
