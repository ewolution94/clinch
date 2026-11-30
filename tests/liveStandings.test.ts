/**
 * The table as it would stand if the games being played ended now.
 *
 * The projection runs on the client, because shipping a second copy of the
 * conferences would nearly double every push during exactly the hours it
 * matters. That means the clinch arithmetic exists twice — once in
 * `server/src/derive.ts` and once in `client/src/lib/liveStandings.ts` — and
 * the last suite in this file is what stops the two drifting apart: it runs the
 * projection over games in progress, then has the *server* build the same
 * season from those games as finished results, and asserts the two tables are
 * identical. If someone changes one implementation and not the other, that test
 * goes red.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyLiveResults, hasLiveGames } from "../client/src/lib/liveStandings.js";
import { buildConferences } from "../server/src/derive.js";
import { TEAMS } from "../server/src/teams.js";
import type { ConferenceView, ScoreboardGame, TeamEntry } from "../client/src/lib/types.js";
import { game, jsonFixture, standings, type TeamSpec } from "./helpers.js";

/** Nine AFC teams, mid-season: nine played, eight to go. */
const MID: TeamSpec[] = [
  { abbr: "DEN", wins: 7, losses: 2, seed: 1 },
  { abbr: "NE", wins: 6, losses: 3, seed: 2 },
  { abbr: "JAX", wins: 6, losses: 3, seed: 3 },
  { abbr: "PIT", wins: 5, losses: 4, seed: 4 },
  { abbr: "HOU", wins: 5, losses: 4, seed: 5 },
  { abbr: "LAC", wins: 5, losses: 4, seed: 6 },
  { abbr: "BAL", wins: 4, losses: 5, seed: 7 },
  { abbr: "BUF", wins: 4, losses: 5, seed: 8 },
  { abbr: "MIA", wins: 3, losses: 6, seed: 9 },
];

const afc = (specs: TeamSpec[] = MID): ConferenceView[] =>
  buildConferences(standings(specs), []) as unknown as ConferenceView[];

const find = (conf: ConferenceView, abbr: string): TeamEntry => {
  const team = conf.seeds.find((t) => t.abbr === abbr);
  assert.ok(team, `${abbr} is in the table`);
  return team;
};

/** A game in progress, with somebody ahead. */
const playing = (home: string, away: string, homeScore: number, awayScore: number) =>
  game({ home, away, state: "in", homeScore, awayScore });

describe("noticing that something is on", () => {
  it("sees a game in progress", () => {
    assert.equal(hasLiveGames([playing("BAL", "BUF", 17, 10)]), true);
  });

  it("does not count a game that hasn't kicked off, or one that is over", () => {
    assert.equal(hasLiveGames([game({ home: "BAL", away: "BUF" })]), false);
    assert.equal(
      hasLiveGames([game({ home: "BAL", away: "BUF", state: "post", homeScore: 17, awayScore: 10 })]),
      false,
    );
  });

  it("does not count a game in progress with no score on the board yet", () => {
    assert.equal(hasLiveGames([game({ home: "BAL", away: "BUF", state: "in" })]), false);
  });
});

describe("with nothing being played", () => {
  it("hands back the very same table", () => {
    const before = afc();
    // Identity, not a copy: the views below re-render if this object changes.
    assert.equal(applyLiveResults(before, []), before);
    assert.equal(applyLiveResults(before, [game({ home: "BAL", away: "BUF" })]), before);
  });

  it("does not fold in a game that has already finished", () => {
    // A final result is in the records ESPN sent. Counting it here too would
    // award the win twice.
    const before = afc();
    const finished = game({ home: "BAL", away: "BUF", state: "post", homeScore: 17, awayScore: 10 });

    assert.equal(applyLiveResults(before, [finished]), before);
  });
});

