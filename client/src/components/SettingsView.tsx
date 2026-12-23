import { clsx } from "clsx";
import { SelectField } from "./SelectField";
import { landingTab, orderTabs, type OptionalTab } from "../lib/tabs";
import { useSettings, useStrings } from "../lib/useSettings";
import "../../vendor/ewo/elements/reorder.js";
import "../../vendor/ewo/elements/switch.js";
// The ewo-* elements' JSX typing.
import type {} from "../../vendor/ewo/elements/react";
import type { ConferenceView } from "../lib/types";
import type {
  ConferencePref,
  Landing,
  Lang,
  Motion,
  Settings,
  Theme,
} from "../lib/settings";

interface SettingsViewProps {
  /** For the favourite-team picker; empty until the first snapshot lands. */
  conferences: ConferenceView[];
}

function Row({
  label,
  hint,
  inline = false,
  children,
}: {
  label: string;
  hint?: string;
  /** A control small enough to stay beside the text on a phone: a switch. */
  inline?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={clsx(
        "flex border-b border-line-soft py-3.5 last:border-b-0 sm:gap-6",
        inline
          ? "items-center justify-between gap-4"
          : "flex-col gap-2 sm:flex-row sm:items-center sm:justify-between",
      )}
    >
      <div className="min-w-0">
        <div className="font-display text-[14.5px] font-semibold text-paper">
          {label}
        </div>
        {hint && (
          <div className="mt-0.5 font-display text-[12.5px] leading-snug text-mist">
            {hint}
          </div>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** The same pill language as the header's view tabs, at a smaller size. */
function Segmented<T extends string>({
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
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex w-full gap-1 rounded-full border border-line bg-abyss-2/70 p-1 sm:w-auto"
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          onClick={() => onChange(option.id)}
          className={clsx(
            "flex-1 rounded-full px-3 py-1.5 font-mono text-[12px] tracking-[0.08em] whitespace-nowrap transition-colors sm:flex-none",
            value === option.id
              ? "bg-paper text-abyss"
              : "text-mist hover:text-fog",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Preferences as a page of its own, at /settings.
 *
 * This was a bottom sheet opened from a cog. On Eric's iPhone (Chrome, so
 * WebKit) it froze intermittently even after every cause that could be
 * measured here was removed — see "The settings sheet" in docs/DECISIONS.md.
 * As a plain route there is no overlay, scroll lock or dialog focus handling
 * left to go wrong; a proper sheet can come back once that freeze is found.
 */
export function SettingsView({ conferences }: SettingsViewProps) {
  // The theme and language pills show what the page shows (a device that hasn't
  // picked one gets Dashboard's, else dark and English); a tap makes it this
  // device's pick. Motion has its own first choice for that, Default.
  const { settings, shown, update } = useSettings();
  const t = useStrings();

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    update({ [key]: value } as Partial<Settings>);

  const tabNames: Record<OptionalTab, string> = {
    standings: t.routeStandings,
    week: t.routeWeek,
    team: t.routeTeam,
    playoffs: t.routePlayoffs,
    bracket: t.routeBracket,
    stats: t.routeStats,
  };
  const { hiddenTabs, tabOrder } = settings;
  const kept = tabOrder.filter((tab) => !hiddenTabs.includes(tab));
  const showTab = (tab: OptionalTab, on: boolean) =>
    set(
      "hiddenTabs",
      on ? hiddenTabs.filter((hidden) => hidden !== tab) : [...hiddenTabs, tab],
    );

  // Reduced motion beats the creative theme — worth saying out loud rather than
  // leaving the reader to wonder why nothing moves.
  const motionReduced =
    shown.motion === "reduced" ||
    (shown.motion === "system" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  return (
    <section
      aria-labelledby="settings-title"
      className="mx-auto flex w-full max-w-[640px] flex-col gap-4"
    >
      <header className="px-1">
        <h2
          id="settings-title"
          className="font-display text-[clamp(24px,6vw,34px)] leading-none font-bold tracking-[-0.02em] text-paper"
        >
          {t.settingsTitle}
        </h2>
        <p className="mt-2 font-display text-[13px] leading-snug text-mist">
          {t.settingsHint}
        </p>
      </header>

      <div className="rounded-2xl border border-line bg-ink/70 px-5 py-1">
        <Row label={t.theme} hint={t.themeHint}>
          <Segmented<Theme>
            label={t.theme}
            value={shown.theme}
            onChange={(v) => set("theme", v)}
            options={[
              { id: "dark", label: t.themeDark },
              { id: "light", label: t.themeLight },
              { id: "creative", label: t.themeCreative },
            ]}
          />
        </Row>

        {shown.theme === "creative" && motionReduced && (
          <p className="-mt-1 pb-3 font-display text-[12.5px] leading-snug text-gold">
            {t.motionOverridesCreative}
          </p>
        )}

        <Row label={t.language}>
          <Segmented<Lang>
            label={t.language}
            value={shown.lang}
            onChange={(v) => set("lang", v)}
            options={[
              { id: "en", label: "English" },
              { id: "de", label: "Deutsch" },
            ]}
          />
        </Row>

        <Row label={t.favouriteTeam} hint={t.favouriteHint}>
          <SelectField
            aria-label={t.favouriteTeam}
            value={settings.favourite ?? ""}
            onChange={(e) => set("favourite", e.target.value || null)}
            wrapperClassName="w-full sm:inline-block sm:w-auto"
            className="sm:w-auto"
          >
            <option value="">{t.favouriteNone}</option>
            {conferences.flatMap((conference) =>
              conference.divisions.map((division) => (
                <optgroup
                  key={division.id}
                  label={`${conference.id} ${division.name}`}
                >
                  {/* Alphabetical, not by rank: the standings order moves
                        every week, a list you pick from shouldn't. */}
                  {[...division.teams]
                    .sort((a, b) => a.location.localeCompare(b.location))
                    .map((team) => (
                      <option key={team.abbr} value={team.abbr}>
                        {team.location} {team.name}
                      </option>
                    ))}
                </optgroup>
              )),
            )}
          </SelectField>
        </Row>

        <div
          role="group"
          aria-label={t.tabs}
          className="border-b border-line-soft pt-3.5 pb-2"
        >
          <div className="font-display text-[14.5px] font-semibold text-paper">
            {t.tabs}
          </div>
          <div className="mt-0.5 font-display text-[12.5px] leading-snug text-mist">
            {t.tabsHint}
          </div>
          <ewo-reorder
            label={t.tabs}
            className="tab-order mt-1.5 font-display"
            onchange={(event) => {
              // The switches in the rows fire a `change` of their own through here.
              if (event.target !== event.currentTarget) return;
              set("tabOrder", orderTabs(event.detail.order));
            }}
          >
            {tabOrder.map((tab) => (
              <div
                key={tab}
                data-key={tab}
                data-label={tabNames[tab]}
                className="flex items-center justify-between gap-4 text-[14px] text-paper"
              >
                <span>{tabNames[tab]}</span>
                <ewo-switch
                  aria-label={tabNames[tab]}
                  tone="accent"
                  checked={kept.includes(tab)}
                  // The bar keeps at least one view beside Settings.
                  disabled={kept.length === 1 && kept[0] === tab}
                  onchange={(event) => showTab(tab, event.detail.checked)}
                />
              </div>
            ))}
          </ewo-reorder>
        </div>

        <Row label={t.opensOn} hint={t.opensOnHint}>
          <SelectField
            aria-label={t.opensOn}
            value={
              settings.landing === "last"
                ? "last"
                : landingTab(settings.landing, tabOrder, hiddenTabs)
            }
            onChange={(e) => set("landing", e.target.value as Landing)}
            wrapperClassName="w-full sm:inline-block sm:w-auto"
            className="sm:w-auto"
          >
            {kept.map((tab) => (
              <option key={tab} value={tab}>
                {tabNames[tab]}
              </option>
            ))}
            <option value="last">{t.landingLast}</option>
          </SelectField>
        </Row>

        <Row label={t.defaultConference} hint={t.defaultConferenceHint}>
          <Segmented<ConferencePref>
            label={t.defaultConference}
            value={settings.conference}
            onChange={(v) => set("conference", v)}
            options={[
              { id: "AFC", label: "AFC" },
              { id: "NFC", label: "NFC" },
              { id: "last", label: t.conferenceLast },
            ]}
          />
        </Row>

        <Row label={t.germanTv} hint={t.germanTvHint} inline>
          <ewo-switch
            aria-label={t.germanTv}
            tone="accent"
            checked={settings.germanTv}
            onchange={(event) => set("germanTv", event.detail.checked)}
          />
        </Row>

        <Row label={t.motion} hint={t.motionHint}>
          <Segmented<Motion>
            label={t.motion}
            value={settings.motion}
            onChange={(v) => set("motion", v)}
            options={[
              { id: "system", label: t.motionSystem },
              { id: "full", label: t.motionFull },
              { id: "reduced", label: t.motionReduced },
            ]}
          />
        </Row>

        {/* Bugs and ideas, to Dashboard; shows nothing until /_f.js has defined it. */}
        <div className="feedback border-t border-line-soft py-3.5">
          <ewo-feedback></ewo-feedback>
        </div>
      </div>
    </section>
  );
}
