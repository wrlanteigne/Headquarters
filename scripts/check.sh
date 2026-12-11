#!/usr/bin/env bash
# Checks to run before every release (the GitHub Action runs the same ones on every push).
set -euo pipefail
cd "$(dirname "$0")/.."

# 1. Every script parses
for f in *.js tests/*.js; do node --check "$f"; done

# 2. One version number everywhere, so a release can't ship half old and half new
V=$(grep -o "hq-v[0-9]*" sw.js | grep -o "[0-9]*")
BAD=$(grep -oh "?v=[0-9]*" index.html sw.js | sort -u | grep -v "^?v=$V$" || true)
if [ -n "$BAD" ]; then echo "Version mismatch: sw.js says hq-v$V but found $BAD"; exit 1; fi

# 3. Every file the page loads is in the offline list in sw.js
MISSING=""
for f in $(grep -o '\(src\|href\)="[^"]*?v=[0-9]*"' index.html | sed 's/.*="//; s/"$//' | grep -v '^icons/'); do
  grep -qF "'$f'" sw.js || MISSING="$MISSING $f"
done
if [ -n "$MISSING" ]; then echo "Missing from the offline list in sw.js:$MISSING"; exit 1; fi

# 4. Nothing loads code from another site without a fixed version
if grep -n '<script[^>]*src="https\?://' index.html | grep -v 'integrity='; then echo "A script is loaded from another site with no integrity check"; exit 1; fi

# 5. Money maths
node tests/calc.test.js
node tests/vault.check.mjs
node scripts/csp.mjs

echo "All checks passed (hq-v$V)"
