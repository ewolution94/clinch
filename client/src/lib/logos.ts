import { logoUrl } from "./format";
import { MARK_WEIGHT } from "./markWeight";

/** Held on to, so the browser keeps the marks in memory for the whole visit. */
const kept: HTMLImageElement[] = [];

function fetchAll() {
  if (kept.length > 0) return;
  for (const abbr of Object.keys(MARK_WEIGHT)) {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = logoUrl(abbr);
    kept.push(image);
  }
}

/**
 * Fetches all 32 marks once the first screen is up, so a tab or a game opened
 * later has them to hand instead of showing empty discs for a round trip.
 *
 * ⚠️ On a first visit it waits for the service worker to take the page over.
 * Marks fetched before that never reach the worker's cache, and WebKit fetches
 * them again for the next tab: measured, every logo on it was a round trip late.
 *
 * About 236 kB, once per device (the worker keeps them), and skipped for a
 * reader who asked their browser to save data. Returns the cancel, for an effect.
 */
export function warmLogos(): () => void {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (kept.length > 0 || connection?.saveData) return () => {};

  const worker = "serviceWorker" in navigator ? navigator.serviceWorker : undefined;
  // The first screen's own logos go first. Without a worker (the dev server, a
  // private window) nothing ever takes over, so it stops waiting.
  const timer = setTimeout(fetchAll, !worker || worker.controller ? 500 : 5000);
  worker?.addEventListener("controllerchange", fetchAll, { once: true });
  return () => {
    clearTimeout(timer);
    worker?.removeEventListener("controllerchange", fetchAll);
  };
}
