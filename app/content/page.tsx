"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import WatchList from "@/components/WatchList";
import savedPlaylists from "@/lib/playlists.json";

// ---- Types ----
type Resource = { name: string; url: string; note?: string };
type PlaylistGroup = { type: "playlist"; name: string; playlistId: string; note?: string };
type SectionItem = Resource | PlaylistGroup;
type Section = { title: string; emoji: string; items: SectionItem[] };
type Progress = { sec: number; dur: number; at?: string };
type ProgressMap = Record<string, Progress>;

// ---- Data ----
const sections: Section[] = [
  {
    title: "סרטונים בערבית",
    emoji: "🎬",
    items: [
      { type: "playlist", name: "ג'ארכ קריבכ", playlistId: "PLKt8C3lDdAokazgysoWRjS8z1AzO510RC" },
      { name: "ג'ארכ קריבכ — סרטון בודד", url: "https://youtu.be/xLQcSu10pkE" },
      { type: "playlist", name: "סלם ותעלם", playlistId: "PLV2YW4LPjpJpnRiPu772xPc7EmZuprJQY" },
      { type: "playlist", name: "תעלם ותכלם", playlistId: "PLIr-4jfMHt_piGTK87hdY0UXxqPvKE6t6" },
      { type: "playlist", name: "סליחה על השאלה", playlistId: "PLLttfoK87AdXhODrYZOCru0BWV6vnWOpW" },
      { type: "playlist", name: "סליחה על השאלה 2", playlistId: "PL1QztFTkh_cfqN2OcYFrw1J8uj1i0TIV4" },
      { type: "playlist", name: "בלא מאאח'ד'ה", playlistId: "PL1QztFTkh_ccR6oXAsrrQ4OtQkhqHP4ve" },
      { name: "בנפע סאאל?", url: "https://youtube.com/shorts/rkqaLvOmBXg" },
      { type: "playlist", name: "אחכי ללכמירא", playlistId: "PL1QztFTkh_cd9_BLhjcYpAmGM_duyE39N" },
      { name: "אמי היא סבתי", url: "https://youtu.be/6GnMFeaTmtY" },
      { type: "playlist", name: "קצתי קצה", playlistId: "PL1QztFTkh_cftuKAmI0u31SxnIXobxpaa" },
      { type: "playlist", name: "מידיה של סבתי", playlistId: "PL1QztFTkh_ceWyvkhtRXCJQ3lVMhSM61E" },
      { name: "סרטונים בערבית: אתר עם כתוביות ותרגום לעברית", url: "https://videosinarabic.com/" },
      { type: "playlist", name: "בלא מאאח'זה 3 — סליחה על השאלה 3", playlistId: "PL1QztFTkh_cf9GCSb4ulhekY_8s08QFO_" },
      { type: "playlist", name: "אמא שע'לה", playlistId: "PL1QztFTkh_ccV7ckpCuRmMUIJm7YSodO8" },
      { type: "playlist", name: "צדק אללי קאל", playlistId: "PL1QztFTkh_ceXr1nY4HgDiLZ16_xi0CCd" },
      { type: "playlist", name: "לוחת מות", playlistId: "PLAcHETKzwi48" },
      { type: "playlist", name: "סוגיות יומיומיות", playlistId: "PL1QztFTkh_cfO-SLATFkAVT6IanuiDuF8" },
      { type: "playlist", name: "בדון חסאב — בלי חשבון", playlistId: "PL1QztFTkh_cdNHRV7sPDCDbITo-7MypSI" },
      { type: "playlist", name: "חארתנא — שכונתנו", playlistId: "PL1QztFTkh_cdRsm3z4kBGXCAad-zkcxMB" },
      { type: "playlist", name: "מי וריאצ' — סיפורים מעולם הזוגיות", playlistId: "PL1QztFTkh_ccySvUzs3okv2PI7sZfcPQG" },
      { type: "playlist", name: "חִרפתי הויתי — מלאכתי זהותי", playlistId: "PL1QztFTkh_cdkz8iJjC5OPhQEtncBpWZ_" },
    ],
  },
  {
    title: "אוכל",
    emoji: "🍲",
    items: [
      { type: "playlist", name: "תפצ'לו ע(א)לעשא 1 — בואו לאכול איתי", playlistId: "PL1QztFTkh_cdceBeFh7NVbjAfBDYz8ijR" },
      { type: "playlist", name: "תפצ'לו ע(א)לעשא 2 — בואו לאכול איתי 2", playlistId: "PL1QztFTkh_ceXivgcmWQL1nPeHs3pMz3j" },
      { type: "playlist", name: "טנג'רה וע'טאהא", playlistId: "PL1QztFTkh_cdPhzCKGuYzsdTXt9q3Mhw9" },
      { type: "playlist", name: "כתאב אלטביח — ספר הבישול", playlistId: "PL1QztFTkh_cfbR8zgl-VSRCe1BdQsZTHO" },
    ],
  },
  {
    title: "סדרות",
    emoji: "📺",
    items: [
      { type: "playlist", name: "פאדיה", playlistId: "PL1QztFTkh_cdMhK1VVYCoHnVocWsEPUZI" },
      { type: "playlist", name: "סאדה", playlistId: "PL1QztFTkh_cfULOoNy5aUbls0BRdfKLPi" },
      { type: "playlist", name: "יאפא", playlistId: "PL1QztFTkh_ccWzCCCOSUR1kYSWBkoYjB3" },
      { type: "playlist", name: "מדרסה", playlistId: "PL1QztFTkh_ccqbrtcy3dlo1tFgzBg7N5L" },
    ],
  },
  {
    // Minerva (מינרוה): folk tales in spoken Arabic, with Arabic and Hebrew-letter subtitles
    // burned in. Only short (≤ ~2 min) and medium (2–5 min) ones, two short then one medium,
    // per Ariel; the long ones (5–13 min) are left out. "המזל הרע" was oral meeting 6 with Tomer.
    title: "סיפורים של מינרוה",
    emoji: "📖",
    items: [
      { name: "דברי האדמה — كلام الأرض", url: "https://youtu.be/jf782k4Eb-g", note: "0:41" },
      { name: "אסיפת הורים — إجتماع أهالي", url: "https://youtu.be/OuAwxXUZBU4", note: "1:21 · שיחה" },
      { name: "התנצלות גרועה מחטא — عذر أقبح من ذنب", url: "https://youtu.be/hFxI_jmgzVk", note: "2:18" },
      { name: "למען הדורות הבאים — عشان الأجيال الجاي", url: "https://youtu.be/I3dibv1zXac", note: "1:33" },
      { name: "המזל הרע — الحظ العاطل", url: "https://youtu.be/6QubRNusq_g", note: "1:41 · מפגש בעל פה 6 · יש כרטיסים" },
      { name: "העכבר והדלעת — الفار والقرعة", url: "https://youtu.be/HttMrNDwhjE", note: "2:20" },
      { name: "הנער היתום והזקן החכם — الصبي اليتيم والختيار الذكي", url: "https://youtu.be/ToA75d6hWbI", note: "1:46" },
      { name: "נוח מביט אל מחוץ לתיבה — نوح يتطلّع برّات السفينة", url: "https://youtu.be/zW0_KoHjUHQ", note: "1:48" },
      { name: "קנה את העולם הבא בגרושים — اشترى العالم الجاي في قروش", url: "https://youtu.be/7M-ZkiDszcQ", note: "2:31" },
      { name: "שיחה בין בני זוג — محادثة بين زوج", url: "https://youtu.be/T44fUdx1O90", note: "1:53 · שיחה" },
      { name: "בין חאנא ומאנא — بين حانا ومانا", url: "https://youtu.be/fA2Ta1saWaA", note: "1:53" },
      { name: "המשורר ואשת הח'ליף — الشاعر وزوجة الخليفة", url: "https://youtu.be/kvsYU5k1nvk", note: "2:49" },
      { name: "הקדרה הולידה קדרה — الطنجرة ولدت طنجرة", url: "https://youtu.be/V2y6LqnoXTo", note: "1:56" },
      { name: "אצבעות זינב (גרסה שנייה) — أصابع زينب", url: "https://youtu.be/cQNP77IGm1o", note: "2:02" },
      { name: "משל האבנים — مثل الحجارة", url: "https://youtu.be/4JfFhuQosMg", note: "2:50" },
      { name: "מצנפת השיח' — عمامة الشيخ", url: "https://youtu.be/YwB2fUlghxk", note: "2:03" },
      { name: "כמידת עורו של השור — قدّ قدّ جلد التور", url: "https://youtu.be/MuNGHEgm-fg", note: "2:05" },
      { name: "החתולה — البسّة", url: "https://youtu.be/iF-0_XBc-hI", note: "2:54" },
      { name: "אצבעות זינב (גרסה ראשונה) — أصابع زينب", url: "https://youtu.be/G-C00-9KKlE", note: "3:01" },
      { name: "האיכר והחמור — الفلاح والحمار", url: "https://youtu.be/AZd5OJm-QOA", note: "3:09" },
      { name: "התאים שן לטבקה — وافق شن طبقة", url: "https://youtu.be/u59nxkwLJ9k", note: "3:11" },
      { name: "מי שיודע יודע — إلّي بعرف بعرف", url: "https://youtu.be/ycEZG5Qoth8", note: "3:23" },
      { name: "האמיר מבסרה והנער הגנב — أمير البصرة والشاب الحرامي", url: "https://youtu.be/T8BC3S8ltqM", note: "3:41" },
      { name: "ג'חא והשופט — جحا والقاضي", url: "https://youtu.be/UnlJBvvWBGA", note: "4:11" },
      { name: "כבוד הגמל — احترام الجمل", url: "https://youtu.be/nra9gZ3kmoo", note: "4:13" },
    ],
  },
  {
    title: "סדרות בערבית",
    emoji: "📺",
    items: [
      // The series of the video examples in Ronen's מפגש 11 slides (Ariel, 1.12)
      { type: "playlist", name: "יאללה נח'טט'הא 2 (הכוורת) — يلّا نخططها 2", playlistId: "PL1QztFTkh_ccaqJtjeG4dqoLH3u4IRSun", note: "מכאן · שעשועון טריוויה · מהמצגת של מפגש 11" },
      { type: "playlist", name: "יאללה נח'טט'הא — يلّا نخططها", playlistId: "PL1QztFTkh_cffjJHiTHL9U7Su5PBAoD9K", note: "מכאן · העונה הראשונה" },
      { type: "playlist", name: "חיאת עילתנא — حياة عيلتنا (עונה 1)", playlistId: "PLsRcJmc7xsAUbR5Bho6doJP5q8kyQGVSL", note: "מצוירת פלסטינית, משפחת אבו סנד · 12 עונות ביוטיוב · מהמצגת של מפגש 11" },
      { type: "playlist", name: "סלמא וסרי — سلمى و سري", playlistId: "PLf2h-on2YRC9P4af1x4jBniEU1N8e74lV", note: "מהמצגת של מפגש 11" },
      { type: "playlist", name: "אולאד אלמח'תאר — أولاد المختار", playlistId: "PL-6PxoXR55oOH7_lGVMxjkTMdl7Wvn7tt", note: "רמצ'אן 2019 · מהמצגת של מפגש 11" },
      { name: "בואו לאכול איתי", url: "https://www.kan.org.il/content/kan/kan-11/p-11843/", note: "כאן 11" },
      { name: "המסעדה הגדולה", url: "https://www.kan.org.il/content/archive1/vod/p-882497/", note: "כאן" },
      { type: "playlist", name: "קרוב רחוק – קרבה ע'רבה", playlistId: "PLLttfoK87AdVUConb7o7fVRjgqwhLnQFy" },
      { name: "דוקטור כראג'", url: "https://youtu.be/EsEtEb9w-ns" },
      { name: "התסריטאי", url: "https://www.kan.org.il/content/kan/kan-11/p-13835/", note: "כאן 11" },
      {
        name: "מרחבא דאולה — مرحبا دولة",
        url: "https://www.youtube.com/results?search_query=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7+%D8%AF%D9%88%D9%84%D8%A9+%D8%A7%D9%84%D8%AD%D9%84%D9%82%D8%A9",
        note: "LBCI · ערבית לבנונית, קרובה לפלסטינית",
      },
      {
        type: "playlist",
        name: "וטן עלא וטר — وطن على وتر",
        playlistId: "PLXhFGOBwIp_l4b9BY40xKYcK-h-h9T5kN",
        note: "המלצה של יזיד (Preply) · מצבים אמיתיים מפלסטין וירדן, ותרבות",
      },
      { name: "סאדה", url: "https://www.makan.org.il/content/makan/makan-tv/p-991014/%D8%AC%D9%85%D9%8A%D8%B9-%D8%A7%D9%84%D8%AD%D9%84%D9%82%D8%A7%D8%AA/994806/", note: "מכאן" },
    ],
  },
  {
    title: "סרטים",
    emoji: "🎥",
    items: [
      { name: "בית לחם", url: "https://youtu.be/DnqZHlbjO8M" },
      { name: "עג'מי", url: "https://youtu.be/HykbkPiPHE0" },
      { name: "ודיע עביד", url: "https://youtube.com/shorts/8vcgiX4yqPw" },
    ],
  },
  {
    title: "אתרים",
    emoji: "🌐",
    items: [
      { name: "Videos in Arabic", url: "https://videosinarabic.com/", note: "סרטונים עם כתוביות ותרגום בעברית" },
      // Deep links, not just the homepage. Every page on that site carries the
      // clip's full Arabic transcript beside the video, which is the part worth
      // coming back to — the homepage buries it behind a search.
      {
        name: "הזמין את ארוסתו לשווארמה",
        url: "https://videosinarabic.com/aiovg_videos/הזמין-את-ארוסתו-לשווארמה/",
        note: "Videos in Arabic · אוצר המילים שלו נכנס למפגש בעל פה 5",
      },
    ],
  },
  {
    title: "מוזיקה ואינסטגרם",
    emoji: "🎵",
    items: [
      { name: "פלייליסט ספוטיפיי", url: "https://open.spotify.com/playlist/5nxtGG6nozP8MVpCKZvu9r" },
      { name: "hanan_motran_", url: "https://www.instagram.com/hanan_motran_", note: "ילדה שמכינה אוכל, מדברת עברית וערבית" },
    ],
  },
];

