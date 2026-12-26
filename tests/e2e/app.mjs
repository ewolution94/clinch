// What Folio's browser-test runner needs to know about Clinch (folio/e2e/README.md). From development/:
//   node folio/e2e/run.mjs clinch            [--grep words] [--browser webkit]
// Local only, never in CI. ESPN is a stand-in inside the server (espn.mjs): nothing leaves this machine.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const SETTINGS = 'clinch-settings-v1';
const PICKS = 'clinch-picks-v1';
/** What Settings holds once somebody has been through it. */
const PICKED = { theme: 'light', lang: 'en', landing: 'last', hiddenTabs: ['bracket'], tabOrder: ['week', 'standings', 'team', 'playoffs', 'bracket', 'stats'], conference: 'last', motion: 'reduced', favourite: 'KC', germanTv: false, tvOnly: false, liveStandings: true, lastRoute: 'standings', lastConference: 'NFC' };
/** A real table from a real Sunday, as the app keeps it for the next cold open. */
const TABLE = {
  // The fixture was cut down to what its own test reads; the rest as the server sends it.
  season: { year: 2026, type: 2, label: 'Regular season' },
  live: false,
  stale: false,
  postseason: [],
  calendar: [{ seasonType: 2, week: 12, label: 'Week 12', startDate: '2026-11-25T08:00Z', endDate: '2026-12-02T07:59Z' }],
  archiveSeasons: [2025, 2024],
  currentSeason: 2026,
  ...JSON.parse(readFileSync(new URL('../fixtures/snapshot-2026-week12.json', import.meta.url), 'utf8')),
};

