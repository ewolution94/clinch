/** Which tabs the bar offers, and where the app opens when one is put away. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PATHS } from "../client/src/lib/routes.js";
import { OPTIONAL_TABS, landingTab, parseHiddenTabs, visibleTabs } from "../client/src/lib/tabs.js";

describe("the tabs in the bar", () => {
  it("offers every view the app has, and Settings last", () => {
    // A route missing here would exist with no way to reach it.
    const all = visibleTabs([], "standings");
    assert.deepEqual([...all].sort(), Object.keys(PATHS).sort());
    assert.equal(all.at(-1), "settings");
  });

  it("leaves out the hidden ones, but not the page on screen", () => {
    assert.deepEqual(visibleTabs(["week", "team", "playoffs", "stats"], "standings"), ["standings", "bracket", "settings"]);
    assert.ok(visibleTabs(["stats"], "stats").includes("stats"), "a link to a hidden view still says where you are");
  });

  it("never hides all of them", () => {
    assert.deepEqual(parseHiddenTabs([...OPTIONAL_TABS]), []);
  });
});

describe("where the app opens", () => {
  it("opens on the wanted view while it has a tab", () => {
    assert.equal(landingTab("stats", ["week"]), "stats");
  });

  it("opens on the first tab left once that one is hidden, the standings included", () => {
    assert.equal(landingTab("bracket", ["bracket"]), "standings");
    assert.equal(landingTab("standings", ["standings", "week"]), "team");
  });
});
