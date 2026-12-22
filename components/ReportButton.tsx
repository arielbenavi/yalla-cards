"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { queueReport, sendReports } from "@/lib/report-queue";

// The small button on every screen (Ariel, 21.12): he writes what is wrong or
// missing, and it is saved with the screen it came from, so Claude reads both
// (scripts/reports.ts). Inline styles, because the offline page /app/ has no Tailwind.

const ADMIN_KEY = "yalla-admin"; // the last answer, for when there is no network
const errors: string[] = [];

function visibleText(): string {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const out: string[] = [];
  let size = 0;
  for (let n = walker.nextNode(); n && size < 3000; n = walker.nextNode()) {
    const text = n.textContent?.trim();
    if (!text || n.parentElement?.closest("[data-report], .tabbar, script, style")) continue;
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
    out.push(text);
    size += text.length;
  }
  return out.join(" | ").slice(0, 3000);
}

function readScreen(): Record<string, unknown> {
  return {
    path: location.pathname + location.search,
    title: document.title,
    text: visibleText(),
    cards: [...document.querySelectorAll("[data-card-id]")].slice(0, 10).map((e) => e.getAttribute("data-card-id")),
    viewport: `${innerWidth}x${innerHeight}`,
    scroll: Math.round(scrollY),
    online: navigator.onLine,
    agent: navigator.userAgent,
    at: new Date().toISOString(),
    errors: errors.slice(-5),
  };
}

async function takeScreenshot(): Promise<string | null> {
  try {
    const { toJpeg } = await import("html-to-image");
    const shot = toJpeg(document.body, {
      quality: 0.7,
      pixelRatio: 1,
      width: innerWidth,
      height: innerHeight,
      backgroundColor: "#f4f7fa",
      style: { transform: `translateY(${-scrollY}px)`, transformOrigin: "top left" },
      filter: (n) => !(n instanceof HTMLElement && (n.hasAttribute("data-report") || n.tagName === "IFRAME")),
      // A picture from another site can't be read: leave an empty place, not a failure
      imagePlaceholder: "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==",
    });
    return await Promise.race([shot, new Promise<null>((done) => setTimeout(() => done(null), 10_000))]);
  } catch {
    return null;
  }
}

const tab: CSSProperties = {
  position: "fixed", left: 0, top: "38%", zIndex: 70, width: 26, height: 44, padding: 0,
  display: "flex", alignItems: "center", justifyContent: "center",
  border: "1px solid #d5dee8", borderLeft: 0, borderRadius: "0 12px 12px 0",
  background: "rgba(255,255,255,.85)", color: "#64748b", cursor: "pointer",
};
const action: CSSProperties = {
  flex: 1, padding: "12px 0", borderRadius: 12, border: "1px solid #d5dee8",
  background: "#fff", color: "#334155", fontSize: 16, fontWeight: 700, cursor: "pointer",
};

export default function ReportButton() {
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [shot, setShot] = useState<string | null | "taking">(null);
  const [withShot, setWithShot] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const screenRef = useRef<Record<string, unknown>>({});
  const shotRef = useRef<Promise<string | null>>(Promise.resolve(null));
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onError = (e: ErrorEvent) => errors.push(e.message);
    const onReject = (e: PromiseRejectionEvent) => errors.push(String(e.reason?.message ?? e.reason));
    const send = () => void sendReports();
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    window.addEventListener("online", send);
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setAllowed(Boolean(d.isAdmin));
        try {
          localStorage.setItem(ADMIN_KEY, d.isAdmin ? "1" : "0");
        } catch {}
        if (d.isAdmin) send();
      })
      .catch(() => {
        try {
          setAllowed(localStorage.getItem(ADMIN_KEY) === "1");
        } catch {}
      });
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
      window.removeEventListener("online", send);
    };
  }, []);

  // The review grades by keyboard (space, 1–4): keys typed here must not reach it
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") setOpen(false);
    };
    root.addEventListener("keydown", onKey);
    return () => root.removeEventListener("keydown", onKey);
  }, [allowed]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3000);
    return () => clearTimeout(t);
  }, [message]);

  function start() {
    // The screen as it is now, before anything on it moves
    screenRef.current = readScreen();
    setShot("taking");
    setWithShot(true);
    const taking = takeScreenshot();
    shotRef.current = taking;
    void taking.then((s) => shotRef.current === taking && setShot(s));
    setOpen(true);
  }

  async function save() {
    if (!text.trim() || saving) return;
    setSaving(true);
    const screenshot = withShot ? await shotRef.current : null;
    const kept = queueReport({ id: crypto.randomUUID(), body: text.trim(), context: screenRef.current, screenshot });
    const left = kept ? await sendReports() : 0;
    setSaving(false);
    if (!kept) {
      setMessage("לא נשמר: אין מקום במכשיר");
      return;
    }
    setText("");
    setOpen(false);
    setMessage(left ? "נשמר במכשיר, יישלח כשיהיה חיבור" : "הדיווח נשמר");
  }

  if (!allowed) return null;
  return (
    <div data-report ref={rootRef} dir="rtl">
      {!open && (
        <button type="button" onClick={start} aria-label="דיווח על המסך הזה" title="דיווח על המסך הזה" style={tab}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5" />
          </svg>
        </button>
      )}
      {open && (
        <div
          role="dialog"
          aria-label="דיווח"
          style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, background: "rgba(15,23,42,.35)" }}
        >
          <div style={{ width: "100%", maxWidth: 420, maxHeight: "100%", overflowY: "auto", background: "#fff", color: "#0f172a", borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <label htmlFor="report-text" style={{ fontSize: 17, fontWeight: 700 }}>
              מה לתקן או להוסיף במסך הזה?
            </label>
            <textarea
              id="report-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              autoFocus
              style={{ width: "100%", boxSizing: "border-box", border: "1px solid #d5dee8", borderRadius: 12, padding: 12, fontSize: 16, fontFamily: "inherit", background: "#fff", color: "inherit" }}
            />
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "#475569" }}>
              <input type="checkbox" checked={withShot && shot !== null} disabled={shot === null} onChange={(e) => setWithShot(e.target.checked)} />
              {shot === "taking" ? "מצלם את המסך…" : shot ? "לצרף צילום מסך" : "אין צילום. תוכן המסך יישמר"}
              {shot && shot !== "taking" && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shot} alt="צילום המסך" style={{ height: 72, borderRadius: 6, border: "1px solid #d5dee8", marginInlineStart: "auto" }} />
              )}
            </label>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" onClick={save} disabled={!text.trim() || saving} style={{ ...action, background: "#0f172a", color: "#fff", opacity: !text.trim() || saving ? 0.5 : 1 }}>
                {saving ? "שומר…" : "שמירה"}
              </button>
              <button type="button" onClick={() => setOpen(false)} style={action}>
                ביטול
              </button>
            </div>
          </div>
        </div>
      )}
      {message && (
        <div role="status" style={{ position: "fixed", left: "50%", top: "calc(env(safe-area-inset-top) + 12px)", transform: "translateX(-50%)", zIndex: 100, background: "#0f172a", color: "#fff", borderRadius: 999, padding: "8px 16px", fontSize: 14, whiteSpace: "nowrap" }}>
          {message}
        </div>
      )}
    </div>
  );
}
