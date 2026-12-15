// Sign-in handoff for the iPhone app (migration 0039). A nonce is two random
// UUIDs; a code waits at most HANDOFF_TTL_MS and is read once.
export const HANDOFF_TTL_MS = 10 * 60 * 1000;
export const isNonce = (s: string | null): s is string => !!s && /^[0-9a-f-]{60,80}$/.test(s);
export const newNonce = () => crypto.randomUUID() + crypto.randomUUID();
