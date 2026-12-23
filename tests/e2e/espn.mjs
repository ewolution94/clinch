// ESPN for the browser tests, loaded into Clinch's own server before its code (--import, see app.mjs): `fetch` answers
// ESPN's addresses from a made-up season and passes everything else on. Week 16 of 2026 is being played: one game over,
// one live, the rest to come. 2025 is over, with its playoffs. The tables are ESPN's real final ones of 2025.
//
// ESPN_STATE names a JSON file the tests write to change what it says: { "clock", "status", "score", "down": "words in an address" }.
import { readFileSync } from 'node:fs';

const tables = JSON.parse(readFileSync(new URL('../fixtures/standings-2025.json', import.meta.url), 'utf8'));
const entries = tables.children.flatMap((c) => c.children.flatMap((d) => d.standings.entries.map((e) => ({ abbr: e.team.abbreviation, conference: c.abbreviation, seed: Number(e.stats.find((s) => s.name === 'playoffSeed')?.value ?? 99), record: e.stats.find((s) => s.name === 'overall')?.displayValue ?? '0-0' }))));
const teams = entries.map((e) => e.abbr);
const recordOf = (abbr) => entries.find((e) => e.abbr === abbr)?.record;

export const SEASON = 2026;
export const WEEK = 16;
const DAY = 86_400_000;
/** The Sunday evening of the week being played: an hour ago, so that a game can be live. */
const now = Date.now() - 3_600_000;

const state = () => {
  try {
    return JSON.parse(readFileSync(process.env.ESPN_STATE, 'utf8'));
  } catch {
    return {};
  }
};

/** Everybody plays everybody once, week by week: the circle method. */
function pairs(week) {
  const [first, ...rest] = teams;
  const turn = (week - 1) % rest.length;
  const circle = [first, ...rest.slice(turn), ...rest.slice(0, turn)];
  return Array.from({ length: 16 }, (_, i) => (i + week) % 2 ? [circle[i], circle[31 - i]] : [circle[31 - i], circle[i]]);
}

/** Four quarters each from the game's own number, so a game always ends the same way. */
const quarters = (n, side) => [0, 1, 2, 3].map((q) => [0, 3, 7, 7, 10, 14, 0, 3][(n * 7 + q * 5 + side * 3) % 8]);
const sum = (list) => list.reduce((a, b) => a + b, 0);

function game({ id, n, season, type, week, home, away, at, phase }) {
  const s = state();
  const played = phase === 'pre' ? [] : [quarters(n, 0), quarters(n, 1)];
  if (played.length && sum(played[0]) === sum(played[1])) played[0][3] += 3;
  const status =
    phase === 'post'
      ? { period: 4, displayClock: '0:00', type: { state: 'post', completed: true, shortDetail: 'Final' } }
      : phase === 'in'
        ? { period: 3, displayClock: s.clock ?? '8:24', type: { state: 'in', completed: false, shortDetail: s.status ?? `${s.clock ?? '8:24'} - 3rd` } }
        : { period: 0, displayClock: '0:00', type: { state: 'pre', completed: false, shortDetail: 'Scheduled' } };
  const side = (abbr, homeAway, i) => {
    const line = phase === 'in' ? [...played[i].slice(0, 2), 0, 0] : (played[i] ?? []);
    return {
      homeAway,
      team: { abbreviation: abbr },
      record: [{ type: 'total', summary: recordOf(abbr) }],
      ...(phase !== 'pre' && { score: String(phase === 'in' && i === 0 && s.score !== undefined ? s.score : sum(line)), linescores: line.map((v) => ({ value: v, displayValue: String(v) })) }),
    };
  };
  return {
    id,
    date: new Date(at).toISOString(),
    season: { year: season, type },
    week: { number: week },
    status,
    competitions: [{ id, date: new Date(at).toISOString(), neutralSite: n % 40 === 0, status, competitors: [side(home, 'home', 0), side(away, 'away', 1)], venue: { address: n === 153 ? { city: 'Munich', country: 'Germany' } : { city: 'Kansas City', country: 'USA' } } }],
  };
}

const startOf = (season, week) => now - (SEASON - season) * 364 * DAY + (week - WEEK) * 7 * DAY;

