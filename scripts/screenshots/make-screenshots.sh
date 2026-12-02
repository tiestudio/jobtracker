#!/usr/bin/env bash
# Regenerates the Chrome Web Store images (store-assets/) and the website
# screenshots (site/assets/shot-*.webp, og-image.png) from the real built UI.
#
# How it works: the built extension pages are served locally with mock.js
# standing in for the chrome.* APIs (sample data, fictional companies), and
# compose.html frames them in a browser window. Headless Chrome takes the
# pictures. Needs Google Chrome, Python 3 and Pillow (pip install pillow).
#
# Usage: npm run build && scripts/screenshots/make-screenshots.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PORT="${PORT:-8765}"
WORK="$(mktemp -d)"
trap 'kill "${SERVER:-0}" 2>/dev/null || true; rm -rf "$WORK"' EXIT

cp -R "$ROOT/dist" "$WORK/app"
cp -R "$ROOT/site/assets" "$WORK/app/site-assets"
cp "$ROOT/scripts/screenshots/mock.js" "$ROOT/scripts/screenshots/compose.html" "$WORK/app/"
for f in "$WORK/app/src/sidepanel/index.html" "$WORK/app/src/dashboard/index.html"; do
  perl -0pi -e 's#<script type="module"#<script src="/mock.js"></script>\n  <script type="module"#' "$f"
done
mkdir -p "$WORK/out"

(cd "$WORK/app" && python3 -m http.server "$PORT" >/dev/null 2>&1) &
SERVER=$!
sleep 1

shot() { # name WxH url [scale]
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$WORK/profile" \
    --force-device-scale-factor="${4:-1}" --virtual-time-budget=5000 \
    --window-size="$2" --screenshot="$WORK/out/$1.png" "$3" 2>/dev/null
}
U="http://localhost:$PORT/compose.html"

i=1
for s in hero dashboard dup storage dark; do shot "store-$i-$s" 1280,800 "$U?scene=$s&mode=store"; i=$((i + 1)); done
for s in hero dashboard dup dark; do shot "site-$s" 1280,820 "$U?scene=$s&mode=site" 2; done
shot promo-small-440x280 440,280 "$U?mode=small"
shot promo-marquee-1400x560 1400,560 "$U?mode=marquee"
shot og-image 1200,630 "$U?mode=og"

mkdir -p "$ROOT/store-assets"
python3 - "$WORK/out" "$ROOT" <<'EOF'
import os, sys
from PIL import Image
out, root = sys.argv[1], sys.argv[2]
for f in sorted(os.listdir(out)):
    im = Image.open(os.path.join(out, f)).convert('RGB')  # store rejects alpha
    if f.startswith(('store-', 'promo-')):
        im.save(f'{root}/store-assets/{f}', optimize=True)
    elif f.startswith('site-'):
        im.save(f"{root}/site/assets/shot-{f[5:-4]}.webp", 'WEBP', quality=84, method=6)
    elif f == 'og-image.png':
        im.save(f'{root}/site/assets/og-image.png', optimize=True)
    print('wrote', f)
EOF
