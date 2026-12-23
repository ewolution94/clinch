/**
 * Reader preferences, stored locally.
 *
 * Ported from PLANUM's `lib/settings.ts`, including the part that matters:
 * `normalize()` merges field by field onto the defaults rather than trusting the
 * parsed blob. A corrupted value, or one written by a future build with renamed
 * fields, then costs that one setting rather than every setting at once.
 *
 * Nothing here goes near a server. Clinch has no accounts and this doesn't
 * change that — it's a preference file in the reader's own browser.
 *
 * The theme and the language stay `default` until this device picks one, and
 * the motion `system`: then Dashboard's value for them, else the built-in one
 * (lib/defaults.ts). Values saved before that existed keep counting as picks.
 */

import type { Shown } from "./defaults";
import { orderTabs, parseHiddenTabs, type OptionalTab } from "./tabs";

/** `creative` is dark with the motion turned up, not a third palette. */
export type Theme = "dark" | "light" | "creative";
export type Lang = "en" | "de";
/** `last` resumes whichever view was open when you left. */
export type Landing =
  | "standings"
  | "week"
  | "team"
  | "playoffs"
  | "bracket"
  | "stats"
  | "last";
export type ConferencePref = "AFC" | "NFC" | "last";
/** `system` defers to prefers-reduced-motion, as the app already did. */
export type Motion = "system" | "full" | "reduced";

export interface Settings {
  /** `default` until this device picks one (lib/defaults.ts). */
  theme: Theme | "default";
  lang: Lang | "default";
  landing: Landing;
  /** The tabs put away; everything else is in the bar (lib/tabs.ts). */
  hiddenTabs: OptionalTab[];
  /** The bar's order, every view in it. */
  tabOrder: OptionalTab[];
  conference: ConferencePref;
  motion: Motion;
  /** A team abbreviation, or null for none. Marked everywhere it appears. */
  favourite: string | null;
  /** RTL and RTL+: the badges, the week's TV band, the channel in calendar entries. */
  germanTv: boolean;
  /** The week view's "only games on TV" filter, remembered between visits. */
  tvOnly: boolean;
  /** Fold games in progress into the standings, as if they ended now. */
  liveStandings: boolean;
  /** Written when `landing` or `conference` is "last"; never shown directly. */
  lastRoute: Landing | null;
  lastConference: "AFC" | "NFC" | null;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "default",
  lang: "default",
  landing: "standings",
  hiddenTabs: [],
  tabOrder: orderTabs(null),
  conference: "AFC",
  motion: "system",
  favourite: null,
  germanTv: false,
  tvOnly: false,
  liveStandings: false,
  lastRoute: null,
  lastConference: null,
};

export const KEY = "clinch-settings-v1";

const THEMES: Settings["theme"][] = ["default", "dark", "light", "creative"];
const LANGS: Settings["lang"][] = ["default", "en", "de"];
const LANDINGS: Landing[] = [
  "standings",
  "week",
  "team",
  "playoffs",
  "bracket",
  "stats",
  "last",
];
const CONFERENCES: ConferencePref[] = ["AFC", "NFC", "last"];
const MOTIONS: Motion[] = ["system", "full", "reduced"];

function one<T extends string>(allowed: T[], value: unknown, fallback: T): T {
  return typeof value === "string" && (allowed as string[]).includes(value)
    ? (value as T)
    : fallback;
}

function normalize(raw: unknown): Settings {
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_SETTINGS };
  const obj = raw as Record<string, unknown>;
  return {
    theme: one(THEMES, obj.theme, DEFAULT_SETTINGS.theme),
    lang: one(LANGS, obj.lang, DEFAULT_SETTINGS.lang),
    landing: one(LANDINGS, obj.landing, DEFAULT_SETTINGS.landing),
    hiddenTabs: parseHiddenTabs(obj.hiddenTabs),
    tabOrder: orderTabs(obj.tabOrder),
    conference: one(CONFERENCES, obj.conference, DEFAULT_SETTINGS.conference),
    motion: one(MOTIONS, obj.motion, DEFAULT_SETTINGS.motion),
    // Shape only: an abbreviation that names no team simply never matches.
    favourite:
      typeof obj.favourite === "string" && /^[A-Z]{2,3}$/.test(obj.favourite)
        ? obj.favourite
        : null,
    germanTv: obj.germanTv === true,
    tvOnly: obj.tvOnly === true,
    liveStandings: obj.liveStandings === true,
    // `== null` rather than `=== undefined`: JSON keeps a null, so a stored
    // "nothing remembered yet" came back as "standings" instead of unset.
    lastRoute:
      obj.lastRoute == null ? null : one(LANDINGS, obj.lastRoute, "standings"),
    lastConference:
      obj.lastConference === "AFC" || obj.lastConference === "NFC"
        ? obj.lastConference
        : null,
  };
}

export function loadSettings(): Settings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    // Private mode, a wiped profile, a half-written value — any of these mean
    // "no preferences", which is a perfectly good state to render.
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked. The session still works; it just won't persist.
  }
}

/**
 * Applied to the document root, and duplicated by the boot script in index.html
 * so the first paint is already right. Keep the two in step — a mismatch shows
 * up as a flash of the wrong theme, which is exactly what the script is for.
 * Takes what the page shows (lib/defaults.ts), not the picks.
 */
export function applySettings(shown: Shown): void {
  const root = document.documentElement;
  root.dataset.theme = shown.theme;
  root.dataset.motion = shown.motion;
  root.lang = shown.lang;

  const dark = shown.theme !== "light";
  root.style.colorScheme = dark ? "dark" : "light";
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? "#05070c" : "#eef2f9");
}