// ---- YouTube URL parsing ----
function parseYTVideoId(url: string): string | null {
  const short = url.match(/youtu\.be\/([^?&/]+)/);
  if (short) return short[1];
  const shorts = url.match(/\/shorts\/([^?&/]+)/);
  if (shorts) return shorts[1];
  const watch = url.match(/[?&]v=([^&]+)/);
  if (watch) return watch[1];
  return null;
}

// ---- Progress storage ----
// The server (content_progress) is the source of truth, so the phone and the
// computer agree; localStorage is only this device's cache for a slow or absent
// network. What was kept only in the browser before goes up once (UPLOADED_KEY).
const STORAGE_KEY = "yc_content_progress";
const UPLOADED_KEY = "yc_content_progress_uploaded";

function loadAllProgress(): ProgressMap {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}"); }
  catch { return {}; }
}

function cacheProgress(all: ProgressMap) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(all)); } catch {}
}

function persistProgress(url: string, sec: number, dur: number) {
  const all = loadAllProgress();
  all[url] = { sec, dur, at: new Date().toISOString() };
  cacheProgress(all);
  void fetch("/api/content/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ url, sec, dur }] }),
  }).catch(() => {});
}

/** Server progress merged over this device's cache; uploads the cache once. */
async function syncProgress(): Promise<ProgressMap> {
  const local = loadAllProgress();
  const res = await fetch("/api/content/progress").catch(() => null);
  if (!res?.ok) return local;
  const server: ProgressMap = (await res.json()).progress ?? {};
  let uploaded = false;
  try { uploaded = localStorage.getItem(UPLOADED_KEY) === "1"; } catch {}
  if (!uploaded) {
    const missing = Object.entries(local)
      .filter(([url]) => !server[url])
      .map(([url, p]) => ({ url, sec: p.sec, dur: p.dur }));
    if (missing.length > 0) {
      const up = await fetch("/api/content/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: missing }),
      }).catch(() => null);
      if (!up?.ok) return { ...local, ...server };
      for (const m of missing) server[m.url] = { sec: m.sec, dur: m.dur };
    }
    try { localStorage.setItem(UPLOADED_KEY, "1"); } catch {}
  }
  cacheProgress(server);
  return server;
}

