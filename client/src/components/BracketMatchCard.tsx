import { clsx } from "clsx";
import { TeamLogo } from "./TeamLogo";
import { FavouriteStar } from "./Marks";
import type { BracketMatch } from "../lib/bracket";
import type { TeamEntry } from "../lib/types";
import { useFavourite, useStrings } from "../lib/useSettings";
import type { BracketSource } from "../lib/bracket";
import { fill } from "../lib/strings";

interface BracketMatchCardProps {
  match: BracketMatch;
  onPick: (matchId: string, abbr: string) => void;
  /** Only offered once a real game exists behind the matchup. */
  onOpenGame?: (id: string) => void;
  /** Mirrors the layout for the NFC half so both sides read inward. */
  mirrored?: boolean;
  size?: "sm" | "lg";
}

interface SideProps {
  team: TeamEntry | null;
  source: BracketSource;
  score: number | null;
  won: boolean;
  lost: boolean;
  mirrored: boolean;
  size: "sm" | "lg";
  onPick: () => void;
  /** Keeps the score clear of the corner "open game" button. */
  reserveCorner?: boolean;
}

function Side({
  team,
  source,
  score,
  won,
  lost,
  mirrored,
  size,
  onPick,
  reserveCorner,
}: SideProps) {
  const t = useStrings();
  const large = size === "lg";
  const height = large ? "h-12" : "h-9";
  const favourite = useFavourite();

  // An unfilled slot says where its team will come from, quietly.
  if (!team) {
    return (
      <div
        className={clsx(
          "flex items-center px-2.5",
          height,
          mirrored && "flex-row-reverse",
        )}
      >
        <span className="truncate font-mono text-[10.5px] tracking-[0.08em] whitespace-nowrap text-mist uppercase">
          {source ? t[source] : t.tbd}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={won}
      title={fill(t.advanceTeam, { team: `${team.location} ${team.name}` })}
      className={clsx(
        "group/side relative flex w-full items-center gap-2 overflow-hidden px-2.5 transition-colors",
        height,
        mirrored && "flex-row-reverse",
        /* The "open game" affordance is pinned to this card's bottom-right
           corner — which is exactly where this row puts its score. Without a
           reserved gutter the button sits on top of the number, and a played
           wild card game reads "30" as "3". */
        reserveCorner && "pr-9",
        won
          ? "text-paper"
          : lost
            ? "text-mist"
            : "text-fog hover:text-paper",
      )}
      style={
        won
          ? {
              background: `linear-gradient(${mirrored ? "270deg" : "90deg"}, color-mix(in srgb, ${team.accent} 28%, transparent), transparent 85%)`,
            }
          : undefined
      }
    >
      <span
        aria-hidden="true"
        className={clsx(
          "absolute inset-y-0 w-[3px] transition-opacity",
          mirrored ? "right-0" : "left-0",
        )}
        style={{ background: team.accent, opacity: won ? 1 : lost ? 0.2 : 0.4 }}
      />
      <span
        className={clsx(
          "mono-tabular shrink-0 text-[12px] text-mist",
          mirrored ? "pl-1" : "pr-0.5",
        )}
      >
        {team.seed}
      </span>
      {/* Out is said by the mark and the grey, never by text too faint to read. */}
      <TeamLogo
        abbr={team.abbr}
        size={large ? 26 : 20}
        accent={team.accent}
        className={lost ? "opacity-55" : undefined}
      />
      <span
        className={clsx(
          "flex min-w-0 flex-1 items-baseline gap-2",
          mirrored && "flex-row-reverse",
        )}
      >
        <span
          className={clsx(
            "mono-tabular shrink-0 font-bold",
            large ? "text-[15.5px]" : "text-[14.5px]",
          )}
        >
          {team.abbr}
        </span>
        {team.abbr === favourite && (
          <span className="self-center">
            <FavouriteStar accent={team.accent} />
          </span>
        )}
        {/* Desktop bracket columns are ~140px; a phone's are full width. Only
            the wide ones have room for a name next to the abbreviation. */}
        <span className={clsx("hidden truncate font-display text-[15.5px] @[260px]/match:inline", !lost && "opacity-85")}>
          {team.name}
        </span>
      </span>
      <span
        className={clsx(
          "mono-tabular shrink-0 whitespace-nowrap",
          large ? "text-[14.5px]" : "text-[14px]",
          score !== null ? "font-bold" : "text-mist",
        )}
      >
        {score !== null ? score : team.record}
      </span>
    </button>
  );
}

export function BracketMatchCard({
  match,
  onPick,
  onOpenGame,
  mirrored = false,
  size = "sm",
}: BracketMatchCardProps) {
  const t = useStrings();
  const settled = match.winner !== null;
  const homeWon = settled && match.winner?.abbr === match.home?.abbr;
  const awayWon = settled && match.winner?.abbr === match.away?.abbr;

  const openable = Boolean(match.gameId && onOpenGame);

  return (
    <div
      className={clsx(
        "@container/match relative overflow-hidden rounded-lg border bg-ink/70 backdrop-blur-sm transition-colors",
        match.decidedBy === "pick"
          ? "border-brand/45"
          : match.decidedBy === "played"
            ? "border-line"
            : "border-line/70 hover:border-line",
      )}
    >
      {/* Only a real fixture gets this. A projected matchup has no game to open. */}
      {openable && (
        <button
          type="button"
          onClick={() => onOpenGame?.(match.gameId!)}
          data-game-id={match.gameId}
          aria-label={t.gameDetail}
          title={t.gameDetail}
          className={clsx(
            "group/open absolute right-0 bottom-0 z-10 flex w-9 items-center justify-center font-mono text-[13px] text-mist transition-colors hover:text-paper",
            size === "lg" ? "h-12" : "h-9",
          )}
        >
          {/* The whole corner takes the tap; the chip stays small. */}
          <span className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-abyss/80 transition-colors group-hover/open:border-fog/40">
            ↗
          </span>
        </button>
      )}
      {match.decidedBy === "pick" && (
        <span
          /* On the line between the two teams, the only strip of the card with nothing in it: in the
             corner it sat over a record. At the records' end, clear of both. */
          className={clsx(
            "pointer-events-none absolute top-1/2 z-10 -translate-y-1/2 rounded-md border border-brand/45 bg-ink px-1.5 py-[2px] font-mono text-[10.5px] leading-none tracking-[0.14em] text-brand",
            mirrored ? "left-2" : "right-2",
          )}
          title={t.pickHint}
        >
          {t.pick}
        </span>
      )}
      <Side
        team={match.home}
        source={match.homeSource}
        score={match.score?.home ?? null}
        won={homeWon}
        lost={settled && !homeWon}
        mirrored={mirrored}
        size={size}
        onPick={() => match.home && onPick(match.id, match.home.abbr)}
      />
      <div className="h-px bg-line-soft" />
      <Side
        team={match.away}
        reserveCorner={openable}
        source={match.awaySource}
        score={match.score?.away ?? null}
        won={awayWon}
        lost={settled && !awayWon}
        mirrored={mirrored}
        size={size}
        onPick={() => match.away && onPick(match.id, match.away.abbr)}
      />
    </div>
  );
}

/** The 1 seed enters at the divisional round, so it needs a slot of its own. */
export function ByeCard({
  team,
  mirrored = false,
}: {
  team: TeamEntry | null;
  mirrored?: boolean;
}) {
  const t = useStrings();
  const favouriteAbbr = useFavourite();
  if (!team) return null;
  const favourite = team.abbr === favouriteAbbr;

  return (
    <div
      className="@container/match overflow-hidden rounded-lg border border-gold/30"
      style={{
        background: `linear-gradient(${mirrored ? "270deg" : "90deg"}, color-mix(in srgb, ${team.accent} 24%, var(--color-ink)), var(--color-ink) 85%)`,
      }}
    >
      <div
        className={clsx(
          "flex h-9 items-center gap-2 px-2.5",
          mirrored && "flex-row-reverse",
        )}
      >
        <span className="mono-tabular shrink-0 text-[12px] text-gold">1</span>
        <TeamLogo abbr={team.abbr} size={20} accent={team.accent} />
        <span
          className={clsx(
            "flex min-w-0 flex-1 items-baseline gap-2",
            mirrored && "flex-row-reverse",
          )}
        >
          <span className="mono-tabular shrink-0 text-[14.5px] font-bold text-paper">
            {team.abbr}
          </span>
          {favourite && (
            <span className="self-center">
              <FavouriteStar accent={team.accent} />
            </span>
          )}
          <span className="hidden truncate font-display text-[15.5px] text-fog @[260px]/match:inline">
            {team.name}
          </span>
        </span>
        <span className="mono-tabular shrink-0 text-[13px] whitespace-nowrap text-mist">
          {team.record}
        </span>
      </div>
      <div
        className={clsx(
          "flex min-h-6 items-center bg-gold/10 px-2.5 py-0.5",
          mirrored && "justify-end",
        )}
      >
        <span className="font-mono text-[10.5px] tracking-[0.1em] whitespace-nowrap text-gold">
          {t.firstRoundBye}
        </span>
      </div>
    </div>
  );
}
