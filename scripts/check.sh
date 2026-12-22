#!/bin/bash
# All checks before a push, cheapest first; stops at the first failure. docs/testing.md
#   npm run check        everything
#   npm run test:unit    unit tests only
cd "$(git rev-parse --show-toplevel)" || exit 1
export NVM_DIR="$HOME/.nvm"; if [ -s "$NVM_DIR/nvm.sh" ]; then . "$NVM_DIR/nvm.sh" >/dev/null; nvm use 24 >/dev/null; fi
node -e 'process.exit(+process.versions.node.split(".")[0] >= 22 ? 0 : 1)' || { echo "needs Node 22 or newer, have $(node -v)"; exit 1; }
set -eo pipefail
unit() { for t in tests/unit/*.test.ts; do echo "· $t"; npx tsx "$t" >/tmp/yc-unit.log 2>&1 || { cat /tmp/yc-unit.log; echo "FAILED $t"; exit 1; }; done; }
if [ "$1" = unit ]; then unit; exit 0; fi
STAMP="$(git rev-parse --git-dir)/check-passed"
TREE="$(git rev-parse 'HEAD^{tree}')"
clean() { git diff --quiet HEAD -- . ':!.gitignore'; }
# This exact tree already passed (npm run check before git push)
if [ "$1" = hook ] && clean && [ "$(cat "$STAMP" 2>/dev/null)" = "$TREE" ]; then echo "checks already passed for this commit"; exit 0; fi
echo "1/4 types";      npx tsc --noEmit
echo "2/4 unit";       unit
echo "3/4 e2e";        node mobile/build.mjs --web; npx playwright test --reporter=line
echo "4/4 build";      npm run build
if clean && [ "$TREE" = "$(git rev-parse 'HEAD^{tree}')" ]; then echo "$TREE" > "$STAMP"; fi
echo "all checks passed"
