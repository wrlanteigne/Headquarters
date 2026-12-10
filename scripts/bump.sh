#!/usr/bin/env bash
# Moves HQ to the next version number everywhere at once (index.html and sw.js).
set -euo pipefail
cd "$(dirname "$0")/.."
V=$(grep -o "hq-v[0-9]*" sw.js | grep -o "[0-9]*"); N=$((V+1))
sed -i -E "s/\?v=[0-9]+/?v=$N/g" index.html sw.js
sed -i "s/hq-v$V'/hq-v$N'/" sw.js
echo "hq-v$V -> hq-v$N"