function week(season, type, number) {
  const over = season < SEASON;
  if (type === 3) return over ? postseason(season, number) : [];
  return pairs(number)
    .slice(0, number === 10 ? 14 : 16)
    .map(([home, away], i) => {
      const n = number * 16 + i;
      const phase = over || number < WEEK ? 'post' : number > WEEK ? 'pre' : ['post', 'in'][i] ?? 'pre';
      const at = startOf(season, number) + (i === 0 ? -3 * DAY : i === 1 ? 0 : i < 9 ? 3 * 3_600_000 : i < 14 ? 6 * 3_600_000 : DAY);
      return game({ id: `${season}2${String(n).padStart(4, '0')}`, n, season, type: 2, week: number, home, away, at, phase });
    });
}

/** The better seed wins everything, so the bracket fills to the Super Bowl. */
function postseason(season, number) {
  const seed = (conference, s) => entries.find((e) => e.conference === conference && e.seed === s).abbr;
  const games = { 1: [[2, 7], [3, 6], [4, 5]], 2: [[1, 4], [2, 3]], 3: [[1, 2]] }[number];
  const list = number === 5 ? [[seed('AFC', 1), seed('NFC', 1)]] : (games ?? []).flatMap(([h, a]) => ['AFC', 'NFC'].map((c) => [seed(c, h), seed(c, a)]));
  return list.map(([home, away], i) => {
    const g = game({ id: `${season}3${number}${String(i).padStart(3, '0')}`, n: number * 10 + i, season, type: 3, week: number, home, away, at: startOf(season, 18 + number), phase: 'post' });
    const [h, a] = g.competitions[0].competitors;
    if (Number(h.score) < Number(a.score)) [h.score, a.score, h.linescores, a.linescores] = [a.score, h.score, a.linescores, h.linescores];
    return g;
  });
}

const calendar = (season) => [
  { value: '2', label: 'Regular Season', entries: Array.from({ length: 18 }, (_, i) => ({ value: String(i + 1), label: `Week ${i + 1}`, startDate: new Date(startOf(season, i + 1) - 4 * DAY).toISOString(), endDate: new Date(startOf(season, i + 1) + 3 * DAY).toISOString() })) },
  { value: '3', label: 'Postseason', entries: [[1, 'Wild Card'], [2, 'Divisional Round'], [3, 'Conference Championship'], [4, 'Pro Bowl'], [5, 'Super Bowl']].map(([value, label]) => ({ value: String(value), label, startDate: new Date(startOf(season, 18 + value) - 4 * DAY).toISOString(), endDate: new Date(startOf(season, 18 + value) + 3 * DAY).toISOString() })) },
];

function scoreboard(query) {
  const season = Number(query.get('dates') ?? SEASON);
  const type = Number(query.get('seasontype') ?? 2);
  const number = Number(query.get('week') ?? WEEK);
  const events = query.has('limit') ? Array.from({ length: 16 }, (_, i) => week(season, 2, i + 1)).flat() : week(season, type, number);
  const idle = type === 2 && number === 10 ? pairs(10).slice(14).flat() : [];
  return { season: { year: season, type }, week: { number, teamsOnBye: idle.map((abbreviation) => ({ abbreviation })) }, events, leagues: [{ calendar: calendar(season) }] };
}

