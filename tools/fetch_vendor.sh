#!/usr/bin/env bash
# Downloads the Firebase compat SDK (same version the old site used) into vendor/, so the app opens without a CDN.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p vendor
for f in app auth firestore app-check functions; do
  curl -fsSL -o "vendor/firebase-$f-compat.js" "https://www.gstatic.com/firebasejs/10.12.2/firebase-$f-compat.js"
done
ls -la vendor
