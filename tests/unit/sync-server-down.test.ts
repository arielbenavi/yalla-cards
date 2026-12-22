import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

// 22.12: a blocked database answered 402 and the sync called every card "not_found" with 200.
// The phone drops a grade after a good sync, so a failed read must be an error.
async function main() {
  let failOn = "review_log";
  const stub = createServer((req, res) => {
    const down = req.url!.includes(`/${failOn}`);
    res.writeHead(down ? 402 : 200, { "Content-Type": "application/json" });
    res.end(down ? '{"message":"restricted"}' : "[]");
  });
  await new Promise<void>((r) => stub.listen(0, "127.0.0.1", r));
  process.env.SUPABASE_URL = `http://127.0.0.1:${(stub.address() as AddressInfo).port}`;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "stub";
  const { POST } = await import("../../app/api/mobile/sync/route");
  const send = () =>
    POST(
      new Request("http://localhost/api/mobile/sync", {
        method: "POST",
        body: JSON.stringify({ reviews: [{ card_srs_id: "x", rating: 3, reviewed_at: new Date().toISOString() }] }),
      }) as never
    );
  assert.equal((await send()).status, 500);
  failOn = "card_srs";
  assert.equal((await send()).status, 500);
  // The database answers and the card is really gone
  failOn = "nothing";
  const ok = await send();
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).results[0].outcome, "not_found");
  stub.closeAllConnections();
  stub.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
