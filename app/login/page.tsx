"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseAuthBrowser } from "@/lib/supabase-auth-browser";
import { IN_APP_UA } from "@/lib/nav";
import { HANDOFF_TTL_MS, newNonce } from "@/lib/auth-handoff";

// With the database down (22.12: over the traffic limit) Google opens a page of raw
// error text and never comes back, so ask our own server first.
async function serverIsDown() {
  const probe = await fetch(`/api/auth/handoff?nonce=${newNonce()}`, { cache: "no-store" }).catch(() => null);
  return !probe || probe.status >= 500;
}

// The offline review can open: its files (public/sw.js) and a deck are on this device
async function offlineReady() {
  try {
    return !!localStorage.getItem("deck.json") && !!navigator.serviceWorker?.controller && !!(await caches.match("/app/index.html"));
  } catch {
    return false;
  }
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [oauthError, setOauthError] = useState(false);
  const [serverDown, setServerDown] = useState(false);
  const [offline, setOffline] = useState(false);
  // Thrown out to the login because the server is down: say so at once, and offer the cards
  // that are on the device instead of a Google button that cannot work
  useEffect(() => {
    void (async () => {
      if (!(await offlineReady())) return;
      setOffline(true);
      if (await serverIsDown()) setServerDown(true);
    })();
  }, []);
  // The password (admin cookie) is for the Playwright tests and scripts only;
  // Ariel signs in with Google, which also makes him admin (lib/auth.ts).
  const showAdminForm = searchParams.get("password") === "1";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(false);

    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    setSubmitting(false);

    if (!res.ok) {
      setError(true);
      return;
    }

    router.replace(searchParams.get("from") || "/review");
    router.refresh();
  }

  const unauthorizedError = searchParams.get("error") === "unauthorized";
  // A failed Google return used to land on a bare login page with no word.
  const failedError = oauthError || ["oauth_failed", "missing_code"].includes(searchParams.get("error") ?? "");

  async function handleGoogleLogin() {
    setGoogleLoading(true);
    setServerDown(false);
    setOauthError(false);
    if (await serverIsDown()) {
      setGoogleLoading(false);
      setServerDown(true);
      return;
    }
    const supabase = supabaseAuthBrowser();
    const from = searchParams.get("from") || "/review";
    if (navigator.userAgent.includes(IN_APP_UA)) return googleInApp(from);
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(from)}`,
      },
    });
  }

  // Inside the iPhone app Google refuses the embedded web view, so the sign-in
  // runs in the system's Safari sheet. Google returns the sheet to /auth/phone
  // over https, which leaves the one-time code under a random nonce; this page
  // polls for it and finishes at /auth/callback here, where the PKCE verifier
  // is. Until 15.12 the sheet came back through il.ariel.yalla://, which stopped
  // reaching the app once it ran inside LiveContainer, and the app was locked
  // out. The scheme listener stays as a second way back.
  async function googleInApp(from: string) {
    const [{ Browser }, { App }] = await Promise.all([import("@capacitor/browser"), import("@capacitor/app")]);
    const nonce = newNonce();
    const { data, error } = await supabaseAuthBrowser().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/phone?nonce=${nonce}`, skipBrowserRedirect: true },
    });
    if (error || !data.url) {
      setGoogleLoading(false);
      setOauthError(true);
      return;
    }
    let done = false;
    const finish = async (code: string | null) => {
      if (done) return;
      done = true;
      await sub.remove();
      await closed.remove();
      await Browser.close().catch(() => {});
      location.href = code
        ? `/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(from)}`
        : "/login?error=oauth_failed";
    };
    const sub = await App.addListener("appUrlOpen", ({ url }) => finish(new URL(url).searchParams.get("code")));
    // The sheet was closed: one more moment for a code already on its way, then stop waiting
    const closed = await Browser.addListener("browserFinished", () => setTimeout(() => finish(null), 6000));
    await Browser.open({ url: data.url });
    const until = Date.now() + HANDOFF_TTL_MS;
    while (!done && Date.now() < until) {
      await new Promise((r) => setTimeout(r, 1500));
      const res = await fetch(`/api/auth/handoff?nonce=${nonce}`, { cache: "no-store" }).catch(() => null);
      const code = res?.ok ? (await res.json()).code : null;
      if (code) return finish(code);
    }
    if (!done) finish(null);
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-6 text-center">
      {/* App description */}
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">יאללה כרטיסים</h1>
        <p className="text-sm text-gray-500">
          כרטיסיות SRS לערבית פלסטינית — חזרה חכמה על אוצר המילים שלך
        </p>
      </div>

      {unauthorizedError && (
        <p className="text-red-600 text-sm bg-red-50 border border-red-200 rounded px-3 py-2 text-right">
          החשבון הזה לא מאושר לגישה לאפליקציה.
        </p>
      )}

      {serverDown && (
        <p data-testid="server-down" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded px-3 py-2 text-right">
          השרת לא זמין כרגע, ולכן אי אפשר להתחבר. הכרטיסיות שלך שמורות. נסה שוב מאוחר יותר.
        </p>
      )}

      {serverDown && offline && (
        // A full page load on purpose: /app/ is not a Next page, the service worker serves it
        <a
          href="/app/index.html"
          data-testid="open-offline"
          className="rounded-xl px-4 py-3.5 bg-gray-800 text-white font-semibold text-base text-center"
        >
          לחזרה בלי שרת
        </a>
      )}

      {failedError && !serverDown && (
        <p data-testid="login-failed" className="text-red-600 text-sm bg-red-50 border border-red-200 rounded px-3 py-2 text-right">
          הכניסה עם Google לא הושלמה. נסה שוב.
        </p>
      )}

      {/* Primary: Google login */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={googleLoading || submitting}
        className="flex items-center justify-center gap-3 border rounded-xl px-4 py-3.5 bg-white text-gray-800 hover:bg-gray-50 disabled:opacity-50 font-semibold text-base shadow-sm transition-colors"
      >
        <svg width="20" height="20" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M47.532 24.552c0-1.636-.132-3.204-.384-4.704H24.48v8.892h12.96c-.564 2.988-2.22 5.52-4.716 7.224v6h7.632c4.464-4.116 7.176-10.176 7.176-17.412z" fill="#4285F4"/>
          <path d="M24.48 48c6.48 0 11.916-2.148 15.888-5.832l-7.632-6c-2.148 1.44-4.908 2.292-8.256 2.292-6.348 0-11.724-4.284-13.644-10.044H3V34.8C6.972 42.648 15.108 48 24.48 48z" fill="#34A853"/>
          <path d="M10.836 28.416A14.46 14.46 0 0 1 10.02 24c0-1.536.264-3.024.816-4.416V13.2H3A23.955 23.955 0 0 0 .48 24c0 3.864.924 7.524 2.52 10.8l7.836-6.384z" fill="#FBBC05"/>
          <path d="M24.48 9.54c3.576 0 6.78 1.236 9.312 3.648l6.948-6.948C36.384 2.388 30.96 0 24.48 0 15.108 0 6.972 5.352 3 13.2l7.836 6.384C12.756 13.824 18.132 9.54 24.48 9.54z" fill="#EA4335"/>
        </svg>
        {googleLoading ? "מתחבר..." : "כניסה עם Google"}
      </button>

      {/* Tests and scripts only: /login?password=1 */}
      {showAdminForm && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 border rounded-xl p-4 bg-gray-50 text-right">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-gray-600">סיסמה (אדמין)</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="border rounded px-3 py-2 bg-white text-sm"
              autoFocus
            />
          </label>
          {error && <p className="text-red-600 text-xs">סיסמה שגויה</p>}
          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="bg-gray-800 text-white rounded px-4 py-2 text-sm disabled:opacity-50"
          >
            {submitting ? "..." : "כניסה"}
          </button>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