describe("folding a game in progress into a team's record", () => {
  it("counts the team in front as a win and the other as a loss", () => {
    const [conf] = applyLiveResults(afc(), [playing("BAL", "BUF", 17, 10)]);

    assert.equal(find(conf, "BAL").record, "5-5");
    assert.equal(find(conf, "BUF").record, "4-6");
  });

  it("counts a game level as a tie for both", () => {
    const [conf] = applyLiveResults(afc(), [playing("BAL", "BUF", 13, 13)]);

    assert.equal(find(conf, "BAL").record, "4-5-1");
    assert.equal(find(conf, "BUF").record, "4-5-1");
  });

  it("spends one of the games the team had left", () => {
    const before = afc();
    const [conf] = applyLiveResults(before, [playing("BAL", "BUF", 17, 10)]);

    assert.equal(find(before[0], "BAL").gamesRemaining, 8);
    assert.equal(find(conf, "BAL").gamesPlayed, 10);
    assert.equal(find(conf, "BAL").gamesRemaining, 7);
  });

  it("moves the points with the score", () => {
    const [conf] = applyLiveResults(afc(), [playing("BAL", "BUF", 17, 10)]);

    assert.equal(find(conf, "BAL").pointsFor, 17);
    assert.equal(find(conf, "BAL").pointsAgainst, 10);
    assert.equal(find(conf, "BAL").pointDiff, 7);
    assert.equal(find(conf, "BUF").pointDiff, -7);
  });

  it("carries the streak on, or breaks it", () => {
    const specs = MID.map((t) =>
      t.abbr === "BAL" ? { ...t, streak: "W2" } : t.abbr === "BUF" ? { ...t, streak: "W4" } : t,
    );
    const [conf] = applyLiveResults(afc(specs), [playing("BAL", "BUF", 17, 10)]);

    assert.equal(find(conf, "BAL").streak, "W3", "a third win in a row");
    assert.equal(find(conf, "BUF").streak, "L1", "and a run of four ends");
  });

  it("puts the game on the end of the last five — dots and list alike", () => {
    const [conf] = applyLiveResults(afc(), [playing("BAL", "BUF", 17, 10)]);
    const team = find(conf, "BAL");

    assert.equal(team.form.at(-1), "W");
    assert.ok(team.form.length <= 5);
    // Otherwise the row reads "5-5" above five results that don't include it.
    assert.equal(team.recent.at(-1)?.opponent, "BUF");
    assert.equal(team.recent.at(-1)?.result, "W");
    assert.equal(team.recent.at(-1)?.state, "in", "still being played");
    assert.equal(team.recent.at(-1)?.teamScore, 17);
    assert.ok(team.recent.length <= 5);
  });

  it("leaves every team that isn't playing alone", () => {
    const before = afc();
    const [conf] = applyLiveResults(before, [playing("BAL", "BUF", 17, 10)]);

    for (const abbr of ["DEN", "NE", "JAX", "MIA"]) {
      assert.equal(find(conf, abbr).record, find(before[0], abbr).record, abbr);
      assert.equal(find(conf, abbr).gamesPlayed, find(before[0], abbr).gamesPlayed, abbr);
    }
  });
});

