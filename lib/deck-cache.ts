// Reads the deck in 64 parts and downloads from the database only the parts that
// changed (migration 0042). Until 22.12.2026 each read took all 3,740 cards, and the
// review reads the deck after every grade, which used up the month's traffic.

export type DeckPart<R> = { hash: string | null; rows: R[] };
export type DeckSource<R> = {
  hashes: () => Promise<Record<string, string>>;
  part: (bucket: string) => Promise<DeckPart<R>>;
};
/** Runs `read` once per key and keeps the answer. An answer that throws is not kept. */
export type Keep = <T>(key: string[], read: () => Promise<T>) => Promise<T>;

const AT_ONCE = 8;

export async function readDeck<R extends { id: string }>(source: DeckSource<R>, keep: Keep): Promise<R[]> {
  const parts = Object.entries(await source.hashes());
  const out: R[] = [];
  for (let i = 0; i < parts.length; i += AT_ONCE) {
    const rows = await Promise.all(
      parts.slice(i, i + AT_ONCE).map(async ([bucket, hash]) => {
        // A grade can land between the two reads. Those rows are right to show, but
        // must not be kept under the older fingerprint.
        let moved: R[] | null = null;
        try {
          return await keep(["deck-part", bucket, hash], async () => {
            const part = await source.part(bucket);
            if (part.hash !== hash) {
              moved = part.rows;
              throw new Error("deck part changed while it was read");
            }
            return part.rows;
          });
        } catch (e) {
          if (moved) return moved as R[];
          throw e;
        }
      })
    );
    for (const r of rows) out.push(...r);
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const SLOT_MS = 6 * 3600 * 1000;
/** Signed links are kept for one 6-hour slot and work for 12, so a kept link never expires in use. */
export const SIGN_SECONDS = (2 * SLOT_MS) / 1000;
export const signSlot = (now = Date.now()) => String(Math.floor(now / SLOT_MS));
