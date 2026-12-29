import assert from "node:assert/strict";
import { ROWS as M14 } from "../../scripts/data/meeting-14";
import { ROWS as M11 } from "../../scripts/data/meeting-11-book";
import { M10 as S10, M11 as S11 } from "../../scripts/data/meeting-10-11-sentences";
import { PARADIGMS } from "../../scripts/data/paradigms-14";

// Meeting 14 data, the book vocabulary of meeting 11 and the book sentences of meetings 10–11: no empty field, no letter of one script inside the other, no Arabic shadda in the pointing,
// ג' written with a plain apostrophe, every ב with a dagesh, every table cell filled.
const HEB = /[\u0590-\u05FF]/, ARA = /[\u0600-\u06FF]/;
for (const [nikud, arabic, hebrew, , , plural] of [...M14, ...M11, ...S10, ...S11]) {
  assert.ok(nikud && arabic && hebrew, `empty field: ${nikud} ${hebrew}`);
  assert.doesNotMatch(arabic, HEB, arabic);
  for (const t of [nikud, plural ?? ""]) {
    assert.doesNotMatch(t, ARA, t);
    assert.doesNotMatch(t, /[׳’]/, t);
    assert.doesNotMatch(t, /ב(?![\u05B0-\u05BB]*\u05BC)/, t);
  }
  assert.doesNotMatch(hebrew, ARA, hebrew);
}
const text = JSON.stringify(PARADIGMS);
assert.doesNotMatch(text, ARA);
assert.doesNotMatch(text, /undefined|null/);
console.log("meeting-14: ok");
