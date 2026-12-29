import assert from "node:assert/strict";
import { PRACTICE } from "../../scripts/data/meeting-13-practice";

// The 20 practice sentences of meeting 13: the three lists (Hebrew, pointing, Arabic) stay the same length,
// and no Hebrew letter slipped into the Arabic or the other way round.
assert.equal(PRACTICE.length, 20);
for (const [nikud, arabic, hebrew] of PRACTICE) {
  assert.ok(nikud && arabic && hebrew, `empty field: ${hebrew}`);
  assert.doesNotMatch(arabic, /[\u0590-\u05FF]/, arabic);
  assert.doesNotMatch(nikud + hebrew, /[\u0600-\u06FF]/, nikud);
}
console.log("meeting-13-practice: ok");
