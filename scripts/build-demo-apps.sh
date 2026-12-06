#!/usr/bin/env bash
# Rebuild the exact Doctor and Guardian demo bundles under hub/landing/demo/.
# The mock API lives in hub/landing/demo/mock/ and is not part of the app build.
set -euo pipefail

HUB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$HUB_DIR/.." && pwd)"
LANDING="$HUB_DIR/landing"

need() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "missing dependency: $1" >&2
    exit 1
  }
}
need npm
need npx
need python3

build_app() {
  local src="$1" base="$2" out="$3"
  if [ ! -d "$src/node_modules" ]; then
    echo "node_modules missing in $src; run npm ci there first" >&2
    exit 1
  fi
  echo "building $src -> $out"
  (
    cd "$src"
    npx --no-install vite build --base="$base" --outDir="$out" --emptyOutDir
  )
}

build_app "$REPO_DIR/doctor/frontend" "/demo/doctor/" "$LANDING/demo/doctor"
build_app "$REPO_DIR/guardian" "/demo/guardian/" "$LANDING/demo/guardian"

python3 - "$LANDING" <<'PY'
import pathlib
import re
import sys

landing = pathlib.Path(sys.argv[1])

# ── Doctor ──────────────────────────────────────────────────────────────────
doctor_index = landing / "demo" / "doctor" / "index.html"
html = doctor_index.read_text(encoding="utf-8")
html = re.sub(
    r"<script>\s*\(function \(\) \{.*?localStorage unavailable.*?\}\)\(\);\s*</script>",
    "",
    html,
    flags=re.S,
)
html = html.replace("<title>Doctor</title>", "<title>Doctor — Strata interactive demo</title>")
if 'name="robots"' not in html:
    html = html.replace(
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <meta name="robots" content="noindex, nofollow">',
    )
inject = (
    '    <script src="/demo/assets/demo-shell.js?v=2026-12-06a"></script>\n'
    '    <script src="/demo/mock/doctor-mock.js?v=2026-12-03h"></script>\n'
)
if "/demo/mock/doctor-mock.js" not in html:
    html = re.sub(r'(<script type="module")', inject + r'\1', html, count=1)
doctor_index.write_text(html, encoding="utf-8")

# The Doctor sidebar references /doctor.png at the site root. Inside the demo
# bundle the image lives under /demo/doctor/.
for asset in (landing / "demo" / "doctor").rglob("*.js"):
    text = asset.read_text(encoding="utf-8", errors="ignore")
    if '"/doctor.png"' in text:
        asset.write_text(text.replace('"/doctor.png"', '"/demo/doctor/doctor.png"'), encoding="utf-8")

# ── Guardian ────────────────────────────────────────────────────────────────
guardian_index = landing / "demo" / "guardian" / "index.html"
html = guardian_index.read_text(encoding="utf-8")
html = html.replace("<title>Guardian</title>", "<title>Guardian — Strata interactive demo</title>")
if 'name="robots"' not in html:
    html = html.replace(
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <meta name="robots" content="noindex, nofollow">',
    )
inject = (
    '  <script src="/demo/assets/demo-shell.js?v=2026-12-06a"></script>\n'
    '  <script src="/demo/mock/guardian-mock.js?v=2026-12-03h"></script>\n'
)
if "/demo/mock/guardian-mock.js" not in html:
    html = re.sub(r'(<script type="module")', inject + r'\1', html, count=1)
guardian_index.write_text(html, encoding="utf-8")

print("patched demo app entrypoints")
PY

echo "done: landing/demo/doctor and landing/demo/guardian"
