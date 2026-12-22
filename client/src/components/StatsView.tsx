import { useRef, useState, type ReactNode } from "react";
import { clsx } from "clsx";
import { SeasonFacts } from "./SeasonFacts";
import { Shimmer } from "./Shimmer";
import { StatCard, type StatLine } from "./StatCard";
import { StrengthMap } from "./StrengthMap";
import { TeamLogo } from "./TeamLogo";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { edgeFadeMask, useOverflowEdges } from "../hooks/useOverflowEdges";
import { useStats } from "../hooks/useStats";
import {
  PLAYER_ORDER,
  STATS_TABS,
  TEAM_ORDER,
  formatStat,
  placeSuffix,
  rankOf,
  ranks,
  type PlayerGroup,
  type StatsTab,
  type TeamGroup,
} from "../lib/stats";
import { useFavourite, useLocale, useStrings } from "../lib/useSettings";
import type { LeagueStats, Snapshot, TeamEntry, TeamStatKey } from "../lib/types";

/** Narrows the page to one kind of stat; the row scrolls when it has to. */
function Chips<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (next: T) => void;
  label: string;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const mask = edgeFadeMask(useOverflowEdges(bar), 30);
  return (
    <div
      ref={bar}
      role="radiogroup"
      aria-label={label}
      className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 [contain:paint] sm:mx-0 sm:px-0"
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          onClick={() => onChange(option.id)}
          className={clsx(
            "shrink-0 rounded-full border px-3.5 py-1.5 font-display text-[14.5px] font-medium whitespace-nowrap transition-colors",
            value === option.id
              ? "border-paper bg-paper text-abyss"
              : "border-line bg-ink/60 text-fog hover:border-fog/40 hover:text-paper",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const Grid = ({ children }: { children: ReactNode }) => (
  // `items-start`: an opened card doesn't stretch the ones beside it.
  <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
    {children}
  </div>
);

function Players({
  players,
  teams,
  shown,
}: {
  players: LeagueStats["players"];
  teams: Map<string, TeamEntry>;
  shown: number;
}) {
  const t = useStrings();
  const locale = useLocale();
  const favourite = useFavourite();
  const [group, setGroup] = useState<PlayerGroup | "all">("all");

  return (
    <>
      <Chips
        label={t.statsKind}
        value={group}
        onChange={setGroup}
        options={[
          { id: "all", label: t.statsAll },
          { id: "passing", label: "Passing" },
          { id: "rushing", label: "Rushing" },
          { id: "receiving", label: "Receiving" },
          { id: "defence", label: t.statsDefence },
          { id: "scoring", label: "Scoring" },
        ]}
      />
      <Grid>
        {PLAYER_ORDER.filter((stat) => group === "all" || stat.group === group).map(({ key }) => {
          const rows = players[key];
          if (!rows?.length) return null;
          const places = ranks(rows);
          const lines = rows.map(
            (row, i): StatLine => ({
              id: `${row.name}:${row.team}`,
              rank: places[i],
              team: row.team,
              accent: teams.get(row.team)?.accent ?? "var(--color-fog)",
              title: row.name,
              detail: [row.team, row.position].filter(Boolean).join(" · "),
              value: formatStat(key, row.value, locale),
              mine: row.team === favourite,
            }),
          );
          return (
            <StatCard
              key={key}
              title={t.playerStats[key]}
              note={key === "passerRating" ? t.ratingRule : undefined}
              lines={lines}
              shown={shown}
              moreLabel={t.showTop.replace("{n}", String(rows.length))}
            />
          );
        })}
      </Grid>
    </>
  );
}

/** Where the reader's own team stands, before anybody else's. */
function OwnTeam({
  team,
  stats,
}: {
  team: TeamEntry;
  stats: NonNullable<LeagueStats["teams"]>;
}) {
  const t = useStrings();
  const locale = useLocale();
  return (
    <section
      className="animate-rise rounded-2xl border px-4 py-3.5"
      style={{
        borderColor: `color-mix(in srgb, ${team.accent} 45%, transparent)`,
        background: `linear-gradient(110deg, color-mix(in srgb, ${team.accent} 20%, var(--color-ink)), var(--color-ink) 65%)`,
      }}
    >
      <header className="flex items-center gap-2.5">
        <TeamLogo abbr={team.abbr} size={30} accent={team.accent} />
        <h3 className="min-w-0 flex-1 truncate font-display text-[17px] font-bold text-paper">
          {team.name}
        </h3>
        <span className="font-display text-[13px] text-mist">{t.rankOf32}</span>
      </header>
      <dl className="mt-3 grid grid-cols-5 gap-x-2 gap-y-3 lg:grid-cols-10">
        {TEAM_ORDER.map(({ key }) => {
          const place = rankOf(stats[key], team.abbr);
          return (
            <div key={key} className="flex flex-col justify-between gap-0.5">
              <dt className="font-display text-[12px] leading-tight text-fog">
                {t.teamStatsShort[key]}
              </dt>
              <dd className="mono-tabular text-[18px] font-bold whitespace-nowrap text-paper">
                {place ?? "—"}
                {place !== null && (
                  <span className="ml-px font-display text-[13px] font-semibold text-fog">
                    {placeSuffix(place, locale)}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function Teams({
  stats,
  teams,
  shown,
}: {
  stats: NonNullable<LeagueStats["teams"]>;
  teams: Map<string, TeamEntry>;
  shown: number;
}) {
  const t = useStrings();
  const locale = useLocale();
  const favourite = useFavourite();
  const [group, setGroup] = useState<TeamGroup | "all">("all");
  const own = favourite ? teams.get(favourite) : undefined;

  const note = (key: TeamStatKey) =>
    key === "penalties"
      ? t.fewestFirst
      : ["thirdDowns", "turnovers", "sacks"].includes(key)
        ? undefined
        : t.perGame;

  return (
    <>
      <StrengthMap scored={stats.points} allowed={stats.pointsAllowed} teams={teams} />
      {own && <OwnTeam team={own} stats={stats} />}
      <Chips
        label={t.statsKind}
        value={group}
        onChange={setGroup}
        options={[
          { id: "all", label: t.statsAll },
          { id: "attack", label: t.statsAttack },
          { id: "defence", label: t.statsDefence },
          { id: "discipline", label: t.statsDiscipline },
        ]}
      />
      <Grid>
        {TEAM_ORDER.filter((stat) => group === "all" || stat.group === group).map(({ key }) => {
          const rows = stats[key];
          if (rows.length === 0) return null;
          const places = ranks(rows);
          const lines = rows.map((row, i): StatLine => {
            const team = teams.get(row.team);
            return {
              id: row.team,
              rank: places[i],
              team: row.team,
              accent: team?.accent ?? "var(--color-fog)",
              title: team?.name ?? row.team,
              detail: team?.record ?? row.team,
              value: formatStat(key, row.value, locale),
              mine: row.team === favourite,
            };
          });
          return (
            <StatCard
              key={key}
              title={t.teamStats[key]}
              note={note(key)}
              lines={lines}
              shown={shown}
              moreLabel={t.showAll.replace("{n}", String(rows.length))}
            />
          );
        })}
      </Grid>
    </>
  );
}

/**
 * Who leads the league, and where every team stands — `/stats`.
 *
 * Three pages under one tab, each with its own URL. The numbers are the regular
 * season's throughout, also in January: a passer whose team is out has no way
 * to keep up with one still playing.
 */
export function StatsView({
  snapshot,
  teams,
  tab,
  onTab,
  onOpenGame,
}: {
  snapshot: Snapshot;
  teams: Map<string, TeamEntry>;
  tab: StatsTab;
  onTab: (next: StatsTab) => void;
  onOpenGame: (id: string) => void;
}) {
  const t = useStrings();
  const { stats, error } = useStats(snapshot);
  const wide = useMediaQuery("(min-width: 768px)");
  const shown = wide ? 5 : 3;

  const titles: Record<StatsTab, string> = {
    players: t.statsLeaders,
    teams: t.statsTeams,
    season: t.statsSeason,
  };
  const labels: Record<StatsTab, string> = {
    players: t.statsTabPlayers,
    teams: t.statsTabTeams,
    season: t.season,
  };
  const message = (text: string) => (
    <p className="rounded-xl border border-line bg-ink/40 px-4 py-6 text-center font-display text-[14px] text-mist">
      {text}
    </p>
  );

  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-[clamp(28px,7vw,38px)] leading-none font-bold tracking-[-0.03em] text-paper">
            {titles[tab]}
          </h2>
          <p className="mt-2 font-display text-[14px] text-mist">
            {stats && stats.throughWeek > 0
              ? t.statsThrough.replace("{n}", String(stats.throughWeek))
              : t.statsRegular}
          </p>
        </div>
        <nav
          aria-label={t.routeStats}
          className="flex rounded-full border border-line bg-ink/70 p-0.5 sm:w-[330px]"
        >
          {STATS_TABS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={clsx(
                "flex-1 rounded-full px-3 py-1.5 font-display text-[15px] font-medium transition-colors",
                tab === id ? "bg-brand/15 text-brand" : "text-mist hover:text-fog",
              )}
            >
              {labels[id]}
            </button>
          ))}
        </nav>
      </header>

      {error ? (
        message(t.statsFailed)
      ) : !stats ? (
        <Grid>
          {Array.from({ length: wide ? 6 : 3 }, (_, i) => (
            <Shimmer key={i} className="h-[250px] rounded-2xl" delay={i * 60} />
          ))}
        </Grid>
      ) : !stats.facts ? (
        message(t.statsNotYet)
      ) : tab === "season" ? (
        <SeasonFacts facts={stats.facts} teams={teams} onOpenGame={onOpenGame} />
      ) : tab === "teams" ? (
        stats.teams ? (
          <Teams stats={stats.teams} teams={teams} shown={shown} />
        ) : (
          message(t.statsFailed)
        )
      ) : (
        <Players players={stats.players} teams={teams} shown={shown} />
      )}
    </div>
  );
}
