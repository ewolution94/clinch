import type { ReactNode } from "react";
import { TeamLogo } from "./TeamLogo";
import { useLocale, useStrings } from "../lib/useSettings";
import type { FactGame, SeasonFacts as Facts, TeamEntry } from "../lib/types";

/** `{n}`-style gaps in a sentence, as the rest of the copy has them. */
function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}

const CELL =
  "flex w-full items-center gap-4 rounded-2xl border border-line bg-ink/55 px-4 py-3.5 text-left";

function Fact({
  value,
  title,
  children,
  onOpen,
}: {
  value: string;
  title: string;
  children?: ReactNode;
  /** Set when the number is one game: the whole card opens it. */
  onOpen?: () => void;
}) {
  const body = (
    <>
      <span className="w-[84px] shrink-0 font-display text-[36px] leading-none font-bold tracking-[-0.04em] text-paper">
        {value}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-display text-[15px] leading-snug font-semibold text-paper">
          {title}
        </span>
        <span className="font-display text-[14px] leading-snug text-fog">{children}</span>
      </span>
    </>
  );
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={`${CELL} transition-colors hover:border-fog/30 hover:bg-ink-2/50`}
    >
      {body}
      <svg
        width="7"
        height="12"
        viewBox="0 0 7 12"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0 text-mist"
      >
        <path d="M1 1l5 5-5 5" />
      </svg>
    </button>
  ) : (
    <div className={CELL}>{body}</div>
  );
}

/** The season in eight numbers, all of them counted from final scores. */
export function SeasonFacts({
  facts,
  teams,
  onOpenGame,
}: {
  facts: Facts;
  teams: Map<string, TeamEntry>;
  onOpenGame: (id: string) => void;
}) {
  const t = useStrings();
  const locale = useLocale();
  const name = (abbr: string) => teams.get(abbr)?.name ?? abbr;
  const percent = (part: number, whole: number) =>
    `${Math.round((100 * part) / Math.max(1, whole))}%`;

  /** The winner's score first, whoever was at home. */
  const score = (g: FactGame) =>
    `${Math.max(g.homeScore, g.awayScore)}–${Math.min(g.homeScore, g.awayScore)}`;
  const pairing = (g: FactGame) => (
    <span className="flex items-center gap-2">
      <span className="flex shrink-0 gap-1">
        <TeamLogo abbr={g.away} size={22} />
        <TeamLogo abbr={g.home} size={22} />
      </span>
      <span>{fill(t.factGame, { away: name(g.away), home: name(g.home), week: g.week })}</span>
    </span>
  );

  const { wildest, biggestWin, comeback, longestRun } = facts;
  const behind = comeback && [t.factAfterFirst, t.factAtHalf, t.factAfterThird][comeback.after - 1];

  return (
    <div className="animate-rise grid gap-3 md:grid-cols-2 min-[1700px]:grid-cols-4">
      <Fact
        value={facts.averagePoints.toLocaleString(locale, { minimumFractionDigits: 1 })}
        title={t.factAverage}
      >
        {fill(t.factPlayed, { n: facts.games })}
      </Fact>
      <Fact value={percent(facts.homeWins, facts.homeGames)} title={t.factHome}>
        {fill(t.factHomeOf, { n: facts.homeWins, total: facts.homeGames })}
      </Fact>
      <Fact value={String(facts.oneScore)} title={t.factClose}>
        {fill(t.factCloseOf, { pct: percent(facts.oneScore, facts.games) })}
      </Fact>
      <Fact value={String(facts.overtime)} title={t.factOvertime}>
        {fill([t.factNoTies, t.factTie][facts.ties] ?? t.factTies, { n: facts.ties })}
      </Fact>
      {wildest && (
        <Fact
          value={String(wildest.homeScore + wildest.awayScore)}
          title={fill(t.factWildest, { score: score(wildest) })}
          onOpen={() => onOpenGame(wildest.id)}
        >
          {pairing(wildest)}
        </Fact>
      )}
      {biggestWin && (
        <Fact
          value={String(Math.abs(biggestWin.homeScore - biggestWin.awayScore))}
          title={fill(t.factBlowout, { score: score(biggestWin) })}
          onOpen={() => onOpenGame(biggestWin.id)}
        >
          {pairing(biggestWin)}
        </Fact>
      )}
      {comeback && behind && (
        <Fact
          value={String(comeback.by)}
          title={fill(behind, { score: score(comeback) })}
          onOpen={() => onOpenGame(comeback.id)}
        >
          {pairing(comeback)}
        </Fact>
      )}
      {longestRun && (
        <Fact value={String(longestRun.length)} title={t.factRun}>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {longestRun.teams.slice(0, 6).map((abbr) => (
              <TeamLogo key={abbr} abbr={abbr} size={22} />
            ))}
            <span>
              {longestRun.teams.length <= 3
                ? longestRun.teams.map(name).join(", ")
                : fill(t.factRunTeams, { n: longestRun.teams.length })}
            </span>
          </span>
        </Fact>
      )}
    </div>
  );
}