function summary(id) {
  const [, year, type, rest] = /^(\d{4})([23])(\d{4})$/.exec(id) ?? [];
  if (!year) return null;
  const number = type === '3' ? Number(rest[0]) : Math.floor(Number(rest) / 16);
  const event = week(Number(year), Number(type), number).find((e) => e.id === id);
  if (!event) return null;
  const [home, away] = event.competitions[0].competitors;
  const on = event.status.type.state !== 'pre';
  const both = [away, home].map((c) => c.team);
  return {
    header: { week: number, season: event.season, competitions: [{ ...event.competitions[0], status: event.status }] },
    gameInfo: { attendance: event.status.type.state === 'post' ? 71234 : undefined, venue: { fullName: 'Test Stadium', address: { city: 'Kansas City', state: 'MO', country: 'USA' } } },
    format: { regulation: { periods: 4 } },
    pickcenter: [{ details: `${home.team.abbreviation} -3.5` }],
    ...(on && {
      boxscore: { teams: both.map((team, i) => ({ team, statistics: [['totalYards', String(310 + i * 41)], ['turnovers', String(i)], ['thirdDownEff', '5-13'], ['possessionTime', i ? '31:10' : '28:50']].map(([name, displayValue]) => ({ name, displayValue })) })) },
      leaders: both.map((team) => ({ team, leaders: [['passingYards', '25/35, 254 YDS, 1 TD'], ['rushingYards', '18 CAR, 82 YDS'], ['receivingYards', '7 REC, 91 YDS']].map(([name, displayValue]) => ({ name, leaders: [{ displayValue, athlete: { shortName: `T. ${team.abbreviation} ${name.slice(0, 4)}` } }] })) })),
      scoringPlays: both.flatMap((team, i) => [1, 2].map((q) => ({ id: `${id}${i}${q}`, period: { number: q }, clock: { displayValue: `${4 + i}:1${q}` }, team, type: { text: q === 1 ? 'Passing Touchdown' : 'Field Goal Good' }, text: 'A Tester 12 Yd pass from B Tester (C Tester Kick)', awayScore: 7 * q, homeScore: 3 * q }))),
    }),
  };
}

const standings = (season) => ({ ...tables, children: tables.children.map((c) => ({ ...c, children: c.children.map((d) => ({ ...d, standings: { ...d.standings, season, seasonType: 2 } })) })) });

const PLAYER = [
  { name: 'passing', names: ['passingYards', 'passingTouchdowns', 'QBRating', 'passingAttempts'] },
  { name: 'rushing', names: ['rushingYards', 'rushingTouchdowns'] },
  { name: 'receiving', names: ['receivingYards', 'receptions', 'receivingTouchdowns'] },
  { name: 'defensive', names: ['sacks', 'totalTackles'] },
  { name: 'defensiveInterceptions', names: ['interceptions'] },
  { name: 'scoring', names: ['totalTouchdowns'] },
];
const byAthlete = () => ({
  categories: PLAYER,
  athletes: Array.from({ length: 12 }, (_, i) => ({
    athlete: { displayName: ['Amon-Ra St. Tester', 'Jo Test', 'Maximilian van der Testerman'][i % 3] + ` ${i + 1}`, teamShortName: teams[i * 2], position: { abbreviation: ['QB', 'RB', 'WR'][i % 3] } },
    categories: PLAYER.map((c) => ({ name: c.name, values: c.names.map((stat) => (stat === 'passingAttempts' ? 600 : 1200 - i * 37)) })),
  })),
});
const TEAM = [
  { name: 'passing', names: ['totalPointsPerGame', 'netYardsPerGame', 'netPassingYardsPerGame', 'sacks'] },
  { name: 'rushing', names: ['rushingYardsPerGame'] },
  { name: 'miscellaneous', names: ['thirdDownConvPct', 'turnOverDifferential', 'totalPenaltyYards'] },
];
const byTeam = () => ({
  categories: TEAM,
  teams: teams.map((abbreviation, i) => ({ team: { abbreviation }, categories: ['0', '900'].flatMap((splitId) => TEAM.map((c) => ({ name: c.name, splitId, values: c.names.map((_, s) => (c.name === 'passing' && s === 0 ? 15 + ((i * (splitId === '0' ? 7 : 11)) % 17) : 100 + ((i * 13 + s) % 32))) }))) })),
});

const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (!url.hostname.endsWith('espn.com')) return real(input, init);
  const { down } = state();
  if (down && url.href.includes(down)) return new Response('down', { status: 503 });
  const body = url.pathname.endsWith('/scoreboard')
    ? scoreboard(url.searchParams)
    : url.pathname.endsWith('/standings')
      ? standings(Number(url.searchParams.get('season') ?? SEASON))
      : url.pathname.endsWith('/summary')
        ? summary(url.searchParams.get('event'))
        : url.pathname.endsWith('/byathlete')
          ? byAthlete()
          : url.pathname.endsWith('/byteam')
            ? byTeam()
            : null;
  return body ? Response.json(body) : new Response('not found', { status: 404 });
};
