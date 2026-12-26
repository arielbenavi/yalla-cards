"use client";
import { useState } from "react";

export function CopyScript({ script }: { script: string }) {
  const [state, setState] = useState<"" | "copied" | "failed">("");
  return (
    <>
      <button
        type="button"
        className="rounded-xl bg-black py-4 text-base font-bold text-white"
        onClick={() => navigator.clipboard.writeText(script).then(() => setState("copied"), () => setState("failed"))}
      >
        {state === "copied" ? "הועתק ✓" : "העתק סקריפט"}
      </button>
      {state === "failed" && <p role="alert">ההעתקה נכשלה. סמן את הטקסט למטה והעתק ידנית.</p>}
      <textarea aria-label="הסקריפט" readOnly dir="ltr" value={script} className="h-40 rounded-2xl border p-3 font-mono text-xs" />
    </>
  );
}