describe("re-ranking on the projected records", () => {
  it("moves a team up when its record genuinely passes another's", () => {
    // Baltimore is the 7 seed at 4-5 and Houston the 5 at 5-4. Baltimore
    // winning and Houston losing puts both at 5-5 — and Baltimore, level,
    // stays *below*, because it was below. It takes a real pass to move.
    const [conf] = applyLiveResults(afc(), [
      playing("BAL", "BUF", 17, 10),
      playing("HOU", "MIA", 10, 21),
    ]);

    assert.equal(find(conf, "HOU").record, "5-5");
    assert.equal(find(conf, "BAL").record, "5-5");
    assert.ok(
      find(conf, "HOU").seed < find(conf, "BAL").seed,
      "level teams keep the order the tiebreakers already gave them",
    );
  });

  it("does move a team past one it has genuinely overtaken", () => {
    // Miami at 3-6 winning while Buffalo at 4-5 loses: 4-6 against 4-6 — level
    // again, so Buffalo stays ahead. Give Miami two more and it really passes.
    const climbing = MID.map((t) => (t.abbr === "MIA" ? { ...t, wins: 4, losses: 5 } : t));
    const [conf] = applyLiveResults(afc(climbing), [
      playing("MIA", "NE", 24, 21),
      playing("BUF", "JAX", 3, 30),
    ]);

    assert.equal(find(conf, "MIA").record, "5-5");
    assert.equal(find(conf, "BUF").record, "4-6");
    assert.ok(find(conf, "MIA").seed < find(conf, "BUF").seed, "Miami has actually passed Buffalo");
  });

  it("renumbers the seeds so they stay contiguous", () => {
    const [conf] = applyLiveResults(afc(), [playing("MIA", "DEN", 30, 3)]);

    assert.deepEqual(
      conf.seeds.map((t) => t.seed),
      conf.seeds.map((_, i) => i + 1),
    );
  });

  it("re-sorts each division and renumbers it", () => {
    // Miami has to genuinely overtake Buffalo, or the order never changes and
    // stale ranks would still read 1, 2, 3.
    const east = MID.map((t) =>
      t.abbr === "MIA" ? { ...t, wins: 4, losses: 5 } : t,
    );
    const [conf] = applyLiveResults(afc(east), [
      playing("MIA", "DEN", 28, 7),
      playing("BUF", "JAX", 3, 30),
    ]);
    const division = conf.divisions.find((d) => d.name === "East");

    assert.ok(division);
    assert.deepEqual(
      division.teams.map((t) => t.abbr),
      ["NE", "MIA", "BUF", "NYJ"].filter((a) => division.teams.some((t) => t.abbr === a)),
      "Miami has moved above Buffalo",
    );
    assert.deepEqual(
      division.teams.map((t) => t.divisionRank),
      division.teams.map((_, i) => i + 1),
    );
    for (let i = 1; i < division.teams.length; i += 1) {
      assert.ok(division.teams[i - 1].seed < division.teams[i].seed, "division reads in seed order");
    }
  });

  it("ranks on win percentage, not on games won", () => {
    // A team on its bye can sit above one with the same number of wins and a
    // game more played. Counting wins alone would swap them.
    const byeWeek: TeamSpec[] = [
      { abbr: "DEN", wins: 7, losses: 2, seed: 1 },
      { abbr: "NE", wins: 6, losses: 3, seed: 2 },
      { abbr: "JAX", wins: 5, losses: 3, seed: 3 },
      { abbr: "PIT", wins: 5, losses: 4, seed: 4 },
      { abbr: "HOU", wins: 4, losses: 5, seed: 5 },
      { abbr: "BAL", wins: 3, losses: 6, seed: 6 },
      { abbr: "LAC", wins: 3, losses: 6, seed: 7 },
      { abbr: "BUF", wins: 2, losses: 7, seed: 8 },
    ];
    // Pittsburgh wins and goes 6-4 (.600); Jacksonville is idle at 5-3 (.625).
    const [conf] = applyLiveResults(afc(byeWeek), [playing("PIT", "BUF", 24, 10)]);

    assert.equal(find(conf, "PIT").record, "6-4");
    assert.equal(find(conf, "JAX").record, "5-3");
    assert.ok(
      find(conf, "JAX").seed < find(conf, "PIT").seed,
      "the better percentage stays ahead, though it has fewer wins",
    );
  });

  it("keeps the whole order, not just the pair being looked at", () => {
    // Pins every position, so any reshuffle of teams that came out level is a
    // failure rather than something the next assertion happens to miss.
    const [conf] = applyLiveResults(afc(), [
      playing("BAL", "BUF", 17, 10),
      playing("HOU", "MIA", 10, 21),
    ]);

    // Los Angeles is not playing and holds .556; Houston loses and drops to
    // .500, so the 6 seed passes the 5 without kicking a ball.
    assert.deepEqual(
      conf.seeds.map((t) => t.abbr),
      ["DEN", "NE", "JAX", "PIT", "LAC", "HOU", "BAL", "BUF", "MIA"],
    );
  });

  it("hands the bye to whoever the projection puts top", () => {
    const [conf] = applyLiveResults(afc(), [playing("DEN", "NE", 0, 35)]);
    assert.equal(conf.byeTeam, conf.seeds[0].abbr);
  });
});

