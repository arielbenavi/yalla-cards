"use client";

/** Sends a file straight to storage, with the one-time link an upload-url route made. */
export async function uploadToSignedUrl(signedUrl: string, blob: Blob): Promise<{ error: Error | null }> {
  try {
    const res = await fetch(signedUrl, { method: "PUT", body: blob });
    return { error: res.ok ? null : new Error(`upload failed (${res.status})`) };
  } catch (e) {
    return { error: e instanceof Error ? e : new Error(String(e)) };
  }
}
