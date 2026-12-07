#!/usr/bin/env bash
# Build the store-image harness and screenshot every scene with headless Chrome.
# Output: store/images/*.png (1280x800 screenshots, 440x280 promo tile).
set -euo pipefail
cd "$(dirname "$0")/.."

npx vite build --config store/preview/vite.config.ts --logLevel warn

PORT=8799
(cd store/preview/dist && python3 -m http.server "$PORT" >/dev/null 2>&1) &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true; rm -rf "$PROFILE"' EXIT
PROFILE=$(mktemp -d)
sleep 1

shoot() { # scene width height file
  google-chrome --headless=new --disable-gpu --no-first-run --hide-scrollbars \
    --user-data-dir="$PROFILE" --window-size="$2,$3" --virtual-time-budget=3000 \
    --screenshot="store/images/$4" "http://localhost:$PORT/index.html?scene=$1" >/dev/null 2>&1
  echo "store/images/$4"
}

shoot docs 1280 800 1-docs.png
shoot gmail 1280 800 2-email.png
shoot web 1280 800 3-web.png
shoot done 1280 800 4-done.png
shoot tile 440 280 promo-tile-440x280.png