const settingsOf = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), SETTINGS);
const LIVE_GAME = '202620257';
const sheet = (page) => page.locator('ewo-sheet.game-sheet');
const open = (page) => page.locator('ewo-sheet.game-sheet[open]');
export default {
  start: {
    file: `--import=${new URL('./espn.mjs', import.meta.url).href}`,
    args: ['server/dist/index.js'],
    env: ({ data }) => ({ CLINCH_BROADCAST: 'off', ESPN_STATE: path.join(data, 'espn.json') }),
    health: '/api/snapshot',
  },
  align: ['header > div', 'main'],
  pages: [
    { name: 'standings', path: '/', ready: 'main [data-game-id]' },
    { name: 'week', path: '/week/16', ready: 'main section [data-game-id]' },
    { name: 'team', path: '/team/KC', ready: 'main [data-game-id]' },
    { name: 'playoffs', path: '/playoffs', ready: 'main h3' },
    { name: 'bracket', path: '/bracket', ready: 'main h2' },
    { name: 'stats', path: '/stats', ready: 'main h3' },
    { name: 'stats teams', path: '/stats/teams', ready: 'main h3' },
    { name: 'stats season', path: '/stats/season', ready: 'main .animate-rise' },
    { name: 'settings', path: '/settings', ready: '#settings-title' },
    { name: 'archive', path: '/bracket?season=2025', ready: 'main h2' },
  ],
  themes: ['dark', 'light'],
  /** Clinch keeps the language and theme in its own settings and doesn't follow the device's colours. */
  context: (context, { lang }) =>
    context.addInitScript(([key, lang]) => {
      try {
        if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify({ lang, theme: matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark' }));
      } catch {}
    }, [SETTINGS, lang]),
  // What the console says when the server behind an open stream stops: on purpose in the update check.
  // And what WebKit calls a request the page left behind when the next address opened.
  quiet: [/ERR_INCOMPLETE_CHUNKED_ENCODING.*api\/stream/, /localhost:\d+\/api\/\S+ due to access control checks/],
  storage: [
    { key: SETTINGS, page: 'settings', value: PICKED },
    { key: 'clinch-snapshot-v1', page: 'standings', value: TABLE },
    { key: PICKS, page: 'bracket', value: { 2026: { 'AFC-WC1': 'KC', SB: 'SEA' }, 2025: { SB: 'KC' } } },
  ],
  sheets: [{ name: 'game', page: 'standings', opener: (page) => page.locator('main [data-game-id]').first(), phone: true }],
  setup: ({ base, folder }) => ({
    base,
    /** What ESPN says from now on, for every test: only for addresses no other test asks for. */
    espn: (state) => writeFileSync(path.join(folder, 'espn.json'), JSON.stringify(state)),
  }),

  tests: {
    'the badge on a picked matchup covers no record, on either side': async (t) => {
      for (const size of [t.PHONE, t.DESK]) {
        const page = await t.page({ ...size, storage: { [PICKS]: JSON.stringify({ 2026: { 'AFC-WC1': 'KC', 'NFC-WC1': 'SEA' } }) } });
        await t.open(page, { path: '/bracket', ready: 'main h2' });
        for (const side of await page.locator('main button[aria-pressed]:visible').all()) if ((await side.getAttribute('aria-pressed')) === 'false') { await side.click(); break; }
        await page.locator('[title="Your prediction, not a result"]:visible').first().waitFor();
        const hit = await page.evaluate(() => {
          const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          const glyphs = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); const pad = b.height * 0.22; return { left: b.left, right: b.right, top: b.top + pad, bottom: b.bottom - pad }; };
          return [...document.querySelectorAll('[title="Your prediction, not a result"]')].filter((e) => e.offsetWidth).flatMap((badge) =>
            [...badge.parentElement.querySelectorAll('button[aria-pressed] > span')].filter((e) => e.textContent.trim() && over(badge.getBoundingClientRect(), glyphs(e))).map((e) => e.textContent));
        });
        assert.deepEqual(hit, []);
      }
    },
    'a game opens, shows its quarters, and Back closes it': async (t) => {
      const page = await t.page(t.PHONE);
      await t.open(page, { path: '/', ready: 'main [data-game-id]' });
      await page.locator(`[data-game-id="${LIVE_GAME}"]`).click();
      await sheet(page).getByText('BY QUARTER').waitFor();
      assert.match(page.url(), new RegExp(`game=${LIVE_GAME}`));
      await page.goBack();
      await t.until(async () => !(await open(page).count()), 'Back to close the game');
      assert.equal(new URL(page.url()).search, '');
      assert.ok(await page.locator('main [data-game-id]').first().isVisible());
    },
    'a shared link to a game opens it, and closing it stays in the app': async (t) => {
      const page = await t.page();
      await page.goto(`${t.base}/week/16?game=${LIVE_GAME}`);
      await sheet(page).getByText('BY QUARTER').waitFor();
      await page.keyboard.press('Escape');
      await t.until(async () => !(await open(page).count()), 'Escape to close the game');
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, '/week/16');
    },
    'the arrow keys turn the weeks, but not behind an open game or in a menu': async (t) => {
      const page = await t.page();
      await t.open(page, { path: '/week/16', ready: 'main section [data-game-id]' });
      await page.keyboard.press('ArrowLeft');
      await t.until(() => page.url().endsWith('/week/15'), 'the week before');
      await page.keyboard.press('ArrowRight');
      await page.locator(`[data-game-id="${LIVE_GAME}"]`).click();
      await sheet(page).getByText('BY QUARTER').waitFor();
      const at = page.url();
      await page.keyboard.press('ArrowLeft');
      await page.waitForTimeout(200);
      assert.equal(page.url(), at, 'an arrow key turned the week behind the open game');
      await page.keyboard.press('Escape');
      await t.until(async () => !(await open(page).count()), 'Escape to close the game');
      await page.locator('header select').first().focus();
      await page.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })));
      await page.waitForTimeout(200);
      assert.ok(page.url().endsWith('/week/16'), 'an arrow key in the season menu turned the week');
    },
    'a broken address still opens the app': async (t) => {
      const page = await t.page();
      for (const at of ['/week/%E0%A4%A', '/week/nonsense', '/team/%E0', '/nothing/here', '/stats/%E0', '/?season=1999', '/?game=x']) {
        await page.goto(t.base + at);
        t.quiet(/api\/(season\/1999|game\/x)/);
        await page.locator('nav button').first().waitFor({ timeout: 3000 }).catch(() => assert.fail(`${at} stays empty`));
      }
    },
    'a week that does not load says so, and Refresh asks again': async (t) => {
      const page = await t.page();
      t.quiet(/api\/week/);
      let down = true;
      await page.route('**/api/week/2/14', (r) => (down ? r.fulfill({ status: 502, body: '{}' }) : r.continue()));
      await page.goto(`${t.base}/week/14`);
      await page.getByText(/load (this|that) week/i).waitFor({ timeout: 3000 }).catch(() => assert.fail('nothing says that the week did not load'));
      down = false;
      await page.getByRole('button', { name: 'Refresh' }).click();
      await page.locator('main section [data-game-id]').first().waitFor({ timeout: 5000 }).catch(() => assert.fail('Refresh does not bring the week'));
    },
    'a past season that does not load says so, and Refresh asks again': async (t) => {
      const page = await t.page();
      t.quiet(/api\/season/);
      let down = true;
      await page.route('**/api/season/2025', (r) => (down ? r.fulfill({ status: 502, body: '{}' }) : r.continue()));
      await page.goto(`${t.base}/?season=2025`);
      await page.getByText("Couldn't load that season").waitFor({ timeout: 3000 }).catch(() => assert.fail('it does not say that the season did not load'));
      down = false;
      await page.getByRole('button', { name: 'Refresh' }).click();
      await page.locator('main [data-game-id]').first().waitFor({ timeout: 5000 }).catch(() => assert.fail('Refresh does not bring the season'));
    },
    'a team and the stats that did not load come with the next refresh': async (t) => {
      const page = await t.page();
      t.quiet(/api\/(team|stats)/);
      let down = true;
      for (const at of ['**/api/team/KC/schedule', '**/api/stats']) await page.route(at, (r) => (down ? r.fulfill({ status: 502, body: '{}' }) : r.continue()));
      for (const [at, said, there] of [['/team/KC', /couldn't load that team/i, 'main [data-game-id]'], ['/stats', /couldn't load the stats/i, 'main h3']]) {
        down = true;
        await page.goto(t.base + at);
        await page.getByText(said).waitFor();
        down = false;
        await page.getByRole('button', { name: 'Refresh' }).click();
        await page.locator(there).first().waitFor({ timeout: 5000 }).catch(() => assert.fail(`${at}: Refresh does not bring it`));
      }
    },
    'live scores come back after the server restarted': async (t) => {
      const page = await t.page();
      t.quiet(/api\/stream/);
      let asked = 0;
      // What Cloudflare says while the container restarts. A browser never asks again by itself after that.
      await page.route('**/api/stream', (r) => (++asked === 1 ? r.fulfill({ status: 502, body: 'restarting' }) : r.continue()));
      await t.open(page, { path: '/', ready: 'main [data-game-id]' });
      await t.until(() => asked > 1, 'the page to ask for live scores again', 15_000);
    },
    'an open live game goes on after a request that failed': async (t) => {
      const page = await t.page();
      t.quiet(/api\/game/);
      let asked = 0;
      await page.route(`**/api/game/${LIVE_GAME}`, (r) => (++asked === 2 ? r.fulfill({ status: 502, body: '{}' }) : r.continue()));
      await page.clock.install();
      await page.goto(`${t.base}/?game=${LIVE_GAME}`);
      await sheet(page).getByText('BY QUARTER').waitFor();
      for (const want of [2, 3]) {
        await page.waitForTimeout(150);
        await page.clock.runFor(21_000);
        await t.until(() => asked >= want, `request ${want} for the live game`, 2000);
      }
    },
    'half-time reads as half-time': async (t) => {
      const page = await t.page();
      await page.route(`**/api/game/${LIVE_GAME}`, async (r) => {
        const answer = await r.fetch();
        await r.fulfill({ response: answer, json: { ...(await answer.json()), clock: '0:00', period: 2, statusDetail: 'Halftime' } });
      });
      await page.goto(`${t.base}/?game=${LIVE_GAME}`);
      await sheet(page).getByText('BY QUARTER').waitFor();
      assert.match(await sheet(page).locator('header.relative').innerText(), /half/i);
    },
    'the page opens on the view set in Settings, and Back leaves': async (t) => {
      const page = await t.page({ storage: { [SETTINGS]: JSON.stringify({ lang: 'en', landing: 'week' }) } });
      await page.goto(`${t.base}/__e2e__`);
      await page.goto(t.base);
      await t.until(() => page.url().endsWith('/week'), 'the week view');
      await page.goBack();
      assert.ok(page.url().endsWith('/__e2e__'), `Back goes to ${page.url()} instead`);
    },
    'two tabs keep each other\'s settings': async (t) => {
      const a = await t.page();
      await t.open(a, { path: '/settings', ready: '#settings-title' });
      const b = await a.context().newPage();
      await t.open(b, { path: '/settings', ready: '#settings-title' });
      await a.getByRole('radio', { name: 'NFC' }).click();
      await b.waitForTimeout(200);
      await b.getByRole('radio', { name: 'Deutsch' }).click();
      const now = await settingsOf(b);
      assert.deepEqual([now.conference, now.lang], ['NFC', 'de']);
    },
    'settings: a hidden tab goes, the favourite is marked, and both survive a reload': async (t) => {
      const page = await t.page();
      await t.open(page, { path: '/settings', ready: '#settings-title' });
      await page.getByRole('combobox', { name: /favourite/i }).selectOption('KC');
      await page.locator('ewo-switch[aria-label="Stats"]').click();
      await t.until(async () => !(await page.locator('nav button', { hasText: 'Stats' }).count()), 'the Stats tab to go');
      await page.reload();
      await page.locator('#settings-title').waitFor();
      assert.equal(await page.locator('nav button', { hasText: 'Stats' }).count(), 0);
      await page.locator('nav button', { hasText: 'Team Schedule' }).click();
      await page.getByRole('heading', { name: 'Kansas City Chiefs' }).waitFor();
    },
    'the bracket: picks fill it to a champion and can be cleared': async (t) => {
      const page = await t.page(t.PHONE);
      await t.open(page, { path: '/bracket', ready: 'main h2' });
      // One undecided game at a time: a match card has two sides to tap, and neither is pressed yet.
      for (let i = 0; i < 20; i++) {
        const open = await page.evaluate(() => {
          const sides = [...document.querySelectorAll('main button[title^="Advance"], main button[title^="Crown"]')].filter((b) => b.checkVisibility());
          const at = sides.find((b) => [...b.parentElement.querySelectorAll(':scope > button[aria-pressed]')].length === 2 && !b.parentElement.querySelector('[aria-pressed="true"]'));
          at?.click();
          return Boolean(at);
        });
        await page.waitForTimeout(30);
        if (!open) break;
      }
      await page.getByText('YOUR PICK').first().waitFor();
      await page.getByRole('button', { name: /clear my picks/i }).click();
      await page.getByText('WAITING ON BOTH CONFERENCES').first().waitFor();
    },
    'the bracket: picks outlast the page, and two tabs add to one bracket': async (t) => {
      const a = await t.page(t.PHONE);
      await t.open(a, { path: '/bracket', ready: 'main h2' });
      const b = await a.context().newPage();
      await t.open(b, { path: '/bracket', ready: 'main h2' });
      const advance = (page, n) => page.locator('main button[title^="Advance"]:visible').nth(n).click();
      const picked = (page) => page.getByText('PICK', { exact: true }).filter({ visible: true }).count();
      await advance(a, 0);
      await t.until(async () => (await picked(b)) === 1, 'the pick to show in the other tab');
      await advance(b, 4);
      await t.until(async () => (await picked(a)) === 2, 'both picks in the first tab');
      await a.locator('nav button', { hasText: 'Standings' }).click();
      await a.locator('main [data-game-id]').first().waitFor();
      await a.locator('nav button', { hasText: 'Playoffs' }).click();
      await t.until(async () => (await picked(a)) === 2, 'the picks after coming back');
      await b.getByRole('button', { name: /clear my picks/i }).click();
      await t.until(async () => (await picked(a)) === 0, 'the picks to go in both tabs');
      await a.reload();
      await a.locator('main h2').waitFor();
      assert.equal(await picked(a), 0);
    },
    'German has no English left in it': async (t) => {
      const page = await t.page({ lang: 'de' });
      const left = [];
      const read = async (where) => {
        const words = await page.evaluate(() => {
          const said = [...document.querySelectorAll('body [title], body [aria-label]')].map((e) => `${e.title} ${e.ariaLabel ?? ''}`);
          return `${document.body.innerText}\n${said.join('\n')}\n${document.title}`;
        });
        for (const line of words.split('\n')) if (/\b(week|the|of|teams? (still|numbers)|your|winner|synced|syncing|updated|games|schedule|standings|quarter|halftime|venue|stats|back|crown|advance|scored|final)\b/i.test(line)) left.push(`${where}: ${line.trim().slice(0, 90)}`);
      };
      for (const p of ['/', '/week/16', '/week/18', '/team/KC', '/playoffs', '/bracket', '/stats', '/settings', '/bracket?season=2025']) {
        await t.open(page, { path: p, ready: 'main h1, main h2, main h3' });
        // The tab's title follows the page by a frame.
        await page.waitForFunction(() => document.documentElement.lang === 'de' && !/Week|Field/.test(document.title), null, { timeout: 3000 }).catch(() => {});
        await read(p);
      }
      await t.open(page, { path: '/', ready: 'main [data-game-id]' });
      for (const id of [LIVE_GAME, null]) {
        await (id ? page.locator(`[data-game-id="${id}"]`) : page.locator('main [data-game-id]').last()).click();
        await open(page).waitFor();
        await page.waitForTimeout(600);
        const folded = open(page).locator('button[aria-expanded="false"]');
        while (await folded.count()) await folded.first().click();
        await read(id ? 'live game' : 'game to come');
        await page.keyboard.press('Escape');
        await t.until(async () => !(await open(page).count()), 'the game to close');
      }
      assert.deepEqual([...new Set(left)], []);
    },
    'team schedule: the longest name is never cut off on a phone': async (t) => {
      const page = await t.page(t.PHONE);
      await t.open(page, { path: '/team/DAL', ready: 'main [data-game-id]' });
      for (const width of [360, 375, 390, 414]) {
        await page.setViewportSize({ width, height: 800 });
        const cut = await page.evaluate(() => [...document.querySelectorAll('main [data-game-id] .truncate')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText));
        assert.deepEqual(cut, [], `cut off at ${width}`);
      }
    },
    'a past season: there and back, on the same view': async (t) => {
      const page = await t.page();
      await t.open(page, { path: '/playoffs', ready: 'main h3' });
      await page.locator('header select').selectOption('2025');
      await page.getByText('The 2025 season, finished').waitFor();
      assert.match(page.url(), /playoffs\?season=2025/);
      await page.locator('nav button', { hasText: 'Week Schedule' }).click();
      await page.getByRole('heading', { name: 'Super Bowl' }).waitFor();
      await page.getByRole('button', { name: /back to this season/i }).click();
      await page.getByRole('heading', { name: 'Week 16' }).waitFor();
      assert.equal(new URL(page.url()).search, '');
    },
    'server: a gap in a past season closes when ESPN is back': {
      only: 'chromium',
      run: async (t) => {
        const ask = (at) => fetch(t.base + at);
        t.data.espn({ down: 'dates=2023&seasontype=3' });
        const during = await ask('/api/season/2023');
        const kept = during.headers.get('cache-control');
        t.data.espn({ down: 'dates=2022' });
        const failed = await ask('/api/season/2022/week/2/3');
        t.data.espn({});
        assert.equal(failed.status, 502);
        assert.doesNotMatch(failed.headers.get('cache-control') ?? '', /max-age=[1-9]/, 'browsers keep the error for a day');
        const after = await (await ask('/api/season/2023')).json();
        assert.equal(after.postseason.length, 13, 'the playoffs stay away until the server restarts');
        assert.doesNotMatch(kept ?? '', /max-age=86400/, 'browsers keep a season with a gap for a day');
      },
    },
    'server: a file that is gone is not answered with the page': {
      only: 'chromium',
      run: async (t) => {
        const r = await fetch(`${t.base}/assets/index-gone1234.js`);
        assert.equal(r.status, 404, `it answers ${r.status} ${r.headers.get('content-type')}`);
        assert.equal((await fetch(`${t.base}/week/3`)).status, 200);
      },
    },
  },
};
