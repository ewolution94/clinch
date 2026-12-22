/**
 * The Stats view: reading ESPN's parallel arrays, the facts counted from final
 * scores, how long an answer is kept, and where a mark lands on the map.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  gamesPerTeam,
  parseGames,
  parsePlayers,
  parseTeams,
  seasonFacts,
  type PlayedGame,
} from "../server/src/stats.js";
import { StatsStore } from "../server/src/statsStore.js";
import type { LeagueStats } from "../server/src/types.js";
import { formatStat, layoutMap, placeSuffix, rankOf, ranks } from "../client/src/lib/stats.js";

const passer = (name: string, team: string, rating: number, attempts: number) => ({
  athlete: { displayName: name, teamShortName: team, position: { abbreviation: "QB" } },
  categories: [{ name: "passing", values: [attempts, rating] }],
});
const PASSING = [{ name: "passing", names: ["passingAttempts", "QBRating"] }];

describe("players", () => {
  it("counts a passer only from 14 throws for every game his team has played", () => {
    // 2026-12-22: Jaxson Dart led the league with 125.9 off 34 throws in two games.
    const rows = parsePlayers(
      {
        categories: PASSING,
        athletes: [passer("Dart", "NYG", 125.858, 34), passer("Purdy", "SF", 120.438, 385), passer("Goff", "DET", 106.25, 196)],
      },
      "passerRating",
      new Map([["NYG", 14], ["SF", 14], ["DET", 14]]),
    );
    assert.deepEqual(rows.map((r) => [r.name, r.value]), [["Purdy", 120.4], ["Goff", 106.3]]);
  });

  it("leaves out anyone without the stat instead of listing a zero", () => {
    const raw = { categories: [{ name: "defensive", names: ["sacks"] }], athletes: [
      { athlete: { displayName: "Mafe", teamShortName: "CIN" }, categories: [{ name: "defensive", values: [13.5] }] },
      { athlete: { displayName: "Nobody", teamShortName: "CIN" }, categories: [{ name: "defensive", values: [0] }] },
      { athlete: { displayName: "Missing", teamShortName: "CIN" }, categories: [] },
    ] };
    assert.deepEqual(parsePlayers(raw, "sacks", new Map()).map((r) => r.name), ["Mafe"]);
  });
});

describe("teams", () => {
  it("takes what a defence allows from its opponents, fewest first", () => {
    const team = (abbreviation: string, own: number, against: number) => ({
      team: { abbreviation },
      categories: [
        { name: "passing", splitId: "0", values: [own] },
        { name: "passing", splitId: "900", values: [against] },
      ],
    });
    const teams = parseTeams({
      categories: [{ name: "passing", names: ["totalPointsPerGame"] }, { name: "passing", names: ["totalPointsPerGame"] }],
      teams: [team("DAL", 29.1, 29.8), team("MIN", 19.9, 16.3)],
    });
    assert.deepEqual(teams.points, [{ team: "DAL", value: 29.1 }, { team: "MIN", value: 19.9 }]);
    assert.deepEqual(teams.pointsAllowed, [{ team: "MIN", value: 16.3 }, { team: "DAL", value: 29.8 }]);
    // A stat ESPN stopped sending is an empty list, not a crash.
    assert.deepEqual(teams.thirdDowns, []);
  });
});

const game = (week: number, away: string, awayScore: number, home: string, homeScore: number, more: Partial<PlayedGame> = {}): PlayedGame => ({
  id: `${week}${away}${home}`, week, home, away, homeScore, awayScore,
  neutral: false, overtime: false, homeQuarters: [], awayQuarters: [], ...more,
});

describe("the season in numbers", () => {
  it("has nothing to say before the first game", () => {
    assert.equal(seasonFacts([]), null);
  });

  it("counts close games, ties, overtime and home wins", () => {
    const facts = seasonFacts([
      game(1, "CHI", 20, "GB", 28),
      game(1, "KC", 9, "SEA", 9, { overtime: true }),
      game(2, "JAX", 40, "IND", 3, { neutral: true }),
    ])!;
    assert.equal(facts.games, 3);
    assert.equal(facts.averagePoints, 36.3);
    assert.equal(facts.oneScore, 2);
    assert.equal(facts.ties, 1);
    assert.equal(facts.overtime, 1);
    // The game abroad had no home team; the tie was nobody's win.
    assert.deepEqual([facts.homeWins, facts.homeGames], [1, 2]);
    assert.equal(facts.biggestWin?.id, "2JAXIND");
  });

  it("finds the comeback at the quarter it was worst, for the team that won", () => {
    // Dallas led 28-10 at half-time in week 12 of 2026 and lost 39-38.
    const { comeback } = seasonFacts([
      game(12, "PHI", 39, "DAL", 38, { homeQuarters: [14, 14, 3, 7], awayQuarters: [0, 10, 7, 22] }),
      game(13, "NYG", 3, "GB", 30, { homeQuarters: [0, 10, 10, 10], awayQuarters: [3, 0, 0, 0] }),
    ])!;
    assert.deepEqual([comeback?.by, comeback?.after, comeback?.away], [18, 2, "PHI"]);
  });

  it("has no comeback when nobody was ever behind and won", () => {
    assert.equal(seasonFacts([game(1, "CHI", 0, "GB", 7, { homeQuarters: [7, 0, 0, 0], awayQuarters: [0, 0, 0, 0] })])!.comeback, null);
  });

  it("names everyone who shares the longest run, and a tie ends one", () => {
    const facts = seasonFacts([
      game(1, "KC", 20, "LV", 10), game(2, "KC", 20, "DEN", 10), game(3, "KC", 10, "LAC", 10), game(4, "KC", 20, "LV", 10),
      game(1, "SF", 20, "ARI", 10), game(2, "SF", 20, "SEA", 10), game(3, "SF", 0, "LAR", 10),
    ])!;
    assert.equal(facts.longestRun?.length, 2);
    assert.deepEqual([...facts.longestRun!.teams].sort(), ["KC", "SF"]);
  });

  it("reads only this season's finished regular-season games", () => {
    const event = (id: string, year: number, type: number, state: string, completed = true) => ({
      id, season: { year, type }, week: { number: 3 },
      competitions: [{
        status: { period: 5, type: { state, completed } },
        competitors: [
          { homeAway: "home" as const, team: { abbreviation: "GB" }, score: "23", linescores: [{ value: 20 }, { value: 3 }] },
          { homeAway: "away" as const, team: { abbreviation: "CHI" }, score: "20" },
        ],
      }],
    });
    const games = parseGames({ events: [
      event("1", 2026, 2, "post"), event("2", 2025, 2, "post"), event("3", 2026, 3, "post"),
      event("4", 2026, 2, "in"), event("5", 2026, 2, "post", false),
    ] }, 2026);
    assert.deepEqual(games.map((g) => g.id), ["1"]);
    assert.deepEqual([games[0].homeScore, games[0].overtime, games[0].homeQuarters], [23, true, [20, 3]]);
    assert.equal(gamesPerTeam(games).get("GB"), 1);
  });
});

describe("how long an answer is kept", () => {
  const setup = () => {
    const state = { now: 0, builds: 0, complete: true, fail: false };
    const store = new StatsStore(async (season) => {
      state.builds += 1;
      if (state.fail) throw new Error("down");
      return { stats: { season, throughWeek: state.builds } as LeagueStats, complete: state.complete };
    }, () => state.now);
    return { state, store };
  };
  const minute = 60_000;

  it("holds the current season until a game ends, then asks again", async () => {
    const { state, store } = setup();
    await store.season(2026, "15:3", false);
    state.now = 20 * minute;
    await store.season(2026, "15:3", false);
    assert.equal(state.builds, 1);
    await store.season(2026, "15:4", false);
    assert.equal(state.builds, 2);
  });

  it("builds once for readers who arrive together, and a finished season only once", async () => {
    const { state, store } = setup();
    await Promise.all([store.archived(2021), store.archived(2021)]);
    state.now = 9_999 * minute;
    await store.archived(2021);
    assert.equal(state.builds, 1);
  });

  it("asks again soon when a list was missing, and never swaps a whole answer for half of one", async () => {
    const { state, store } = setup();
    await store.season(2026, "a", false);
    state.complete = false;
    state.now = 31 * minute;
    assert.equal((await store.season(2026, "a", false)).throughWeek, 1, "the whole one stays");
    state.complete = true;
    state.now = 33 * minute;
    assert.equal((await store.season(2026, "a", false)).throughWeek, 3);
  });

  it("serves the old copy when ESPN is down, and fails only with nothing to show", async () => {
    const { state, store } = setup();
    await store.season(2026, "a", false);
    state.fail = true;
    state.now = 40 * minute;
    assert.equal((await store.season(2026, "a", false)).throughWeek, 1);
    await assert.rejects(store.archived(2021));
  });
});

describe("ranks and numbers", () => {
  it("writes a place as one, in both languages", () => {
    const places = [1, 2, 3, 4, 11, 12, 13, 20, 21, 22, 23, 31, 32];
    assert.deepEqual(
      places.map((n) => `${n}${placeSuffix(n, "en-GB")}`),
      ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "20th", "21st", "22nd", "23rd", "31st", "32nd"],
    );
    assert.equal(placeSuffix(11, "de-DE"), ".");
  });

  it("shares a place between equal numbers", () => {
    const rows = [30, 24.1, 24.1, 20].map((value, i) => ({ value, team: "ABCD"[i] }));
    assert.deepEqual(ranks(rows), [1, 2, 2, 4]);
    assert.equal(rankOf(rows, "C"), 2);
    assert.equal(rankOf(rows, "X"), null);
  });

  it("prints each stat the way it is read", () => {
    assert.equal(formatStat("passingYards", 4016, "en-GB"), "4,016");
    assert.equal(formatStat("passingYards", 4016, "de-DE"), "4.016");
    assert.equal(formatStat("points", 24, "en-GB"), "24.0");
    assert.equal(formatStat("sacks", 13.5, "en-GB"), "13.5");
    assert.equal(formatStat("sacks", 14, "en-GB"), "14");
    assert.equal(formatStat("thirdDowns", 50.9, "en-GB"), "50.9%");
    assert.equal(formatStat("turnovers", 11, "en-GB"), "+11");
    assert.equal(formatStat("turnovers", 0, "en-GB"), "0");
  });
});

describe("the map", () => {
  const box = { width: 358, height: 400, mark: 30, padX: 10, padY: 34 };
  // Tighter than any real season: 32 teams within ten points either way.
  const team = (i: number) => `T${i}`;
  const scored = Array.from({ length: 32 }, (_, i) => ({ team: team(i), value: 18 + ((i * 7) % 11) }));
  const allowed = Array.from({ length: 32 }, (_, i) => ({ team: team(i), value: 18 + ((i * 5) % 11) }));

  it("keeps every mark inside and none on top of another", () => {
    const { spots } = layoutMap(scored, allowed, box)!;
    assert.equal(spots.length, 32);
    for (const a of spots) {
      assert.ok(a.x >= 25 && a.x <= 333 && a.y >= 49 && a.y <= 351, `${a.team} at ${a.x},${a.y}`);
      for (const b of spots) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 24, `${a.team} over ${b.team}`);
    }
  });

  it("puts more points to the right and fewer allowed at the top", () => {
    const { spots, average } = layoutMap(
      [{ team: "SF", value: 30 }, { team: "MIA", value: 15 }],
      [{ team: "SF", value: 17 }, { team: "MIA", value: 30 }], box)!;
    const [sf, mia] = spots;
    assert.ok(sf.x > average.x && average.x > mia.x);
    assert.ok(sf.y < average.y && average.y < mia.y);
  });

  it("copes with everyone level and with no teams at all", () => {
    const level = [{ team: "A", value: 10 }, { team: "B", value: 10 }];
    const { spots } = layoutMap(level, level, box)!;
    assert.ok(spots.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y)));
    assert.notDeepEqual([spots[0].x, spots[0].y], [spots[1].x, spots[1].y]);
    assert.equal(layoutMap([], [], box), null);
  });
});
