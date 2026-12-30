// The script for Scriptable (free iPhone app): the backup route. The iPhone app has its own widget
// (mobile/ios/App/YallaWidget), but it needs an install from the Mac: LiveContainer runs no app
// extensions. This script keeps two days of words on the phone; iOS decides when
// a widget is redrawn, so the change on the hour is a request and not a promise.
export function widgetScript(origin: string, key: string): string {
  return `// Yalla Cards: a word on the lock screen
const SITE = ${JSON.stringify(origin)};
const KEY = ${JSON.stringify(key)};
const HOUR = 3600000;
const files = FileManager.local();
const path = files.joinPath(files.documentsDirectory(), "yalla-words.json");

function saved() {
  try {
    const store = files.fileExists(path) && JSON.parse(files.readString(path));
    if (store && store.words) return store;
  } catch (e) {} // a damaged file: ask the site again
  return { at: 0, words: [] };
}

async function load() {
  const now = Date.now();
  const hour = Math.floor(now / HOUR);
  let store = saved();
  const has = store.words.some((w) => w.hour === hour);
  if (!has || now - store.at > 12 * HOUR) {
    try {
      const req = new Request(SITE + "/api/widget?tz=" + new Date().getTimezoneOffset());
      req.headers = { Authorization: "Bearer " + KEY };
      req.timeoutInterval = 10;
      const res = await req.loadJSON();
      if (res.words && res.words.length) {
        // The word on the screen now stays until its hour ends
        const current = store.words.filter((w) => w.hour === hour);
        store = { at: now, words: current.concat(res.words.filter((w) => !current.length || w.hour !== hour)) };
        files.writeString(path, JSON.stringify(store));
      }
    } catch (e) {} // no network: the saved words go on
  }
  const words = store.words;
  return words.find((w) => w.hour === hour) || (words.length ? words[hour % words.length] : null);
}

function draw(word, family) {
  const widget = new ListWidget();
  widget.url = SITE + "/review";
  widget.refreshAfterDate = new Date((Math.floor(Date.now() / HOUR) + 1) * HOUR);
  const lock = family === "accessoryRectangular";
  const line = (text, font) => {
    const t = widget.addText(text);
    t.font = font;
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.5;
    t.rightAlignText();
  };
  if (!word) {
    line("אין מילים, בדוק חיבור", Font.systemFont(13));
  } else if (family === "accessoryInline") {
    line(word.nikud + " · " + word.he, Font.systemFont(13));
  } else {
    line(word.nikud, Font.boldSystemFont(lock ? 19 : 26));
    if (word.ar) line(word.ar, Font.systemFont(lock ? 14 : 20));
    line(word.he, Font.systemFont(lock ? 13 : 16));
  }
  return widget;
}

const family = config.widgetFamily || "accessoryRectangular";
const widget = draw(await load(), family);
if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(widget);
else await widget.presentAccessoryRectangular();
Script.complete();
`;
}
