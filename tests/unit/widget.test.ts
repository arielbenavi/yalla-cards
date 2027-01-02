import assert from "node:assert/strict";

process.env.AUTH_SECRET = "unit-test";
import { isValidAuthCookie, isWidgetKey, readUserCookie, widgetKey } from "../../lib/auth";
import { againIds, widgetPool, widgetWords, type WidgetWord } from "../../lib/widget-words";
import { widgetScript } from "../../lib/widget-script";

const HOUR = 3_600_000;
const w = (he: string, nikud = he): WidgetWord => ({ he, nikud, ar: "ع" });

/** Runs the script the way Scriptable does, with its globals faked. */
async function run(opts: { files: Map<string, string>; reply: () => unknown; now: number; family?: string }) {
  const lines: string[] = [];
  let requests = 0;
  let headers: Record<string, string> = {};
  let url = "";
  let set = 0;
  class ListWidget {
    refreshAfterDate?: Date;
    addText(t: string) {
      lines.push(t);
      return { rightAlignText() {} };
    }
    async presentAccessoryRectangular() {}
  }
  class Request {
    headers = {};
    constructor(u: string) {
      url = u;
    }
    async loadJSON() {
      requests++;
      headers = this.headers;
      return opts.reply();
    }
  }
  class FakeDate extends Date {
    constructor(...a: [number?]) {
      super(a[0] ?? opts.now);
    }
    static now() {
      return opts.now;
    }
  }
  const globals = {
    FileManager: {
      local: () => ({
        documentsDirectory: () => "/d",
        joinPath: (a: string, b: string) => `${a}/${b}`,
        fileExists: (p: string) => opts.files.has(p),
        // On the iPhone a missing file gives null and no error (seen 27.12)
        readString: (p: string) => opts.files.get(p) ?? null,
        writeString: (p: string, s: string) => opts.files.set(p, s),
      }),
    },
    Font: { boldSystemFont: () => 0, systemFont: () => 0 },
    Script: { setWidget: () => set++, complete() {} },
    config: { widgetFamily: opts.family ?? "accessoryRectangular", runsInWidget: true },
    ListWidget, Request, Date: FakeDate,
  };
  const AsyncFunction = (async () => {}).constructor as new (...a: string[]) => (...a: unknown[]) => Promise<void>;
  await new AsyncFunction(...Object.keys(globals), widgetScript("https://site.example", "k1"))(...Object.values(globals));
  return { lines, requests, headers, url, set };
}

async function main() {
  // The key opens the widget's address and is no login
  assert.ok(isWidgetKey(`Bearer ${widgetKey()}`));
  for (const bad of [null, "", "Bearer ", "Bearer x", widgetKey(), `Bearer ${widgetKey()}0`]) assert.equal(isWidgetKey(bad), false);
  assert.equal(isValidAuthCookie(widgetKey()), false);
  assert.equal(isValidAuthCookie(`lock-screen-widget.${widgetKey()}`), false);
  assert.equal(readUserCookie(`lock-screen-widget.1.${widgetKey()}`), null);

  // One word an hour, none twice, the same answer when asked again
  const many = Array.from({ length: 60 }, (_, i) => w(`מילה${i}`));
  const at = Date.UTC(2026, 11, 27, 0, 20);
  const list = widgetWords(many, many, at, 0);
  assert.equal(list.length, 48);
  assert.deepEqual(list.map((x) => x.hour), Array.from({ length: 48 }, (_, i) => Math.floor(at / HOUR) + i));
  assert.equal(new Set(list.map((x) => x.nikud)).size, 48);
  assert.deepEqual(widgetWords(many, many, at, 0), list);
  // A short list starts over; an empty one gives nothing; a long sentence never gets in
  assert.equal(widgetWords(many.slice(0, 3), [], at, 0).length, 48);
  assert.deepEqual(widgetWords([], [], at, 0), []);
  assert.deepEqual(widgetWords([w("ארוך", "א".repeat(40))], [], at, 0), []);

  // Time of day, on the phone's clock: 7:00 in Israel is 5:00 UTC. A whole word only
  const day = [...many, w("בוקר טוב"), w("מסתערבים")];
  const morning = (tz: number, h: number) => widgetWords(many, day, Date.UTC(2026, 11, 27, h), tz, 1)[0].he;
  assert.equal(morning(-120, 5), "בוקר טוב");
  assert.notEqual(morning(-120, 7), "בוקר טוב");
  assert.notEqual(morning(-120, 17), "מסתערבים");

  // "שוב" words: fresh ones and repeated ones first
  const ago = (card_srs_id: string, days: number) => ({ card_srs_id, reviewed_at: new Date(at - days * 24 * HOUR).toISOString() });
  assert.deepEqual(againIds([ago("old", 25), ago("fresh", 1), ago("twice", 2), ago("twice", 3)], at), ["twice", "fresh", "old"]);
  assert.deepEqual(againIds([], at), []);
  // They come before the hardest words, which only fill the rest; no word twice, no long sentence
  const again = [w("שוב1"), w("א".repeat(40)), w("שוב2"), w("מילה0")];
  assert.deepEqual(widgetPool(again, many, 5).map((x) => x.he), ["שוב1", "שוב2", "מילה0", "מילה1", "מילה2"]);
  assert.equal(widgetPool([], many).length, 60);
  assert.deepEqual(widgetPool([w("מילה (גס)")], []), []);

  // The script: first run asks the site with the key, later runs use the saved words
  const files = new Map<string, string>();
  const reply = () => ({ words: widgetWords(many, many, at, 0) });
  const first = await run({ files, reply, now: at });
  assert.deepEqual(first.lines, [list[0].nikud, "ع", list[0].he]);
  assert.equal(first.requests, 1);
  assert.equal(first.set, 1);
  assert.equal(first.headers.Authorization, "Bearer k1");
  assert.ok(first.url.startsWith("https://site.example/api/widget?tz=") && !first.url.includes("k1"));
  const later = await run({ files, reply, now: at + 3 * HOUR });
  assert.equal(later.requests, 0);
  assert.equal(later.lines[0], list[3].nikud);
  // No network: the saved words go on, also after the list ends
  const offline = () => { throw new Error("offline"); };
  assert.equal((await run({ files, reply: offline, now: at + 20 * HOUR })).lines[0], list[20].nikud);
  assert.equal((await run({ files, reply: offline, now: at + 90 * HOUR })).lines.length, 3);
  // A refresh in the middle of an hour keeps the word that is on the screen
  const other = () => ({ words: widgetWords(many.slice().reverse(), [], at + 13 * HOUR, 0) });
  assert.equal((await run({ files, reply: other, now: at + 13 * HOUR })).lines[0], list[13].nikud);
  // Nothing saved and no network, and a refused key
  assert.equal((await run({ files: new Map(), reply: offline, now: at })).lines.length, 1);
  assert.equal((await run({ files: new Map(), reply: () => ({ error: "unauthorized" }), now: at })).lines.length, 1);
  assert.equal((await run({ files, reply, now: at, family: "accessoryInline" })).lines.length, 1);
  console.log("widget ok");
}
main().catch((e) => { console.error(e); process.exit(1); });
