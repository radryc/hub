#!/usr/bin/env bash
# Rebuild the exact Agent demo bundle under hub/landing/demo/agent/.
# The demo mock API/socket lives in hub/landing/demo/mock/agent-mock.js and is
# injected before the product module so it never ships with the real app.
set -euo pipefail

HUB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$HUB_DIR/.." && pwd)"
LANDING="$HUB_DIR/landing"
SRC="$REPO_DIR/agent/frontend"
OUT="$LANDING/demo/agent"
BASE="/demo/agent/"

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

# Public files copied from the source tree may include Windows metadata.
find "$OUT" -name '*Zone.Identifier*' -delete

python3 - "$OUT" <<'PY'
import pathlib
import re
import sys

out = pathlib.Path(sys.argv[1])
index = out / "index.html"
html = index.read_text(encoding="utf-8")

# The product index bootstraps the theme with an inline script. The site's CSP
# allows only hashed inline scripts, and demo-shell.js already applies the
# theme, so drop the product inline bootstrap from the embedded build.
html = re.sub(
    r"\n    <script>\n      \(function \(\) \{.*?\n      \}\)\(\);\n    </script>",
    "",
    html,
    count=1,
    flags=re.S,
)

inject = (
    '    <script src="/demo/assets/demo-shell.js?v=2026-12-17d"></script>\n'
    '    <script src="/demo/mock/agent-mock.js?v=2026-12-17a"></script>\n'
)
marker = '    <script type="module" crossorigin src="/demo/agent/assets/'
if marker not in html:
    raise SystemExit("agent module script not found in built index.html")
html = html.replace(marker, inject + marker, 1)
index.write_text(html, encoding="utf-8")
print(f"patched {index}")

# Normalize local-lab/dev placeholder hostnames and provider examples in the
# built demo bundle so public sandbox assets never reference real third-party
# provider hosts or cluster-local DNS names.
for js in out.rglob("*.js"):
    text = js.read_text(encoding="utf-8", errors="ignore")
    original = text
    text = text.replace("http://authentik.authentik.svc.cluster.local:9000", "https://auth.example.com")
    text = text.replace("authentik.authentik.svc.cluster.local", "auth.example.com")
    text = text.replace("api.deepseek.com", "api.example.com")
    text = text.replace("deepseek-chat", "demo-model")
    text = text.replace("deepseek", "example")
    if text != original:
        js.write_text(text, encoding="utf-8")
        print(f"normalized demo placeholders in {js}")
PY
