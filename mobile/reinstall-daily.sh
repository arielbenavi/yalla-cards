#!/bin/bash
# Run by launchd three times a day, 08:30, 13:30 and 20:30
# (~/Library/LaunchAgents/il.ariel.yalla.reinstall.plist): renews the free 7-day
# signature long before it runs out. When the iPhone is not reachable it fails
# and tries again at the next run; with under 2 days left the Mac shows a
# notification, so the app never stops without warning.
# Log: ~/Library/Logs/yalla-reinstall.log
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh" >/dev/null 2>&1
nvm use 24 >/dev/null 2>&1 || true  # Capacitor needs Node 22+
export PATH="$HOME/.nvm/versions/node/v24.22.2/bin:/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:$PATH"
echo "── $(date '+%Y-%m-%d %H:%M')"
# Signed out of Xcode: no retry can fix that, whether or not the iPhone is reachable. Say so
# after every failed run (17.12-29.12 this was hidden behind "no iPhone available" and the app expired).
signed_out() {
  echo "Xcode is signed out of the Apple ID"
  osascript -e 'display notification "Xcode התנתק מה-Apple ID: Xcode → Settings → Accounts → +" with title "יאללה כרטיסים לא מתחדש"'
  exit 1
}

out=$("$(dirname "$0")/install-iphone.sh" 2>&1); rc=$?
echo "$out"
(( rc == 0 )) && exit 0

[[ "$out" == *"No Accounts"* ]] && signed_out
# With no iPhone in reach the build never starts, so also look at Xcode's own (empty) account list
if accounts=$(defaults read com.apple.dt.Xcode DVTDeveloperAccountManagerAppleIDLists 2>/dev/null) && ! grep -q 'identifier = ' <<<"$accounts"; then signed_out; fi

# Failed: warn when the signature on the phone is close to running out
app=mobile/build/personal/Build/Products/Release-iphoneos/App.app/embedded.mobileprovision
cd "$(dirname "$0")/.."
exp=$(security cms -D -i "$app" 2>/dev/null | plutil -extract ExpirationDate raw -o - - 2>/dev/null)
left=$(( ${exp:+$(date -j -u -f "%Y-%m-%dT%H:%M:%SZ" "$exp" +%s)} - $(date +%s) ))
if [[ -z "$exp" ]] || (( left < 2 * 86400 )); then
  osascript -e 'display notification "חבר את האייפון למק או לאותו Wi-Fi ופתח אותו — החידוש נכשל" with title "יאללה כרטיסים פג בקרוב"'
fi
exit 1
