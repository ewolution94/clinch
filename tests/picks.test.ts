import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PICKS_KEY, addPick, clearPicks, loadPicks } from "../client/src/lib/picks.js";
import { stringsFor } from "../client/src/lib/strings.js";
import { gameStatus, statName, weekName } from "../client/src/lib/words.js";

function memory(start?: string) {
  const held = new Map<string, string>(start === undefined ? [] : [[PICKS_KEY, start]]);
  return {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  };
}

describe("bracket picks on this device", () => {
  it("two tabs add to one bracket instead of writing over each other", () => {
    const store = memory();
    addPick(store, 2026, {}, "AFC-WC1", "KC");
    // The second tab opened before that pick and still shows none.
    const second = addPick(store, 2026, {}, "NFC-WC2", "SEA");
    assert.deepEqual(second, { "AFC-WC1": "KC", "NFC-WC2": "SEA" });
    assert.deepEqual(loadPicks(store, 2026), second);
  });

  it("keeps each season's own, and clears only that one", () => {
    const store = memory();
    addPick(store, 2026, {}, "SB", "KC");
    addPick(store, 2025, {}, "SB", "PHI");
    clearPicks(store, 2026);
    assert.deepEqual(loadPicks(store, 2026), {});
    assert.deepEqual(loadPicks(store, 2025), { SB: "PHI" });
  });

  it("takes damaged storage as no picks", () => {
    for (const raw of ["", "{", "null", "[]", "7", '{"2026":null}', '{"2026":{"SB":4}}', '{"x":{"SB":"KC"}}']) {
      assert.deepEqual(loadPicks(memory(raw), 2026), {}, raw);
    }
  });

  it("works for as long as the page lives where storage is refused", () => {
    const first = addPick(null, 2026, {}, "SB", "KC");
    assert.deepEqual(addPick(null, 2026, first, "AFC-CF", "KC"), { SB: "KC", "AFC-CF": "KC" });
  });
});

describe("ESPN's words in the reader's language", () => {
  const en = stringsFor("en");
  const de = stringsFor("de");

  it("leaves English as it comes", () => {
    for (const said of ["Final", "Final/OT", "Halftime", "8:24 - 3rd", "End of 1st", "2:10 - OT", "Postponed", "Something new"]) {
      assert.equal(gameStatus(said, en), said);
    }
    assert.equal(weekName("Week 16", en), "Week 16");
    assert.equal(statName("3rd down", en), "3rd down");
  });

  it("says it in German, and passes on what it doesn't know", () => {
    const said: [string, string][] = [
      ["Final", "Endstand"],
      ["Final/OT", "Endstand/OT"],
      ["Halftime", "Halbzeit"],
      ["8:24 - 3rd", "8:24 - Q3"],
      ["2:10 - OT", "2:10 - OT"],
      ["End of 1st", "Ende Q1"],
      ["Postponed", "Verschoben"],
      ["Something new", "Something new"],
    ];
    for (const [from, to] of said) assert.equal(gameStatus(from, de), to);
    assert.equal(weekName("Week 16", de), "Woche 16");
    assert.equal(weekName("Wild Card", de), "Wild Card");
    assert.equal(statName("Possession", de), "Ballbesitz");
    assert.equal(statName("Sacks", de), "Sacks");
  });
});
