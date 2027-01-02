import assert from "node:assert/strict";
import { ROWS } from "../../scripts/data/roa-quiz-2027-01-02";

// Roaa's quiz of 2.1.2027: no empty field, no letter of one script inside the other, every ב with a dagesh, no repeated sentence.
const HEB = /[\u0590-\u05FF]/, ARA = /[\u0600-\u06FF]/;
for (const [nikud, arabic, hebrew, , note, plural] of ROWS) {
  assert.ok(nikud && arabic && hebrew && note, `empty field: ${nikud} ${hebrew}`);
  assert.doesNotMatch(arabic, HEB, arabic);
  assert.doesNotMatch(hebrew, ARA, hebrew);
  for (const t of [nikud, plural ?? ""]) {
    assert.doesNotMatch(t, ARA, t);
    assert.doesNotMatch(t, /[׳’\u05C1\u05C2]/, t);
    assert.doesNotMatch(t, /ב(?![\u05B0-\u05BB]*\u05BC)/, t);
  }
}
assert.equal(new Set(ROWS.map((r) => r[1])).size, ROWS.length);
console.log("roa-quiz: ok");
