import assert from "node:assert/strict";
import { readDeck, signSlot, SIGN_SECONDS, type DeckPart, type Keep } from "../../lib/deck-cache";

type R = { id: string; v: number };
const db: Record<string, DeckPart<R>> = {};
for (let b = 0; b < 64; b++) db[b] = { hash: `h${b}`, rows: [{ id: `${String(b).padStart(2, "0")}-a`, v: 1 }] };
let reads: string[] = [];
const source = {
  hashes: async () => Object.fromEntries(Object.entries(db).map(([b, p]) => [b, p.hash!])),
  part: async (b: string) => (reads.push(b), structuredClone(db[b])),
};
const kept = new Map<string, unknown>();
const keep: Keep = async (key, read) => {
  const k = key.join("|");
  if (!kept.has(k)) kept.set(k, await read());
  return kept.get(k) as never;
};

async function main() {
  // First read takes everything, in order
  const all = await readDeck(source, keep);
  assert.equal(all.length, 64);
  assert.deepEqual(all.map((r) => r.id), all.map((r) => r.id).sort());
  assert.equal(reads.length, 64);

  // Nothing changed: nothing is downloaded
  reads = [];
  assert.deepEqual(await readDeck(source, keep), all);
  assert.deepEqual(reads, []);

  // One card graded: one part, with the new value
  db[7] = { hash: "h7b", rows: [{ id: "07-a", v: 2 }] };
  assert.equal((await readDeck(source, keep)).find((r) => r.id === "07-a")!.v, 2);
  assert.deepEqual(reads, ["7"]);

  // A grade between the two reads: the new rows are shown but not kept under the old fingerprint
  const late = { hashes: async () => ({ "9": "old" }), part: async () => ({ hash: "new", rows: [{ id: "09-a", v: 3 }] }) };
  assert.equal((await readDeck<R>(late, keep))[0].v, 3);
  assert.ok(!kept.has("deck-part|9|old"));

  // A real failure is not swallowed
  await assert.rejects(readDeck<R>({ hashes: async () => ({ "1": "x" }), part: async () => { throw new Error("402"); } }, keep), /402/);

  // A link kept to the end of its slot still has a full slot to live
  assert.equal(signSlot(0), signSlot(6 * 3600 * 1000 - 1));
  assert.notEqual(signSlot(0), signSlot(6 * 3600 * 1000));
  assert.ok(SIGN_SECONDS >= 12 * 3600);
}
main().catch((e) => { console.error(e); process.exit(1); });
