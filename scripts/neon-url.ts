/** The direct (not pooled) Neon connection string, for scripts. */
export function neonUrl(): string {
  const raw = process.env.NEON_DATABASE_URL_UNPOOLED;
  if (!raw) throw new Error("NEON_DATABASE_URL_UNPOOLED is not set in .env.local");
  // pg warns about sslmode=require; verify-full is what it does anyway
  return raw.replace("sslmode=require", "sslmode=verify-full");
}
