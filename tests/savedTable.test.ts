/**
 * The table a browser kept from the last visit.
 *
 * It is on screen before anything has been fetched, so a copy that doesn't fit
 * the build reading it must be dropped, never half shown: an error while the
 * first screen renders leaves the page empty, on every visit after that too.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isTable } from "../client/src/lib/savedTable.js";
import type { Snapshot } from "../client/src/lib/types.js";
import { jsonFixture } from "./helpers.js";

/** The fixture was cut down to what its own test reads; the rest as the server sends it. */
const whole = (): Snapshot => ({
  season: { year: 2026, type: 2, label: "Regular season" },
  live: false,
  stale: false,
  postseason: [],
  calendar: [{ seasonType: 2, week: 12, label: "Week 12", startDate: "", endDate: "" }],
  archiveSeasons: [2025],
  currentSeason: 2026,
  ...jsonFixture<Pick<Snapshot, "generatedAt" | "week" | "conferences" | "games">>("snapshot-2026-week12.json"),
});

describe("the saved table", () => {
  it("is taken when it is what the server sends today", () => {
    assert.equal(isTable(whole()), true);
    assert.equal(isTable(JSON.parse(JSON.stringify(whole()))), true);
  });

  it("is dropped when any one of its fields is missing", () => {
    // What a deploy that adds a field makes of every table saved before it.
    for (const key of Object.keys(whole())) {
      const older = whole() as unknown as Record<string, unknown>;
      delete older[key];
      assert.equal(isTable(older), false, `without ${key}`);
    }
  });

  it("is dropped when a team in it is damaged", () => {
    const table = whole();
    delete (table.conferences[0].seeds[3] as Partial<Snapshot["conferences"][0]["seeds"][0]>).form;
    assert.equal(isTable(table), false);
  });

  it("is dropped when it isn't a table at all", () => {
    for (const value of [null, 42, "text", [], {}, { ...whole(), conferences: [] }]) {
      assert.equal(isTable(value), false);
    }
  });
});