describe("seeding the way the NFL does: the four division leaders, then the rest", () => {
  /**
   * The South is weak: Jacksonville leads it at 5-6 and holds the 4 seed above
   * three wild cards with better records. The NFC's shape on 2026-11-29, when
   * Carolina led the NFC South at 5-5 behind two 8-3 wild cards and the
   * projection ranked them out of the field.
   */
  const WEAK_SOUTH: TeamSpec[] = [
    { abbr: "DEN", wins: 9, losses: 2, seed: 1 },
    { abbr: "NE", wins: 8, losses: 3, seed: 2 },
    { abbr: "PIT", wins: 7, losses: 4, seed: 3 },
    { abbr: "JAX", wins: 5, losses: 6, seed: 4 },
    { abbr: "LAC", wins: 8, losses: 3, seed: 5 },
    { abbr: "BAL", wins: 7, losses: 4, seed: 6 },
    { abbr: "BUF", wins: 7, losses: 4, seed: 7 },
    { abbr: "KC", wins: 6, losses: 5, seed: 8 },
    { abbr: "HOU", wins: 4, losses: 6, seed: 9 },
    { abbr: "MIA", wins: 3, losses: 8, seed: 10 },
  ];
  const order = (conf: ConferenceView) => conf.seeds.map((t) => t.abbr);
  const matchups = (conf: ConferenceView) =>
    conf.wildCardGames.map((m) => `${m.higherSeed} ${m.higher} - ${m.lowerSeed} ${m.lower}`);

  it("keeps a division leader in the top four behind wild cards with better records", () => {
    const [conf] = applyLiveResults(afc(WEAK_SOUTH), [playing("KC", "MIA", 24, 3)]);

    assert.deepEqual(order(conf), ["DEN", "NE", "PIT", "JAX", "LAC", "BAL", "BUF", "KC", "HOU", "MIA"]);
    assert.deepEqual(matchups(conf), ["2 NE - 7 BUF", "3 PIT - 6 BAL", "4 JAX - 5 LAC"]);
  });

  it("keeps a leader whose own game is going wrong, while nobody in its division passes it", () => {
    // 5-7 is below every wild card, and still the best record in the South.
    const [conf] = applyLiveResults(afc(WEAK_SOUTH), [playing("JAX", "KC", 3, 24)]);

    assert.equal(find(conf, "JAX").record, "5-7");
    assert.equal(find(conf, "JAX").seed, 4);
    assert.equal(find(conf, "JAX").divisionRank, 1);
  });

  it("moves a team that takes its division over into the top four, and drops the one it passed", () => {
    // Houston wins at Jacksonville: 5-6 against 5-7, so Houston leads the South
    // now, and Jacksonville is one more team chasing a wild card.
    const [conf] = applyLiveResults(afc(WEAK_SOUTH), [playing("JAX", "HOU", 17, 20)]);

    assert.deepEqual(order(conf), ["DEN", "NE", "PIT", "HOU", "LAC", "BAL", "BUF", "KC", "JAX", "MIA"]);
    assert.equal(find(conf, "HOU").divisionRank, 1);
    assert.equal(find(conf, "JAX").divisionRank, 2);
    assert.deepEqual(matchups(conf), ["2 NE - 7 BUF", "3 PIT - 6 BAL", "4 HOU - 5 LAC"]);
  });

  it("leaves the division with its leader when a rival only draws level", () => {
    // Houston wins and draws level at 5-6; the tiebreakers had Jacksonville
    // ahead, and nothing on the board says otherwise yet.
    const [conf] = applyLiveResults(afc(WEAK_SOUTH), [playing("HOU", "MIA", 20, 10)]);

    assert.equal(find(conf, "HOU").record, find(conf, "JAX").record);
    assert.equal(find(conf, "JAX").seed, 4);
    assert.equal(find(conf, "JAX").divisionRank, 1);
    assert.equal(find(conf, "HOU").divisionRank, 2);
  });

  it("reads the record, not ESPN's rounded percentage, when two teams draw level", () => {
    // ESPN's percentages are 32-bit floats: 8-3 arrives a hair above 8/11 and
    // 7-4 a hair below 7/11. Against a percentage worked out exactly, the
    // first would pass a level team that was ahead of it, and the second be
    // passed by one that was behind.
    const specs: TeamSpec[] = [
      { abbr: "DEN", wins: 10, losses: 1, seed: 1 },
      { abbr: "NE", wins: 9, losses: 2, seed: 2 },
      { abbr: "PIT", wins: 9, losses: 2, seed: 3 },
      { abbr: "JAX", wins: 8, losses: 3, seed: 4 },
      { abbr: "LAC", wins: 8, losses: 2, seed: 5 },
      { abbr: "BAL", wins: 8, losses: 3, seed: 6 },
      { abbr: "BUF", wins: 7, losses: 4, seed: 7 },
      { abbr: "KC", wins: 6, losses: 4, seed: 8 },
      { abbr: "MIA", wins: 3, losses: 8, seed: 9 },
    ];
    const [conf] = applyLiveResults(afc(specs), [
      playing("LAC", "NYJ", 10, 20), // 8-3, level with Baltimore, who is idle
      playing("KC", "MIA", 24, 10), // 7-4, level with Buffalo, who is idle
    ]);

    assert.deepEqual(order(conf), ["DEN", "NE", "PIT", "JAX", "LAC", "BAL", "BUF", "KC", "MIA"]);
  });
});

