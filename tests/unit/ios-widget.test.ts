// The lock-screen widget inside the iPhone app: which word shows at which hour (the real Swift
// file, run on the Mac), and the build settings that would break the install if they drifted.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const project = readFileSync("mobile/ios/App/App.xcodeproj/project.pbxproj", "utf8");
assert.equal(project.match(/PRODUCT_BUNDLE_IDENTIFIER = "\$\(APP_BUNDLE_ID\)\.widget";/g)?.length, 2);
assert.equal(project.match(/PRODUCT_BUNDLE_IDENTIFIER = "\$\(APP_BUNDLE_ID\)";/g)?.length, 2);
for (const f of ["install-iphone.sh", "build-ipa.sh"]) {
  const script = readFileSync(`mobile/${f}`, "utf8");
  // PRODUCT_BUNDLE_IDENTIFIER= on the command line would give the app and the widget the same id
  assert.ok(!script.includes("PRODUCT_BUNDLE_IDENTIFIER="), f);
  assert.ok(script.includes(" APP_BUNDLE_ID=") && script.includes("node mobile/widget-words.mjs"), f);
}
// The key must never reach git
assert.equal(execFileSync("git", ["ls-files", "mobile/ios/App/YallaWidget/words.json"], { encoding: "utf8" }), "");

if (process.platform === "darwin") {
  const dir = mkdtempSync(join(tmpdir(), "widget-"));
  writeFileSync(join(dir, "main.swift"), `
import Foundation
func w(_ h: Int, _ n: String) -> Word { Word(hour: h, he: n, nikud: n, ar: "") }
let now = Date(timeIntervalSince1970: 1000 * 3600 + 60)
let empty = Store()
precondition(empty.word(at: 1000) == nil && empty.isStale(now))
let first = empty.updated(with: (1000..<1048).map { w($0, "a\\($0)") }, now: now)
precondition(first.word(at: 1000)?.nikud == "a1000" && first.word(at: 1047)?.nikud == "a1047")
precondition(first.word(at: 5000) != nil) // the list ended: it goes round
precondition(!first.isStale(now) && first.isStale(now.addingTimeInterval(13 * 3600)))
let next = first.updated(with: (1000..<1048).map { w($0, "b\\($0)") }, now: now)
precondition(next.word(at: 1000)?.nikud == "a1000" && next.word(at: 1001)?.nikud == "b1001" && next.words.count == 48)
precondition(next.updated(with: [], now: now).words == next.words)
print("ok")
`);
  execFileSync("xcrun", ["swiftc", "mobile/ios/App/YallaWidget/Words.swift", join(dir, "main.swift"), "-o", join(dir, "t")]);
  assert.equal(execFileSync(join(dir, "t"), { encoding: "utf8" }).trim(), "ok");
}
console.log("ios-widget: ok");
