import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import { TeamLogo } from "./TeamLogo";
import { formatStat, layoutMap } from "../lib/stats";
import { useFavourite, useLocale, useStrings } from "../lib/useSettings";
import type { TeamEntry, TeamStatRow } from "../lib/types";

/** The corners' names stand in this band, so no mark ever covers one. */
const EDGE = 34;

/**
 * Every team at once: attack to the right, defence up.
 *
 * The lists under it say who leads in what; this says what kind of team each
 * one is. Position is the only thing it encodes, so the marks stay the marks
 * they are everywhere else, and the numbers come up on a tap or a hover.
 */
export function StrengthMap({
  scored,
  allowed,
  teams,
}: {
  scored: TeamStatRow[];
  allowed: TeamStatRow[];
  teams: Map<string, TeamEntry>;
}) {
  const t = useStrings();
  const locale = useLocale();
  const favourite = useFavourite();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<string | null>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A phone has no "leave": a tap anywhere else puts the label away.
  useEffect(() => {
    if (!active) return;
    const away = (event: PointerEvent) => {
      if (!(event.target instanceof Element && event.target.closest("[data-map-team]")))
        setActive(null);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [active]);

  const height = width < 560 ? Math.round(width * 1.12) : Math.min(560, Math.round(width * 0.56));
  const mark = width < 560 ? 30 : width < 900 ? 36 : 42;
  const layout = useMemo(
    () => layoutMap(scored, allowed, { width, height, mark, padX: 10, padY: EDGE }),
    [scored, allowed, width, height, mark],
  );
  const chosen = layout?.spots.find((spot) => spot.team === active);

  const corner = "pointer-events-none absolute font-display text-[13px] font-medium text-fog";

  return (
    <figure className="animate-rise flex flex-col gap-2">
      <div
        ref={box}
        className="relative w-full overflow-hidden rounded-2xl border border-line bg-ink/55"
        style={{
          height: height || 400,
          backgroundImage:
            "linear-gradient(45deg, color-mix(in srgb, var(--color-live) 8%, transparent), transparent 42%, transparent 58%, color-mix(in srgb, var(--color-jade) 12%, transparent))",
        }}
      >
        {layout && (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-line"
              style={{ left: layout.average.x }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 h-px bg-line"
              style={{ top: layout.average.y }}
            />
            <span className={clsx(corner, "top-2 left-3")}>{t.mapDefence}</span>
            <span className={clsx(corner, "top-2 right-3")}>{t.mapBoth}</span>
            <span className={clsx(corner, "bottom-2 left-3")}>{t.mapNeither}</span>
            <span className={clsx(corner, "right-3 bottom-2")}>{t.mapAttack}</span>

            {layout.spots.map((spot) => {
              const team = teams.get(spot.team);
              const mine = spot.team === favourite;
              return (
                <button
                  key={spot.team}
                  type="button"
                  data-map-team={spot.team}
                  aria-label={`${team?.name ?? spot.team}: ${formatStat("points", spot.scored, locale)} ${t.mapScored}, ${formatStat("points", spot.allowed, locale)} ${t.mapAllowed}`}
                  onClick={() => setActive(spot.team)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setActive(spot.team)}
                  onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
                  onFocus={() => setActive(spot.team)}
                  onBlur={() => setActive(null)}
                  className="absolute flex rounded-full"
                  style={{
                    left: spot.x - mark / 2,
                    top: spot.y - mark / 2,
                    zIndex: spot.team === active ? 2 : mine ? 1 : 0,
                    boxShadow: mine
                      ? `0 0 0 3px ${team?.accent ?? "var(--color-paper)"}`
                      : undefined,
                  }}
                >
                  <TeamLogo abbr={spot.team} size={mark} accent={team?.accent} eager />
                </button>
              );
            })}

            {chosen && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-10 flex w-[172px] flex-col gap-1 rounded-xl border border-line bg-ink-2 px-3 py-2 shadow-lg"
                style={{
                  left: Math.min(width - 180, Math.max(8, chosen.x - 86)),
                  // Above the mark, or below it when there is no room above.
                  ...(chosen.y > 120
                    ? { bottom: height - chosen.y + mark / 2 + 8 }
                    : { top: chosen.y + mark / 2 + 8 }),
                }}
              >
                <span className="truncate font-display text-[14.5px] font-semibold text-paper">
                  {teams.get(chosen.team)?.name ?? chosen.team}
                </span>
                {(
                  [
                    [chosen.scored, t.mapScored],
                    [chosen.allowed, t.mapAllowed],
                  ] as const
                ).map(([value, label]) => (
                  <span key={label} className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[13px] text-fog">{label}</span>
                    <span className="mono-tabular text-[14px] font-bold text-paper">
                      {formatStat("points", value, locale)}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <figcaption className="px-1 font-display text-[13px] leading-snug text-mist">
        {t.mapCaption}
      </figcaption>
    </figure>
  );
}
