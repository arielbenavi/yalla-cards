"use client";

import { useEffect, useState } from "react";

export type BoardSlot = { person: string; answer: string };
export type BoardSet = { id: string; title: string; subtitle: string | null; slots: BoardSlot[] };
type Tile = { id: number; form: string };

function shuffle<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The inflection drill's board: boxes in person order, tiles to pick and place.
 * Used by /inflection-drill and by the grammar table inside the daily review, so
 * there is one drill, not two. It writes nothing itself: the parent decides what
 * to do with `onPlaced` and `onSolved` (the drill ticks the day's box, the review
 * logs to learning_events). Never FSRS.
 *
 * Tiles carry an id, not just text: syncretic tables have repeated forms, and
 * keyed by text two identical tiles collide and placing one removes both.
 */
export default function InflectionBoard({
  set,
  onPlaced,
  onSolved,
  children,
}: {
  set: BoardSet;
  /** Called after each correct placement with the count placed so far. */
  onPlaced?: (placed: number) => void;
  /** Called once, when the table is complete. */
  onSolved?: (mistakes: number) => void;
  /** Rendered under the board once solved (buttons for the next step). */
  children?: (state: { solved: boolean; mistakes: number }) => React.ReactNode;
}) {
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<Tile | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const [pool, setPool] = useState<Tile[]>([]);
  const [mistakes, setMistakes] = useState(0);

  useEffect(() => {
    setPlaced({});
    setPicked(null);
    setWrong(null);
    setMistakes(0);
    setPool(shuffle(set.slots.map((x, i) => ({ id: i, form: x.answer }))));
  }, [set]);

  function place(person: string) {
    if (!picked) return;
    const correct = set.slots.find((s) => s.person === person)?.answer;
    if (correct !== picked.form) {
      // Wrong box: flash it, keep the form in hand — no penalty beyond the count
      setWrong(person);
      setMistakes((m) => m + 1);
      setTimeout(() => setWrong(null), 600);
      return;
    }
    setPlaced((p) => ({ ...p, [person]: picked.form }));
    // Remove the tile by id: filtering by text would take every duplicate with it
    const rest = pool.filter((x) => x.id !== picked.id);
    setPool(rest);
    setPicked(null);
    onPlaced?.(set.slots.length - rest.length);
    if (rest.length === 0) onSolved?.(mistakes);
  }

  const solved = pool.length === 0 && Object.keys(placed).length > 0;

  return (
    <div className="flex flex-col gap-4" data-testid="inflection-board">
      <div className="text-center">
        <h2 className="text-xl font-bold nikud-text">{set.title}</h2>
        {/* The tense (or the paradigm's description) is not decoration — you
            cannot place a form without knowing which table you are filling. */}
        {set.subtitle && <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{set.subtitle}</p>}
      </div>

      <div className="flex flex-col gap-2">
        {set.slots.map((s) => {
          const filled = placed[s.person];
          const isWrong = wrong === s.person;
          return (
            <button
              key={s.person}
              onClick={() => place(s.person)}
              disabled={!!filled || !picked}
              className={`flex items-center justify-between rounded-xl border px-3 py-3 transition-colors ${
                isWrong
                  ? "border-red-500 bg-red-50"
                  : filled
                  ? "border-green-600 bg-green-50"
                  : picked
                  ? "border-dashed border-gray-400 hover:bg-gray-50"
                  : "border-gray-200"
              }`}
            >
              <span className="nikud-text text-lg">{filled ?? ""}</span>
              <span className="text-sm font-bold text-gray-500">{s.person}</span>
            </button>
          );
        })}
      </div>

      {!solved && (
        <>
          <p className="text-center text-xs text-gray-400">{picked ? "עכשיו בחר את הגוף" : "בחר צורה"}</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {pool.map((tile) => (
              <button
                key={tile.id}
                onClick={() => setPicked(picked?.id === tile.id ? null : tile)}
                className={`nikud-text rounded-xl border px-3 py-2 text-base transition-colors ${
                  picked?.id === tile.id ? "bg-black text-white border-black" : "hover:bg-gray-50"
                }`}
              >
                {tile.form}
              </button>
            ))}
          </div>
        </>
      )}
      {children?.({ solved, mistakes })}
    </div>
  );
}
