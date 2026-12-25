import { memo } from "react";
import { TeamLogo } from "./TeamLogo";
import { TeamWatermark } from "./TeamWatermark";
import type { Snapshot, TeamEntry } from "../lib/types";
import { fill } from "../lib/strings";
import { useStrings } from "../lib/useSettings";

interface SeasonHeroProps {
  snapshot: Snapshot;
}

/**
 * The two cards used to mirror each other — the AFC card's gradient and mark ran
 * left-to-right, the NFC card's right-to-left. But their *contents* never
 * mirrored: the logo and the name stayed left on both. So the NFC card put its
 * watermark directly underneath its own logo, and the pair read as a bug rather
 * than as symmetry. They are now identical, which is what "consistent" means
 * when the thing being repeated is a card in a row.
 */
function TopSeed({
  team,
  conference,
}: {
  team: TeamEntry;
  conference: string;
}) {
  const t = useStrings();
  return (
    <div
      className="relative flex flex-1 items-center gap-3 overflow-hidden rounded-xl border border-line/70 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3"
      style={{
        background: `linear-gradient(95deg, color-mix(in srgb, ${team.accent} 24%, transparent) 0%, transparent 72%)`,
      }}
    >
      <TeamWatermark abbr={team.abbr} size={112} opacity={0.18} />
      <TeamLogo abbr={team.abbr} size={48} accent={team.accent} eager />
      <div className="relative flex min-w-0 flex-col leading-none">
        <span
          className="font-mono text-[11.5px] tracking-[0.2em]"
          style={{ color: team.accent }}
        >
          {fill(t.topSeed, { conference })}
        </span>
        <span className="mt-1 truncate font-display text-[18.5px] font-bold tracking-tight text-paper sm:text-[21px]">
          {team.name}
        </span>
        <span className="mono-tabular mt-1 text-[14px] whitespace-nowrap text-mist">
          {team.record} · {team.streak}
        </span>
      </div>
    </div>
  );
}

/**
 * The banner the standings sit under: where the season is, and who is currently
 * on top of each conference. Every colour on it comes from those two teams, so
 * it changes character as the season turns over.
 */
export const SeasonHero = memo(function SeasonHero({
  snapshot,
}: SeasonHeroProps) {
  const t = useStrings();
  const afc = snapshot.conferences.find((c) => c.id === "AFC")?.seeds[0];
  const nfc = snapshot.conferences.find((c) => c.id === "NFC")?.seeds[0];
  const played = snapshot.week.number;
  const progress = Math.min(100, (played / snapshot.week.total) * 100);

  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-ink/45 p-4 backdrop-blur-sm sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            afc && nfc
              ? `radial-gradient(ellipse 60% 120% at 0% 50%, color-mix(in srgb, ${afc.accent} 16%, transparent), transparent 70%), radial-gradient(ellipse 60% 120% at 100% 50%, color-mix(in srgb, ${nfc.accent} 16%, transparent), transparent 70%)`
              : undefined,
        }}
      />

      {/* Only visible under the creative theme, which is what .hero-sweep gates —
          a floodlight crossing the banner. Inert everywhere else. */}
      <span
        aria-hidden="true"
        className="hero-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3"
        style={{
          background:
            "linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-paper) 14%, transparent), transparent)",
        }}
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-8">
        <div className="shrink-0">
          <div className="flex items-baseline gap-2.5">
            <h1 className="font-display text-[clamp(38px,9vw,76px)] leading-[0.85] font-bold tracking-[-0.045em] text-paper">
              {snapshot.season.type === 2
                ? `${t.weekWord} ${played}`.toUpperCase()
                : snapshot.week.label.toUpperCase()}
            </h1>
            <span className="mono-tabular text-[15.5px] text-mist">
              / {snapshot.week.total}
            </span>
          </div>

          <div className="mt-3 flex items-center gap-3 lg:w-[260px]">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand via-gold to-jade transition-[width] duration-1000"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="mono-tabular shrink-0 text-[13px] tracking-wide text-mist">
              {snapshot.season.year}
            </span>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:gap-3">
          {afc && <TopSeed team={afc} conference="AFC" />}
          {nfc && <TopSeed team={nfc} conference="NFC" />}
        </div>
      </div>
    </section>
  );
});
