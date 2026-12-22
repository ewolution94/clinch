/** Which tabs the bar offers, and where the app opens when one is put away. */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PATHS } from "../client/src/lib/routes.js";
import { OPTIONAL_TABS, landingTab, orderTabs, parseHiddenTabs, visibleTabs } from "../client/src/lib/tabs.js";

describe("the tabs in the bar", () => {
  it("offers every view the app has, and Settings last", () => {
    // A route missing here would exist with no way to reach it.
    const all = visibleTabs(OPTIONAL_TABS, [], "standings");
    assert.deepEqual([...all].sort(), Object.keys(PATHS).sort());
    assert.equal(all.at(-1), "settings");
  });

  it("leaves out the hidden ones, but not the page on screen", () => {
    assert.deepEqual(visibleTabs(OPTIONAL_TABS, ["week", "team", "playoffs", "stats"], "standings"), ["standings", "bracket", "settings"]);
    assert.ok(visibleTabs(OPTIONAL_TABS, ["stats"], "stats").includes("stats"), "a link to a hidden view still says where you are");
  });

  it("never hides all of them", () => {
    assert.deepEqual(parseHiddenTabs([...OPTIONAL_TABS]), []);
  });
});

describe("the reader's order", () => {
  it("is the usual one until they change it", () => {
    for (const nothing of [undefined, null, "stats", []]) assert.deepEqual(orderTabs(nothing), OPTIONAL_TABS);
  });

  it("keeps theirs, each view once, and drops what isn't one", () => {
    const mine = ["stats", "bracket", "standings", "week", "team", "playoffs"];
    assert.deepEqual(orderTabs([...mine, "stats", "settings", 7]), mine);
    assert.deepEqual(visibleTabs(orderTabs(mine), ["week"], "stats"), ["stats", "bracket", "standings", "team", "playoffs", "settings"]);
  });

  it("puts a view added later behind the one it usually follows", () => {
    // Stored before Stats existed: it goes behind Playoffs, wherever that is.
    assert.deepEqual(orderTabs(["bracket", "standings", "week", "team", "playoffs"]), ["bracket", "stats", "standings", "week", "team", "playoffs"]);
    assert.equal(orderTabs(["week"])[0], "standings");
  });
});

describe("where the app opens", () => {
  it("opens on the wanted view while it has a tab", () => {
    assert.equal(landingTab("stats", OPTIONAL_TABS, ["week"]), "stats");
  });

  it("opens on the first tab left once that one is hidden, the standings included", () => {
    assert.equal(landingTab("bracket", OPTIONAL_TABS, ["bracket"]), "standings");
    assert.equal(landingTab("standings", OPTIONAL_TABS, ["standings", "week"]), "team");
    assert.equal(landingTab("standings", ["stats", ...OPTIONAL_TABS.slice(0, 5)], ["standings"]), "stats", "in the reader's order");
  });
});
