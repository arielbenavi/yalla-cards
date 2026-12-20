import assert from "node:assert/strict";
import { GRAMMAR_MIN_GAP, grammarFamily, grammarPositions, pickGrammarSet, type GrammarCache } from "../../lib/grammar-in-review";

// How many, and evenly spread
assert.deepEqual(grammarPositions(3), []);
assert.deepEqual(grammarPositions(6), [3]);
assert.deepEqual(grammarPositions(12), [4, 8]);
assert.deepEqual(grammarPositions(40), [10, 20, 30]);
assert.equal(grammarPositions(61).length, 6);
for (let n = 4; n < 300; n++) {
  const p = grammarPositions(n);
  assert.ok(p.every((x, i) => x < n && (i === 0 || x - p[i - 1] >= GRAMMAR_MIN_GAP)), `spacing at ${n}`);
}

// Which: current meeting, then the two before, then anything; no family twice a day while there is a choice
const slots = ["a", "b", "c"].map((x) => ({ person: x, answer: x }));
const set = (id: string, m: number | null) => ({ id, group: m ? `מפגש ${m}` : "פעלים — עבר", title: id, subtitle: null, slots });
const cache: GrammarCache = {
  saved_at: "",
  current_meeting: 13,
  sets: [set("paradigm:rah:x", 13), set("paradigm:rah:y", 13), set("paradigm:am:x", 13), set("paradigm:hw12:x", 12), set("paradigm:hw11:x", 11), set("paradigm:old:x", 5), set("verb:1:past", null), set("verb:1:present", null)],
  practiced: { "paradigm:rah:x": "2026-12-18", "paradigm:rah:y": "2026-12-17", "paradigm:am:x": "2026-12-16", "paradigm:hw12:x": "2026-12-15", "paradigm:hw11:x": "2026-12-14", "paradigm:old:x": "2026-12-02", "verb:1:past": "2026-12-01", "verb:1:present": "2026-12-03" },
};
const day: string[] = [];
for (let t = 0; t < 6; t++) day.push(pickGrammarSet(cache, day, {}, () => 0, t)!.id);
assert.deepEqual(day, ["paradigm:am:x", "paradigm:hw11:x", "verb:1:past", "paradigm:rah:y", "paradigm:hw12:x", "paradigm:old:x"]);
assert.equal(new Set(day.map(grammarFamily)).size, 6);
// Everything left is a repeat family: still something, never null; an empty pool gives null
assert.ok(pickGrammarSet(cache, day, {}, () => 0, 6));
assert.equal(pickGrammarSet({ ...cache, sets: [] }), null);
// What was seen on this device counts too
assert.equal(pickGrammarSet(cache, [], { "paradigm:am:x": "2026-12-19" }, () => 0, 0)!.id, "paradigm:rah:y");

console.log("ok");