describe("agreeing with the server, exactly", () => {
  /** The fields both implementations are supposed to produce identically. */
  const table = (conf: ConferenceView) =>
    conf.seeds.map((t) => ({
      abbr: t.abbr,
      record: t.record,
      seed: t.seed,
      divisionRank: t.divisionRank,
      status: t.status,
      gamesBack: t.gamesBack,
      gamesAhead: t.gamesAhead,
      gamesPlayed: t.gamesPlayed,
      gamesRemaining: t.gamesRemaining,
      winPct: Number(t.winPct.toFixed(6)),
    }));

  /**
   * Runs one set of in-progress games both ways: projected by the client, and
   * built by the server from the same games as finished results. The seeds fed
   * to the server are the ones the projection arrived at, because ESPN's
   * tiebreakers are the one thing a projection cannot reproduce — everything
   * else is arithmetic, and has to match to the digit.
   */
  function bothWays(specs: TeamSpec[], results: [string, string, number, number][]) {
    const projected = applyLiveResults(
      afc(specs),
      results.map(([h, a, hs, as]) => playing(h, a, hs, as)),
    )[0];

    const outcome = new Map<string, "W" | "L" | "T">();
    for (const [home, away, hs, as] of results) {
      outcome.set(home, hs > as ? "W" : hs < as ? "L" : "T");
      outcome.set(away, hs > as ? "L" : hs < as ? "W" : "T");
    }
    const after = specs.map((t) => {
      const result = outcome.get(t.abbr);
      const seed = projected.seeds.find((s) => s.abbr === t.abbr)?.seed ?? t.seed;
      if (!result) return { ...t, seed };
      return {
        ...t,
        seed,
        wins: t.wins + (result === "W" ? 1 : 0),
        losses: t.losses + (result === "L" ? 1 : 0),
        ties: (t.ties ?? 0) + (result === "T" ? 1 : 0),
      };
    });

    return { projected, server: afc(after)[0] };
  }

  it("matches on a single game", () => {
    const { projected, server } = bothWays(MID, [["BAL", "BUF", 17, 10]]);
    assert.deepEqual(table(projected), table(server));
  });

  it("matches on a full Sunday", () => {
    const { projected, server } = bothWays(MID, [
      ["BAL", "BUF", 17, 10],
      ["HOU", "MIA", 10, 21],
      ["DEN", "NE", 3, 27],
      ["JAX", "PIT", 14, 14],
    ]);
    assert.deepEqual(table(projected), table(server));
  });

  it("matches when the projection settles a clinch", () => {
    // Late enough that a result actually changes a label rather than a number.
    const late: TeamSpec[] = [
      { abbr: "DEN", wins: 13, losses: 2, seed: 1 },
      { abbr: "NE", wins: 11, losses: 4, seed: 2 },
      { abbr: "JAX", wins: 10, losses: 5, seed: 3 },
      { abbr: "PIT", wins: 9, losses: 6, seed: 4 },
      { abbr: "HOU", wins: 9, losses: 6, seed: 5 },
      { abbr: "LAC", wins: 8, losses: 7, seed: 6 },
      { abbr: "BAL", wins: 8, losses: 7, seed: 7 },
      { abbr: "BUF", wins: 7, losses: 8, seed: 8 },
      { abbr: "MIA", wins: 5, losses: 10, seed: 9 },
      { abbr: "NYJ", wins: 4, losses: 11, seed: 10 },
    ];
    const { projected, server } = bothWays(late, [
      ["BAL", "BUF", 24, 3],
      ["MIA", "NYJ", 7, 20],
    ]);

    assert.deepEqual(table(projected), table(server));
    // And it is doing real work: somebody's label moved.
    const plain = afc(late)[0];
    assert.notDeepEqual(
      table(projected).map((r) => r.status),
      table(plain).map((r) => r.status),
    );
  });

  it("matches when a team the wild cards have out of reach can still win its division", () => {
    // Week 16 and the South is led at 7-8. Houston losing tonight leaves it
    // 6-10 with one to play, out of the wild card race for good but still able
    // to catch Indianapolis; Tennessee at 4-12 can catch nobody.
    const weakSouth: TeamSpec[] = [
      { abbr: "DEN", wins: 13, losses: 2, seed: 1 },
      { abbr: "NE", wins: 11, losses: 4, seed: 2 },
      { abbr: "PIT", wins: 10, losses: 5, seed: 3 },
      { abbr: "IND", wins: 7, losses: 8, seed: 4 },
      { abbr: "LAC", wins: 11, losses: 4, seed: 5 },
      { abbr: "BAL", wins: 10, losses: 5, seed: 6 },
      { abbr: "BUF", wins: 10, losses: 5, seed: 7 },
      { abbr: "KC", wins: 9, losses: 6, seed: 8 },
      { abbr: "HOU", wins: 6, losses: 9, seed: 9 },
      { abbr: "TEN", wins: 4, losses: 11, seed: 10 },
    ];
    const { projected, server } = bothWays(weakSouth, [
      ["HOU", "KC", 10, 30],
      ["TEN", "MIA", 3, 17],
    ]);

    assert.notEqual(projected.seeds.find((t) => t.abbr === "HOU")?.status, "eliminated");
    assert.equal(projected.seeds.find((t) => t.abbr === "TEN")?.status, "eliminated");
    assert.deepEqual(table(projected), table(server));
  });

  it("matches when a game in progress is level", () => {
    const { projected, server } = bothWays(MID, [["BAL", "BUF", 13, 13]]);
    assert.deepEqual(table(projected), table(server));
  });

  it("matches on the last Sunday, where the projection settles the season", () => {
    // Everyone has one game left, so the teams playing finish at 17 — and two
    // of them land level on the cut line. That is the case where a bare
    // ceiling-against-floor test says "on the bubble" about a season that is
    // over; `finishesAhead` uses the seed, because by then it has been decided.
    const lastWeek: TeamSpec[] = [
      { abbr: "DEN", wins: 13, losses: 3, seed: 1 },
      { abbr: "NE", wins: 12, losses: 4, seed: 2 },
      { abbr: "JAX", wins: 11, losses: 5, seed: 3 },
      { abbr: "PIT", wins: 10, losses: 6, seed: 4 },
      { abbr: "HOU", wins: 10, losses: 6, seed: 5 },
      { abbr: "LAC", wins: 9, losses: 7, seed: 6 },
      { abbr: "BAL", wins: 8, losses: 8, seed: 7 },
      { abbr: "BUF", wins: 9, losses: 7, seed: 8 },
      { abbr: "MIA", wins: 5, losses: 11, seed: 9 },
    ];
    const { projected, server } = bothWays(lastWeek, [
      ["BAL", "MIA", 27, 10],
      ["NE", "BUF", 30, 20],
    ]);

    assert.equal(projected.seeds.find((t) => t.abbr === "BAL")?.record, "9-8");
    assert.equal(projected.seeds.find((t) => t.abbr === "BUF")?.record, "9-8");
    assert.equal(projected.seeds.find((t) => t.abbr === "BAL")?.gamesRemaining, 0);
    assert.equal(
      projected.seeds.find((t) => t.abbr === "BUF")?.status,
      "eliminated",
      "level with the cut, and out of games",
    );
    assert.deepEqual(table(projected), table(server));
  });
});

