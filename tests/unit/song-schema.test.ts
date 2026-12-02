/**
 * The song schema check exists because two real songs landed broken in two
 * different ways. Both are pinned here as fixtures so the checker cannot quietly
 * stop catching them.
 *
 * Run: npx tsx tests/unit/song-schema.test.ts
 */
import { checkSong, isSongClean, isPending, type LyricLine } from "../../lib/song-schema";
import assert from "node:assert";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✅ ${name}`);
}

test("a well-formed line passes", () => {
  const lines: LyricLine[] = [
    {
      line: "כֻּלּוֹ בִּיִסְאַל: שׁוּ בִּדַּכּ?",
      words: [
        { ar: "كلو", he: "כולם", translit: "כֻּלּוֹ" },
        { ar: "بيسأل", he: "שואלים", translit: "בְּיִסְאַל" },
      ],
    },
  ];
  assert.deepEqual(checkSong(lines), []);
  assert.equal(isSongClean(lines), true);
});

test("Arabic in the transliteration field is caught (the Immer defect)", () => {
  const lines: LyricLine[] = [
    { line: "واخا فيها لهبال نبغيها", words: [{ ar: "واخا", he: "אפילו ש", translit: "וַאחַ'א" }] },
  ];
  const issues = checkSong(lines);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].field, "line");
  assert.match(issues[0].problem, /כתב ערבי/);
});

test("Hebrew in the Arabic field is caught (the سوولنا defect)", () => {
  const lines: LyricLine[] = [
    {
      line: "סַוּוּלְנַא כַּאסֵת צַ'אי",
      words: [{ ar: "סוולנא", he: "תכינו לנו", translit: "סַוּוּלְנַא" }],
    },
  ];
  const issues = checkSong(lines);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].field, "words.ar");
  assert.match(issues[0].problem, /עברית/);
});

test("an empty Arabic field is pending, not a defect", () => {
  // Clearing سوولنا's wrong-script ar values left 118 empty slots. That is
  // content still to be gathered, and must not be scored the same as content
  // that is present but wrong — otherwise the fix looks like a regression.
  const lines: LyricLine[] = [
    {
      line: "סַוּוּלְנַא כַּאסֵת צַ'אי",
      words: [{ ar: "", he: "תכינו לנו", translit: "סַוּוּלְנַא" }],
    },
  ];
  const issues = checkSong(lines);
  assert.equal(issues.length, 1);
  assert.ok(isPending(issues[0]), "empty ar should be flagged as pending");
  assert.equal(issues.filter((i) => !isPending(i)).length, 0);
});

test("a line with no glosses is caught", () => {
  const issues = checkSong([{ line: "כֻּלּוֹ בִּיִסְאַל", words: [] }]);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].field, "words");
});

test("vocalisations and studio chatter are not reported", () => {
  // These genuinely have nothing to gloss and must not be flagged as defects
  assert.deepEqual(checkSong([{ line: "بابابا، با، بابابا", words: [] }]), []);
  assert.deepEqual(checkSong([{ line: "(Unleaded)", words: [] }]), []);
  assert.deepEqual(checkSong([{ line: "Yeah", words: [] }]), []);
});

test("English in the translation is caught — the note says no English", () => {
  const issues = checkSong([
    { line: "כֻּלּוֹ", words: [{ ar: "كلو", he: "everyone", translit: "כֻּלּוֹ" }] },
  ]);
  assert.equal(issues.length, 1);
  assert.match(issues[0].problem, /אנגלית/);
});

test("missing translation or transliteration is caught", () => {
  const issues = checkSong([
    { line: "כֻּלּוֹ", words: [{ ar: "كلو", he: "", translit: "" }] },
  ]);
  assert.equal(issues.length, 2);
});

console.log(`\n${passed} passed`);
