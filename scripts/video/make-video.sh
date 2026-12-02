#!/usr/bin/env bash
# Renders the Job Tracker explainer video from the real built UI.
#
# How it works: like scripts/screenshots, the built extension pages are served
# locally with mock-video.js standing in for the chrome.* APIs (fictional
# sample data). video.html animates the scenes around them and render.mjs
# steps through it frame by frame on a virtual clock, so every run gives the
# same video. Needs Google Chrome, Node.js and ffmpeg (brew install ffmpeg).
#
# Usage:
#   npm run build && scripts/video/make-video.sh [OUT_DIR] [--stills 5,30]
#   PREVIEW=1 scripts/video/make-video.sh   # serve only, open the printed URL
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
OUT="${1:-$HOME/Documents/job-tracker-video}"
shift || true
PORT="${PORT:-8766}"
WORK="$(mktemp -d)"
trap 'kill "${SERVER:-0}" 2>/dev/null || true; rm -rf "$WORK"' EXIT

cp -R "$ROOT/dist" "$WORK/app"
mkdir -p "$WORK/app/site-assets"
cp "$ROOT/site/assets/logo-dark.png" "$ROOT/site/assets/logo.png" "$WORK/app/site-assets/"
cp "$HERE/video.html" "$HERE/timeline.js" "$HERE/captions.js" "$HERE/mock-video.js" "$WORK/app/"
for f in "$WORK/app/src/sidepanel/index.html" "$WORK/app/src/dashboard/index.html"; do
  perl -0pi -e 's#<script type="module"#<script src="/mock-video.js"></script>\n  <script type="module"#' "$f"
done

(cd "$WORK/app" && python3 -m http.server "$PORT" >/dev/null 2>&1) &
SERVER=$!
sleep 1

if [ -n "${PREVIEW:-}" ]; then
  echo "Preview: http://localhost:$PORT/video.html?captions=1  (Ctrl-C to stop)"
  wait "$SERVER"
fi

# puppeteer-core drives the installed Chrome; keep it out of the project's dependencies.
if [ -z "${PUPPETEER:-}" ]; then
  npm install --silent --no-save --prefix "$WORK/tools" puppeteer-core >/dev/null
  PUPPETEER="$WORK/tools/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
fi
PUPPETEER="$PUPPETEER" node "$HERE/render.mjs" --url "http://localhost:$PORT/video.html" --out "$OUT" "$@"