describe("week 12 of 2026, the real one", () => {
  /**
   * What clinch.ewolution.cloud served on the morning of 2026-11-30, the day
   * after the projection broke the playoff picture: ESPN's records and seeds
   * after week 12, and week 12's games, with Monday night still to play. Cut
   * from `/api/snapshot`: week 12's games only, `recent` and `nextGame`
   * emptied.
   */
  const real = jsonFixture<{ conferences: ConferenceView[]; games: ScoreboardGame[] }>(
    "snapshot-2026-week12.json",
  );

  it("leaves the table alone while Monday night's game is on", () => {
    // Carolina led the NFC South at 5-5, under two 8-3 wild cards. Ranked by
    // record alone, this one game put Carolina out of the field.
    const games = real.games.map((g) =>
      g.state === "pre" ? { ...g, state: "in" as const, homeScore: 10, awayScore: 7 } : g,
    );
    const projected = applyLiveResults(real.conferences, games);

    for (const [i, conf] of projected.entries()) {
      assert.deepEqual(
        conf.seeds.map((t) => t.abbr),
        real.conferences[i].seeds.map((t) => t.abbr),
        conf.id,
      );
    }
    assert.equal(find(projected[1], "CAR").seed, 4);
  });

  it("plays the week back live and arrives at ESPN's own table", () => {
    // Every finished game comes out of the records again and goes back on the
    // board as a game in progress at its final score. The projection has to
    // land where ESPN did, seeds and labels both. Teams that end up level keep
    // the order they arrived in, which here is ESPN's own.
    const finished = real.games.filter((g) => g.state === "post");
    const before = real.conferences.map((conf) => {
      const unplay = (team: TeamEntry): TeamEntry => {
        const g = finished.find((f) => f.home === team.abbr || f.away === team.abbr);
        if (!g || g.homeScore === null || g.awayScore === null) return { ...team };
        const home = g.home === team.abbr;
        const scored = home ? g.homeScore : g.awayScore;
        const conceded = home ? g.awayScore : g.homeScore;
        const wins = team.wins - (scored > conceded ? 1 : 0);
        const losses = team.losses - (scored < conceded ? 1 : 0);
        const ties = team.ties - (scored === conceded ? 1 : 0);
        const gamesPlayed = team.gamesPlayed - 1;
        return {
          ...team,
          wins,
          losses,
          ties,
          gamesPlayed,
          gamesRemaining: team.gamesRemaining + 1,
          winPct: (wins + ties / 2) / gamesPlayed,
          record: `${wins}-${losses}${ties ? `-${ties}` : ""}`,
          pointsFor: team.pointsFor - scored,
          pointsAgainst: team.pointsAgainst - conceded,
          pointDiff: team.pointDiff - scored + conceded,
        };
      };
      return {
        ...conf,
        seeds: conf.seeds.map(unplay),
        divisions: conf.divisions.map((d) => ({ ...d, teams: d.teams.map(unplay) })),
      };
    });
    const live = real.games.map((g) => (g.state === "post" ? { ...g, state: "in" as const } : g));
    const projected = applyLiveResults(before, live);

    const table = (conf: ConferenceView) =>
      [...conf.seeds]
        .sort((a, b) => a.seed - b.seed)
        .map((t) => `${t.seed} ${t.abbr} ${t.record} ${t.divisionRank} ${t.status} ${t.gamesBack} ${t.gamesAhead}`);
    for (const [i, conf] of projected.entries()) {
      assert.deepEqual(table(conf), table(real.conferences[i]), conf.id);
    }
  });
});

