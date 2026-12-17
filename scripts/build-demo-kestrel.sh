#!/usr/bin/env bash
# Rebuild the exact Kestrel demo bundle under hub/landing/demo/kestrel/.
# The mock API/socket lives in hub/landing/demo/mock/kestrel-mock.js and is
# injected before the product module so it never ships with the real app.
set -euo pipefail

HUB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$HUB_DIR/.." && pwd)"
LANDING="$HUB_DIR/landing"
SRC="$REPO_DIR/kestrel/web"
OUT="$LANDING/demo/kestrel"
BASE="/demo/kestrel/"

need() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "missing dependency: $1" >&2
    exit 1
  }
}
need npm
need npx
need python3

if [ ! -d "$SRC/node_modules" ]; then
  echo "node_modules missing in $SRC; run npm ci there first" >&2
  exit 1
fi

echo "building $SRC -> $OUT"
(
  cd "$SRC"
  npx --no-install vite build --base="$BASE" --outDir="$OUT" --emptyOutDir
)

python3 - "$OUT" <<'PY'
import pathlib
import sys

out = pathlib.Path(sys.argv[1])
index = out / "index.html"
html = index.read_text(encoding="utf-8")
html = html.replace("<title>Kestrel</title>", "<title>Kestrel — Strata interactive demo</title>")
if 'name="robots"' not in html:
    html = html.replace('<meta name="color-scheme" content="dark" />', '<meta name="color-scheme" content="dark" />\n    <meta name="robots" content="noindex, nofollow" />')
inject = (
    '    <script src="/demo/assets/demo-shell.js?v=2026-12-17d"></script>\n'
    '    <script src="/demo/mock/kestrel-mock.js?v=2026-12-17a"></script>\n'
)
marker = '    <script type="module" crossorigin src="/demo/kestrel/assets/'
if inject not in html:
    if marker not in html:
        raise SystemExit("kestrel module script not found in built index.html")
    html = html.replace(marker, inject + marker, 1)
index.write_text(html, encoding="utf-8")
print(f"patched {index}")
PY
