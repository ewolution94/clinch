import { useState } from "react";
import { clsx } from "clsx";
import { FavouriteStar } from "./Marks";
import { TeamLogo } from "./TeamLogo";
import { TeamWatermark } from "./TeamWatermark";
import { useStrings } from "../lib/useSettings";

export interface StatLine {
  id: string;
  rank: number;
  team: string;
  accent: string;
  title: string;
  detail: string;
  value: string;
  mine: boolean;
}

function Line({ line }: { line: StatLine }) {
  const first = line.rank === 1;
  return (
    <li
      className="relative flex items-center gap-2.5 border-t border-line-soft px-4 py-2 first:border-t-0"
      style={
        line.mine
          ? { background: `color-mix(in srgb, ${line.accent} 13%, transparent)` }
          : undefined
      }
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1.5 left-0 w-[3px] rounded-full"
        style={{ background: line.accent, opacity: first ? 1 : 0.35 }}
      />
      <span
        className="mono-tabular flex h-[21px] w-6 shrink-0 items-center justify-center rounded-md text-[13px] font-bold text-mist"
        style={
          first
            ? {
                color: line.accent,
                background: `color-mix(in srgb, ${line.accent} 16%, transparent)`,
              }
            : undefined
        }
      >
        {line.rank}
      </span>
      <TeamLogo abbr={line.team} size={30} accent={line.accent} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-display text-[15px] font-semibold text-paper">
            {line.title}
          </span>
          {line.mine && <FavouriteStar accent={line.accent} />}
        </span>
        <span className="mono-tabular block text-[12.5px] whitespace-nowrap text-mist">
          {line.detail}
        </span>
      </span>
      <span
        className={clsx(
          "mono-tabular shrink-0 font-bold whitespace-nowrap text-paper",
          first ? "text-[20px]" : "text-[16.5px]",
        )}
      >
        {line.value}
      </span>
    </li>
  );
}

/**
 * One stat, one list: built like a division card, banner included, in the
 * colours of whoever leads it. The first few show; the rest is a tap away.
 */
export function StatCard({
  title,
  note,
  lines,
  shown,
  moreLabel,
}: {
  title: string;
  note?: string;
  lines: StatLine[];
  /** How many are there before "show all". */
  shown: number;
  moreLabel: string;
}) {
  const t = useStrings();
  const [open, setOpen] = useState(false);
  // Thirty-two rows in ten closed cards is a lot of page nobody asked for yet.
  const [opened, setOpened] = useState(false);
  const accent = lines[0].accent;

  return (
    <section className="animate-rise relative overflow-hidden rounded-2xl border border-line bg-ink/55">
      <header
        className="relative flex items-baseline gap-2 overflow-hidden px-4 py-3"
        style={{
          background: `linear-gradient(102deg, color-mix(in srgb, ${accent} 30%, transparent) 0%, color-mix(in srgb, ${accent} 7%, transparent) 52%, transparent 100%)`,
        }}
      >
        <TeamWatermark abbr={lines[0].team} size={84} opacity={0.22} bleed={6} />
        <h3 className="relative font-display text-[16.5px] font-bold text-paper">{title}</h3>
        {note && <span className="relative font-display text-[13px] text-fog">{note}</span>}
      </header>
      <div
        className="h-[2px] w-full"
        style={{
          background: `linear-gradient(90deg, ${accent}, color-mix(in srgb, ${accent} 20%, transparent) 45%, transparent 78%)`,
        }}
      />

      <ol>
        {lines.slice(0, shown).map((line) => (
          <Line key={line.id} line={line} />
        ))}
      </ol>

      {lines.length > shown && (
        <>
          <div className="drawer" data-open={open} inert={!open}>
            <div>
              {opened && (
                <ol className="border-t border-line-soft">
                  {lines.slice(shown).map((line) => (
                    <Line key={line.id} line={line} />
                  ))}
                </ol>
              )}
            </div>
          </div>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              setOpened(true);
              setOpen((v) => !v);
            }}
            className="flex w-full items-center justify-center gap-2 border-t border-line-soft px-4 py-2.5 font-display text-[14px] font-medium text-fog transition-colors hover:text-paper"
          >
            {open ? t.showLess : moreLabel}
            <span
              aria-hidden="true"
              className="font-mono text-[15.5px] text-mist transition-transform"
              style={{ transform: open ? "rotate(45deg)" : "none" }}
            >
              +
            </span>
          </button>
        </>
      )}
    </section>
  );
}