describe("simulated game days", () => {
  /**
   * Two hundred game days at every point of a season, both conferences, from a
   * fixed seed: records at random, ESPN's seeds drawn the NFL's way with a coin
   * for every tiebreaker, then games in progress at random scores (some level,
   * some not scored yet, some across the conferences). Whatever the scores, the
   * projection has to keep the shape of a real table.
   */
  function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const pct = (t: { wins: number; ties: number; gamesPlayed: number }) =>
    t.gamesPlayed > 0 ? (t.wins + t.ties / 2) / t.gamesPlayed : 0;

  function gameDay(seed: number) {
    const rand = mulberry32(seed);
    const week = 1 + Math.floor(rand() * 17);
    const teams = TEAMS.map((meta) => {
      const played = week - (rand() < 0.2 ? 1 : 0);
      const strength = rand();
      let wins = 0;
      let losses = 0;
      let ties = 0;
      for (let g = 0; g < played; g += 1) {
        const r = rand();
        if (r < 0.01) ties += 1;
        else if (r < strength) wins += 1;
        else losses += 1;
      }
      return { ...meta, wins, losses, ties, gamesPlayed: played, coin: rand(), seed: 0 };
    });

    // ESPN's seeds: the four division leaders, then the rest, by record, with
    // a coin toss standing in for every tiebreaker.
    for (const conference of ["AFC", "NFC"] as const) {
      const ranked = teams
        .filter((t) => t.conference === conference)
        .sort((a, b) => a.coin - b.coin)
        .sort((a, b) => pct(b) - pct(a));
      const leaders = new Set(
        ["East", "North", "South", "West"].map((d) => ranked.find((t) => t.division === d)!.abbr),
      );
      [...ranked.filter((t) => leaders.has(t.abbr)), ...ranked.filter((t) => !leaders.has(t.abbr))].forEach(
        (team, i) => {
          team.seed = i + 1;
        },
      );
    }

    // Games in progress: teams with games left, paired at random.
    const pool = teams.filter((t) => t.gamesPlayed < 17 && rand() < 0.6).sort(() => rand() - 0.5);
    const games: ScoreboardGame[] = [];
    for (let i = 0; i + 1 < pool.length; i += 2) {
      const scored = rand() < 0.08;
      const level = rand() < 0.15;
      const homeScore = Math.floor(rand() * 35);
      games.push(
        game({
          home: pool[i].abbr,
          away: pool[i + 1].abbr,
          state: "in",
          homeScore: scored ? null : homeScore,
          awayScore: scored ? null : level ? homeScore : Math.floor(rand() * 35),
        }),
      );
    }

    const before = buildConferences(standings(teams), []) as unknown as ConferenceView[];
    return { before, games, projected: applyLiveResults(before, games) };
  }

  const STATUSES_IN = new Set(["in", "clinched", "clinched-division", "clinched-bye"]);

  function stillARealTable(conf: ConferenceView, before: ConferenceView, playing: Set<string>): void {
    const prior = new Map(before.seeds.map((t) => [t.abbr, t]));
    const seeds = [...conf.seeds].sort((a, b) => a.seed - b.seed);
    const label = (t: TeamEntry) => `${t.seed} ${t.abbr} ${t.record}`;

    // One seed each, 1 to 16, in the order they're listed.
    assert.deepEqual(conf.seeds.map((t) => t.seed), seeds.map((_, i) => i + 1));

    // Seeds 1 to 4: one leader from each division, each its division's best record.
    const top = seeds.slice(0, 4);
    assert.deepEqual(top.map((t) => t.division).sort(), ["East", "North", "South", "West"]);
    for (const division of conf.divisions) {
      const [leader, ...rest] = division.teams;
      assert.ok(top.includes(leader), `${leader.abbr} leads the ${division.name} and is in the top four`);
      assert.deepEqual(division.teams.map((t) => t.divisionRank), division.teams.map((_, i) => i + 1));
      for (const rival of rest) {
        assert.ok(pct(leader) >= pct(rival), `${label(leader)} leads ${label(rival)}`);
        if (pct(leader) === pct(rival)) {
          assert.ok(
            prior.get(leader.abbr)!.divisionRank < prior.get(rival.abbr)!.divisionRank,
            `level, ${leader.abbr} keeps the ${division.name} it had`,
          );
        }
      }
      for (let i = 1; i < division.teams.length; i += 1) {
        assert.ok(division.teams[i - 1].seed < division.teams[i].seed, "the division reads in seed order");
      }
    }

    // Within the leaders and within the rest: by record, and level teams as they were.
    for (const group of [seeds.slice(0, 4), seeds.slice(4)]) {
      for (let i = 1; i < group.length; i += 1) {
        const [a, b] = [group[i - 1], group[i]];
        assert.ok(pct(a) >= pct(b), `${label(a)} above ${label(b)}`);
        if (pct(a) === pct(b)) {
          assert.ok(prior.get(a.abbr)!.seed < prior.get(b.abbr)!.seed, `level, ${a.abbr} and ${b.abbr} keep their order`);
        }
      }
    }

    // The bye and the wild card round follow the seeds.
    assert.equal(conf.byeTeam, seeds[0].abbr);
    assert.deepEqual(
      conf.wildCardGames.map((m) => [m.higherSeed, m.higher, m.lowerSeed, m.lower]),
      [[2, 7], [3, 6], [4, 5]].map(([h, l]) => [h, seeds[h - 1].abbr, l, seeds[l - 1].abbr]),
    );

    // Seven in the field, everyone else chasing or out.
    for (const team of seeds) {
      assert.equal(STATUSES_IN.has(team.status), team.seed <= 7, `${label(team)} is ${team.status}`);
    }

    // Every team has exactly the games it had, plus one if it is playing.
    for (const team of seeds) {
      const was = prior.get(team.abbr)!;
      const extra = playing.has(team.abbr) ? 1 : 0;
      assert.equal(team.gamesPlayed, was.gamesPlayed + extra, team.abbr);
      assert.equal(team.wins + team.losses + team.ties, team.gamesPlayed, team.abbr);
      assert.equal(team.gamesPlayed + team.gamesRemaining, 17, team.abbr);
      if (!extra) assert.equal(team.record, was.record, team.abbr);
    }
  }

  it("keeps the shape of a real table on every one of them", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const { before, games, projected } = gameDay(seed);
      const playing = new Set(
        games.filter((g) => g.homeScore !== null).flatMap((g) => [g.home, g.away]),
      );
      for (const [c, conf] of projected.entries()) {
        try {
          stillARealTable(conf, before[c], playing);
        } catch (error) {
          (error as Error).message = `game day ${seed}, ${conf.id}: ${(error as Error).message}`;
          throw error;
        }
      }
    }
  });
});