function getPct(p: Progress | undefined): number {
  if (!p?.dur) return 0;
  return Math.min(100, Math.round((p.sec / p.dur) * 100));
}

// ---- YouTube IFrame API singleton ----
let ytApiReady = false;
const ytWaiters: Array<() => void> = [];

function ensureYTApi(): Promise<void> {
  return new Promise((resolve) => {
    if (ytApiReady) { resolve(); return; }
    ytWaiters.push(resolve);
    if (document.querySelector('script[src*="youtube.com/iframe_api"]')) return;
    const prev = (window as unknown as Record<string, unknown>).onYouTubeIframeAPIReady as (() => void) | undefined;
    (window as unknown as Record<string, unknown>).onYouTubeIframeAPIReady = () => {
      prev?.();
      ytApiReady = true;
      ytWaiters.forEach((cb) => cb());
      ytWaiters.length = 0;
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
}

// ---- YouTubePlayer component ----
interface RawYTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(s: number, allowSeek: boolean): void;
  destroy(): void;
}

function YouTubePlayer({
  url, initialSec, onProgress, onClose,
}: {
  url: string;
  initialSec: number;
  onProgress: (sec: number, dur: number) => void;
  onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<RawYTPlayer | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onProgressRef = useRef(onProgress);
  useEffect(() => { onProgressRef.current = onProgress; });

  const videoId = parseYTVideoId(url);

  function saveNow() {
    const p = playerRef.current;
    if (!p) return;
    try {
      const dur = p.getDuration();
      if (dur > 0) onProgressRef.current(p.getCurrentTime(), dur);
    } catch { /* player might be destroyed */ }
  }

  useEffect(() => {
    if (!videoId || !containerRef.current) return;
    let destroyed = false;

    ensureYTApi().then(() => {
      if (destroyed || !containerRef.current) return;
      const YTApi = (window as unknown as Record<string, unknown>).YT as {
        Player: new (el: HTMLElement, opts: Record<string, unknown>) => RawYTPlayer;
      };

      playerRef.current = new YTApi.Player(containerRef.current, {
        height: "100%",
        width: "100%",
        videoId,
        playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
        events: {
          onReady: (e: { target: RawYTPlayer }) => {
            if (initialSec > 3) e.target.seekTo(initialSec, true);
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === 1) {
              if (!timerRef.current) timerRef.current = setInterval(saveNow, 5000);
            } else {
              if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
              saveNow();
            }
          },
        },
      });
    });

    return () => {
      destroyed = true;
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      saveNow();
      try { playerRef.current?.destroy(); } catch { /* ignore */ }
    };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!videoId) return null;

  return (
    <div className="rounded-xl overflow-hidden border border-gray-200 mt-1.5 mb-2 shadow-sm">
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-900 text-white text-xs">
        <span className="text-gray-400">▶ סרטון</span>
        <button onClick={() => { saveNow(); onClose(); }} className="hover:text-gray-300 transition-colors px-1">
          ✕ סגור
        </button>
      </div>
      <div className="relative bg-black" style={{ paddingBottom: "56.25%", height: 0 }}>
        <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      </div>
    </div>
  );
}

// ---- Progress indicator ----
function ProgressBadge({ value }: { value: number }) {
  if (value === 0) return null;
  const done = value >= 95;
  return (
    <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${done ? "bg-green-100 text-green-700" : "bg-blue-50 text-blue-600"}`}>
      {done ? "✓" : `${value}%`}
    </span>
  );
}

function ExternalLinkIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-40 shrink-0">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

// ---- Single resource row (video or external link) ----
function ResourceRow({
  item, progressMap, expandedUrl, onExpand, onProgress, indent,
}: {
  item: Resource;
  progressMap: ProgressMap;
  expandedUrl: string | null;
  onExpand: (url: string | null) => void;
  onProgress: (url: string, sec: number, dur: number) => void;
  indent?: boolean;
}) {
  const isYT = !!parseYTVideoId(item.url);
  const p = progressMap[item.url];
  const percentage = getPct(p);
  const isExpanded = expandedUrl === item.url;

  function handleClick() {
    if (isYT) {
      onExpand(isExpanded ? null : item.url);
    } else if (item.url.startsWith("/")) {
      window.location.href = item.url;
    } else {
      window.open(item.url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className={indent ? "mr-4 border-r border-gray-100 pr-2" : ""}>
      <button
        onClick={handleClick}
        className={`relative w-full flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors text-right overflow-hidden ${
          isExpanded ? "bg-gray-50 border-gray-300" : "hover:bg-gray-50 border-gray-200"
        }`}
      >
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="font-medium text-sm truncate">{item.name}</span>
          {item.note && <span className="text-xs text-gray-400">{item.note}</span>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {percentage > 0 && <ProgressBadge value={percentage} />}
          {isYT ? (
            <span className="text-gray-400 text-xs w-3 text-center">{isExpanded ? "▲" : "▶"}</span>
          ) : (
            <ExternalLinkIcon />
          )}
        </div>
        {percentage > 0 && (
          <div
            className={`absolute bottom-0 right-0 h-0.5 transition-all ${percentage >= 95 ? "bg-green-500" : "bg-blue-400"}`}
            style={{ width: `${percentage}%` }}
          />
        )}
      </button>
      {isExpanded && (
        <YouTubePlayer
          url={item.url}
          initialSec={p?.sec ?? 0}
          onProgress={(sec, dur) => onProgress(item.url, sec, dur)}
          onClose={() => onExpand(null)}
        />
      )}
    </div>
  );
}

// ---- Playlist group row ----
function PlaylistGroupRow({
  group, progressMap, expandedUrl, onExpand, onProgress,
}: {
  group: PlaylistGroup;
  progressMap: ProgressMap;
  expandedUrl: string | null;
  onExpand: (url: string | null) => void;
  onProgress: (url: string, sec: number, dur: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [videos, setVideos] = useState<Resource[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && videos === null && !loading) {
      setLoading(true);
      setError(null);
      try {
        const data = await fetch(`/api/content/playlist?id=${group.playlistId}`).then((r) => r.json());
        if (data.error) throw new Error(data.error);
        setVideos(data.videos ?? []);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    }
  }

  // Aggregate progress across all loaded videos
  const totalPct = videos
    ? (() => {
        const finished = videos.filter((v) => getPct(progressMap[v.url]) >= 95).length;
        return videos.length > 0 ? Math.round((finished / videos.length) * 100) : 0;
      })()
    : 0;

  return (
    <div>
      <button
        onClick={toggle}
        className={`w-full flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 transition-colors text-right ${
          open ? "bg-gray-50 border-gray-300" : "hover:bg-gray-50 border-gray-200"
        }`}
      >
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <span className="font-medium text-sm truncate">{group.name}</span>
          {group.note && <span className="text-xs text-gray-400">{group.note}</span>}
          {videos && (
            <span className="text-xs text-gray-400">{videos.length} סרטונים</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {totalPct > 0 && <ProgressBadge value={totalPct} />}
          <span className="text-gray-400 text-xs">
            {open ? "▲" : "📋"}
          </span>
        </div>
      </button>

      {open && (
        <div className="mt-1.5 flex flex-col gap-1.5">
          {loading && (
            <p className="text-xs text-gray-400 px-3 py-2">טוען סרטונים...</p>
          )}
          {error && (
            <p className="text-xs text-red-500 px-3 py-2">{error}</p>
          )}
          {videos?.map((video) => (
            <ResourceRow
              key={video.url}
              item={video}
              progressMap={progressMap}
              expandedUrl={expandedUrl}
              onExpand={onExpand}
              onProgress={onProgress}
              indent
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---- Section tracking ----
// How many of a section's single YouTube videos were watched to the end (≥ 95%).
// Playlists keep their own count; non-video links (sites, Kan, Spotify) aren't counted.
function WatchedCount({ items, progressMap }: { items: SectionItem[]; progressMap: ProgressMap }) {
  const videos = items.filter((i): i is Resource => !("type" in i) && /youtu\.?be/.test(i.url));
  if (videos.length < 2) return null;
  const done = videos.filter((v) => getPct(progressMap[v.url]) >= 95).length;
  const started = videos.filter((v) => getPct(progressMap[v.url]) > 0).length;
  return (
    <span className="mr-auto text-xs font-normal text-gray-400">
      נצפו {done}/{videos.length}{started > done ? ` · ${started - done} בהתחלה` : ""}
    </span>
  );
}

// ---- Continue the series (Ariel, 1.12: "שהאפליקציה תציע לי להמשיך מאיפה שהפסקתי") ----
// The series last watched: its episode if unfinished, else the next unfinished one
// in the playlist's order. Episodes come from lib/playlists.json.
const SERIES = savedPlaylists as Record<string, Resource[]>;
const SERIES_OF = new Map<string, { id: string; index: number }>();
for (const [id, list] of Object.entries(SERIES))
  list.forEach((v, index) => { if (!SERIES_OF.has(v.url)) SERIES_OF.set(v.url, { id, index }); });

function nextEpisode(progressMap: ProgressMap): { id: string; video: Resource } | null {
  const last = Object.entries(progressMap)
    .filter(([url, p]) => SERIES_OF.has(url) && p.at && p.sec > 0)
    .sort((a, b) => b[1].at!.localeCompare(a[1].at!))[0];
  if (!last) return null;
  const { id, index } = SERIES_OF.get(last[0])!;
  const list = SERIES[id];
  if (getPct(last[1]) < 95) return { id, video: list[index] };
  for (let k = 1; k < list.length; k++) {
    const v = list[(index + k) % list.length];
    if (getPct(progressMap[v.url]) < 95) return { id, video: v };
  }
  return null;
}

// ---- Main page ----
export default function ContentPage() {
  const [progressMap, setProgressMap] = useState<ProgressMap>({});
  const [expandedUrl, setExpandedUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<"" | "local" | "server">("");

  useEffect(() => {
    // This device's cache first, so "continue" is in place before the server answers
    const local = loadAllProgress();
    if (Object.keys(local).length) { setProgressMap(local); setLoaded("local"); }
    syncProgress().then((p) => { setProgressMap(p); setLoaded("server"); });
  }, []);

  // Not recomputed while a video plays: at 95% the offer would change and close the player
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const next = useMemo(() => nextEpisode(progressMap), [expandedUrl, loaded]);
  const seriesName = Object.fromEntries(
    sections.flatMap((x) => x.items).filter((i): i is PlaylistGroup => "type" in i && i.type === "playlist").map((g) => [g.playlistId, g.name])
  );

  function handleProgress(url: string, sec: number, dur: number) {
    persistProgress(url, sec, dur);
    setProgressMap(loadAllProgress());
  }

  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-8 flex flex-col gap-8" dir="rtl">
      <div>
        <h1 className="text-2xl font-bold">תכנים לצפייה ולהאזנה</h1>
        <p className="text-sm text-gray-500 mt-1">המלצות R.D לחשיפה לערבית פלסטינית מדוברת</p>
      </div>

      {next && (
        <section className="flex flex-col gap-2" data-testid="continue-series">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span>⏯</span>
            <span>להמשיך מאיפה שהפסקת</span>
          </h2>
          <p className="-mt-1 text-sm text-gray-500">{seriesName[next.id] ?? ""}</p>
          <ResourceRow
            item={next.video}
            progressMap={progressMap}
            expandedUrl={expandedUrl}
            onExpand={setExpandedUrl}
            onProgress={handleProgress}
          />
        </section>
      )}

      {/* The in-app videos, the same list as /watch (Ariel, 2026-11-10), then the songs. */}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <span>▶</span>
          <span>עם תעתיק לחיץ</span>
        </h2>
        <p className="-mt-2 text-sm text-gray-500">לחיצה על מילה עוצרת, מתרגמת ומוסיפה ככרטיס</p>
        <WatchList />
        <Link href="/songs" className="flex items-center justify-between rounded-2xl border p-4 font-bold hover:bg-gray-50">
          <span>🎵 שירים עם תעתיק</span>
          <span className="text-gray-300">←</span>
        </Link>
      </section>

      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-3">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <span>{section.emoji}</span>
            <span>{section.title}</span>
            <WatchedCount items={section.items} progressMap={progressMap} />
          </h2>
          <div className="flex flex-col gap-1.5">
            {section.items.map((item, i) =>
              "type" in item && item.type === "playlist" ? (
                <PlaylistGroupRow
                  key={item.playlistId}
                  group={item}
                  progressMap={progressMap}
                  expandedUrl={expandedUrl}
                  onExpand={setExpandedUrl}
                  onProgress={handleProgress}
                />
              ) : (
                <ResourceRow
                  key={(item as Resource).url ?? i}
                  item={item as Resource}
                  progressMap={progressMap}
                  expandedUrl={expandedUrl}
                  onExpand={setExpandedUrl}
                  onProgress={handleProgress}
                />
              )
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
