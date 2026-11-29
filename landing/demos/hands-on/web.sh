#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
keep=$(mktemp -d)
cp -r landing/demo/data landing/demo/lib "$keep/"
VITE_RECAPP_STATIC=1 VITE_RECAPP_PRODUCT=/product node node_modules/vite/bin/vite.js build web --logLevel error
cp -r "$keep/data" "$keep/lib" landing/demo/
rm -rf "$keep"
