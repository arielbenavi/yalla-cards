"use client";

import { useEffect, useState } from "react";
import { strings } from "@/lib/strings";
import { byMeetingOrder } from "@/lib/current-meeting";
import InflectionBoard from "@/components/InflectionBoard";

type Slot = { person: string; answer: string };
type DrillSet = {
  group: string;
  id: string;
  source: "verb" | "paradigm";
  title: string;
  subtitle: string | null;
  slots: Slot[];
};

export default function InflectionDrillPage() {
  const [sets, setSets] = useState<DrillSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<DrillSet | null>(null);
  /** The remaining tables in the topic being run, so they play back to back. */
  const [queue, setQueue] = useState<DrillSet[]>([]);
  const [runLabel, setRunLabel] = useState<string | null>(null);
  const [runTotal, setRunTotal] = useState(0);

  const [placedCount, setPlacedCount] = useState(0);
  const [round, setRound] = useState(0); // remounts the board on "again"
  const [currentMeeting, setCurrentMeeting] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/inflection-drill")
      .then((r) => r.json())
      .then((d) => {
        setSets(d.sets ?? []);
        setCurrentMeeting(d.current_meeting ?? null);
        // /inflection-drill?meeting=7 (the practice page, the end of the review) goes straight in
        const wanted = new URLSearchParams(location.search).get("meeting");
        const run = ((d.sets ?? []) as DrillSet[]).filter((x) => x.group === `מפגש ${wanted}`);
        if (run.length) startRun(run);
      })
      .finally(() => setLoading(false));
  }, []);

  function startRun(items: DrillSet[]) {
    const shuffled = [...items].sort(() => Math.random() - 0.5);
    setRunLabel(shuffled[0]?.group ?? null);
    setRunTotal(shuffled.length);
    setQueue(shuffled.slice(1));
    open(shuffled[0]);
  }

  function nextInRun() {
    const [head, ...rest] = queue;
    if (!head) {
      setActive(null);
      setRunLabel(null);
      return;
    }
    setQueue(rest);
    open(head);
  }

  function open(s: DrillSet) {
    setActive(s);
    setPlacedCount(0);
    setRound((r) => r + 1);
  }

  if (loading) {
    return <div className="flex flex-1 items-center justify-center text-gray-500">{strings.common.loading}</div>;
  }

  if (!active) {
    // One entry per topic, not per table. The flat list was 77 buttons, which
    // made picking what to practise a task of its own (note 17f19ad7).
    const byGroup = new Map<string, DrillSet[]>();
    for (const s of sets) {
      if (!byGroup.has(s.group)) byGroup.set(s.group, []);
      byGroup.get(s.group)!.push(s);
    }
    // The current meeting first, then the other meetings from new to old, then the general topics
    const meetingOf = (group: string) => Number(group.match(/^מפגש (\d+)$/)?.[1] ?? NaN);
    const groups = [...byGroup.entries()].sort((a, b) => {
      const [ma, mb] = [meetingOf(a[0]), meetingOf(b[0])];
      if (Number.isNaN(ma) || Number.isNaN(mb)) {
        if (Number.isNaN(ma) && Number.isNaN(mb)) return b[1].length - a[1].length;
        return Number.isNaN(ma) ? 1 : -1;
      }
      return byMeetingOrder(currentMeeting)(ma, mb);
    });

    return (
      <div className="flex flex-col gap-6 p-4 max-w-2xl mx-auto">
        <div>
          <h1 className="text-2xl font-bold">התאמת הטיות</h1>
          <p className="text-sm text-gray-500 mt-1">
            בחר נושא ותקבל כמה טבלאות ברצף. {sets.length} טבלאות מאומתות.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {groups.map(([group, items]) => (
            <button
              key={group}
              onClick={() => startRun(items)}
              className="flex items-center justify-between border rounded-xl p-4 text-right hover:bg-gray-50 transition-colors"
            >
              <span className="font-bold">
                {group}
                {group === `מפגש ${currentMeeting}` && (
                  <span className="mr-2 rounded-full bg-black px-2 py-0.5 text-[11px] font-normal text-white">המפגש הנוכחי</span>
                )}
              </span>
              <span className="text-xs text-gray-400">{items.length} טבלאות</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 max-w-md mx-auto">
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            setActive(null);
            setQueue([]);
            setRunLabel(null);
          }}
          className="text-xs text-gray-500 underline underline-offset-2"
        >
          חזרה לרשימה
        </button>
        <span className="text-xs text-gray-400">
          {runLabel && runTotal > 1 && (
            <span className="ml-2">
              {runLabel} · {runTotal - queue.length}/{runTotal}
            </span>
          )}
          {placedCount} / {active.slots.length}
        </span>
      </div>

      <InflectionBoard
        key={`${active.id}:${round}`}
        set={active}
        onPlaced={(n) => {
          setPlacedCount(n);
          // A completed table ticks the day's inflection box. This writes to
          // daily_practice only — never to card_srs, review_log or self_score.
          if (n === active.slots.length)
            fetch("/api/today", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ task: "inflections" }),
            }).catch(() => {});
        }}
      >
        {({ solved, mistakes }) =>
          solved && (
            <div className="flex flex-col gap-3">
              <p className="text-center text-base font-bold">
                {mistakes === 0 ? "מושלם!" : `סיימת — ${mistakes} טעויות`}
              </p>
              <button onClick={() => open(active)} className="rounded-xl border py-3 text-sm font-bold">
                שוב
              </button>
              {/* Finishing a table advances within the topic rather than dumping
                  back to the list — the point of grouping was to practise several in
                  a row without picking each one. */}
              <button onClick={nextInRun} className="rounded-xl bg-black py-3 text-sm font-bold text-white">
                {queue.length > 0 ? `הטבלה הבאה (עוד ${queue.length})` : "סיימת את הנושא"}
              </button>
            </div>
          )
        }
      </InflectionBoard>

      <p className="text-center text-[11px] text-gray-400">תרגול בלבד — לא משנה מועדי FSRS</p>
    </div>
  );
}
