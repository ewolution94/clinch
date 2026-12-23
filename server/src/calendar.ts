import type { GameDetail, ScoreboardGame } from "./types.js";

/**
 * One game as a calendar entry, two ways: an iCalendar file (RFC 5545) and a
 * link to Google Calendar's own "add event" page with every field filled in.
 *
 * Both exist because neither reaches everyone. Safari hands a `text/calendar`
 * response straight to the Calendar app — but Chrome on iOS doesn't, it just
 * shows a download, and that is Eric's browser. The Google link works in any
 * browser signed in to Google, and lands in the calendar he actually uses.
 * Both are built here rather than in the page so they carry the German
 * broadcast, which only the server's week data has.
 *
 * Times go out in UTC, so every calendar shows them in its own zone; the
 * description spells them out in German time, because that's what the channel
 * listings are in and what the reader will be comparing against.
 */

/** Long enough for a regular-season game with the usual stoppages. */
const GAME_LENGTH_MS = (3 * 60 + 15) * 60_000;

const COPY = {
  en: {
    liveOn: (outlets: string, time: string) => `Live on ${outlets} from ${time}`,
    maybeOn: (outlet: string) => `${outlet} may pick this game — not announced yet`,
    kickoff: (time: string) => `Kickoff ${time} German time`,
    or: " or ",
  },
  de: {
    liveOn: (outlets: string, time: string) => `Live auf ${outlets} ab ${time} Uhr`,
    maybeOn: (outlet: string) => `${outlet} könnte dieses Spiel zeigen — noch nicht angekündigt`,
    kickoff: (time: string) => `Kickoff ${time} Uhr deutscher Zeit`,
    or: " oder ",
  },
};

function berlinTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 20260927T202500Z */
function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets continue on the next line after a space. */
function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (octets + size > 75) {
      out.push(current);
      current = " ";
      octets = 1;
    }
    current += char;
    octets += size;
  }
  out.push(current);
  return out.join("\r\n");
}

export interface GameEvent {
  id: string;
  title: string;
  start: number;
  end: number;
  /** Where you'll actually watch it when that's known; otherwise the stadium. */
  location: string;
  description: string;
  link: string;
  filename: string;
}

export function gameEvent({
  detail,
  game,
  lang,
  origin,
  germanTv = true,
}: {
  detail: GameDetail;
  /** The scoreboard entry, carrying the German broadcast when there is one. */
  game: ScoreboardGame | undefined;
  lang: "en" | "de";
  origin: string;
  /** False leaves RTL and RTL+ out, for a reader who has them switched off. */
  germanTv?: boolean;
}): GameEvent {
  const copy = COPY[lang];
  const [away, home] = detail.teams;
  const start = Date.parse(detail.kickoff);
  const link = `${origin}/?game=${detail.id}`;

  const broadcast = germanTv ? game?.broadcast : undefined;
  const confirmed =
    broadcast?.status === "confirmed" && broadcast.slots.length > 0 ? broadcast : null;
  const outlets = confirmed ? [...new Set(confirmed.slots.map((s) => s.outlet))] : [];
  const onFrom = confirmed ? confirmed.slots.map((s) => s.startsAt).sort()[0] : null;

  const venue = detail.venue
    ? [detail.venue.name, detail.venue.city, detail.venue.country === "USA" ? "" : detail.venue.country]
        .filter(Boolean)
        .join(", ")
    : "";

  const description = [
    confirmed && onFrom ? copy.liveOn(outlets.join(copy.or), berlinTime(onFrom)) : null,
    broadcast?.status === "candidate" ? copy.maybeOn(broadcast.pendingOutlet ?? "RTL") : null,
    copy.kickoff(berlinTime(detail.kickoff)),
    venue || null,
    link,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  return {
    id: detail.id,
    title: `🏈 ${away.location} ${away.name} @ ${home.location} ${home.name}`,
    start,
    end: start + GAME_LENGTH_MS,
    location: outlets.length ? outlets.join(" · ") : venue,
    description,
    link,
    filename: `clinch-${away.abbr}-${home.abbr}.ics`.toLowerCase(),
  };
}

export function toIcs(event: GameEvent): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Clinch//NFL//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // Stable per game, so adding it twice updates the entry instead of doubling it.
    `UID:game-${event.id}@clinch`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(event.start)}`,
    `DTEND:${stamp(event.end)}`,
    `SUMMARY:${escapeText(event.title)}`,
    `LOCATION:${escapeText(event.location)}`,
    `DESCRIPTION:${escapeText(event.description)}`,
    `URL:${event.link}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/**
 * Google Calendar's documented "add event" link. Opened in a browser signed in
 * to Google it shows the event ready to save; the entry then syncs to the
 * Google Calendar app like any other.
 */
export function toGoogleCalendarUrl(event: GameEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${stamp(event.start)}/${stamp(event.end)}`,
    details: event.description,
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * The page that hands the reader to Google Calendar.
 *
 * It exists for one iOS rule: a link the *user taps* to a domain an installed
 * app claims is handed to that app, and the Google Calendar app ignores the
 * prefilled event — it just opens, which is what Eric saw. A navigation made
 * by script is not a universal link, so going the last step from here keeps
 * the reader in the browser, where the event page actually works. Anyone
 * without the app, or on a desktop, simply passes through.
 *
 * The link is visible as well, for the case where the script doesn't run.
 */
export function googleCalendarPage(event: GameEvent, lang: "en" | "de"): string {
  const url = toGoogleCalendarUrl(event);
  const copy =
    lang === "de"
      ? { title: "Google Kalender wird geöffnet …", link: "Weiter zu Google Kalender" }
      : { title: "Opening Google Calendar…", link: "Continue to Google Calendar" };
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(copy.title)}</title>
<style>
  body { margin: 0; min-height: 100dvh; display: grid; place-items: center; gap: 1rem;
         background: #05070c; color: #b2bdd2; font: 16px/1.5 ui-sans-serif, system-ui, sans-serif;
         text-align: center; padding: 2rem; }
  a { color: #ff6a1a; }
</style>
</head>
<body>
  <p>${escapeHtml(copy.title)}</p>
  <p><a id="go" href="${escapeHtml(url)}">${escapeHtml(copy.link)}</a></p>
  <script>location.replace(document.getElementById("go").href);</script>
</body>
</html>
`;
}
