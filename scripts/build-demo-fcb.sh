#!/usr/bin/env bash
# Rebuild the exact FCB (fcm-bridge) on-call console demo under
# hub/landing/demo/fcb/. The mock API/socket lives in
# hub/landing/demo/mock/fcb-mock.js and is injected before the product script so
# it never ships with the real app.
set -euo pipefail

HUB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$HUB_DIR/.." && pwd)"
LANDING="$HUB_DIR/landing"
SRC="$REPO_DIR/notfify/fcm-bridge"
OUT="$LANDING/demo/fcb"

need() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "missing dependency: $1" >&2
    exit 1
  }
}
need python3

if [ ! -f "$SRC/ui.go" ] || [ ! -f "$SRC/tokens.css" ]; then
  echo "missing FCB source under $SRC (ui.go + tokens.css)" >&2
  exit 1
fi

mkdir -p "$OUT"
echo "generating $SRC -> $OUT"

python3 - "$SRC" "$OUT" <<'PY'
import pathlib
import re
import sys

src = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])

ui_go = (src / "ui.go").read_text(encoding="utf-8")
match = re.search(r"const oncallUIHTML = `(.*)`\n", ui_go, re.S)
if not match:
    raise SystemExit("oncallUIHTML constant not found in ui.go")

html = match.group(1)
tokens = (src / "tokens.css").read_text(encoding="utf-8")
html = html.replace("<!-- STRATA_TOKENS -->", "<style>\n" + tokens + "\n</style>", 1)

html = html.replace(
    '<html lang="en">',
    '<html lang="en" data-theme="midnight" data-theme-preference="system">',
    1,
)
html = html.replace(
    "<title>Doctor On-Call Console</title>",
    "<title>FCB On-Call Console — Strata interactive demo</title>",
    1,
)
if 'name="robots"' not in html:
    html = html.replace(
        '<meta name="viewport" content="width=device-width, initial-scale=1" />',
        '<meta name="viewport" content="width=device-width, initial-scale=1" />\n'
        '<meta name="robots" content="noindex, nofollow" />\n'
        '<meta name="description" content="Strata interactive sandbox demo of FCB (fcm-bridge), Doctor&#39;s Android push delivery backend and on-call console, running against in-browser mock fixtures." />',
        1,
    )

font_css = """<style>
@font-face {
  font-family: "Manrope";
  src: url("/assets/fonts/manrope-latin.woff2") format("woff2");
  font-style: normal;
  font-weight: 400 800;
  font-display: swap;
}
@font-face {
  font-family: "Space Grotesk";
  src: url("/assets/fonts/space-grotesk-latin.woff2") format("woff2");
  font-style: normal;
  font-weight: 500 700;
  font-display: swap;
}
@font-face {
  font-family: "JetBrains Mono";
  src: url("/assets/fonts/jetbrains-mono-latin.woff2") format("woff2");
  font-style: normal;
  font-weight: 400 600;
  font-display: swap;
}
</style>
"""
if 'font-family: "Manrope"' not in html:
    html = html.replace("</head>", font_css + "</head>", 1)

script_match = re.search(r"\n<script>\n(\(function\(\) \{.*?\}\)\(\);)\n</script>\n</body>", html, re.S)
if not script_match:
    raise SystemExit("inline product script not found in oncall UI")

app_js = script_match.group(1)

# Keep the console's own theme picker interoperable with demo-shell.js while
# preserving the exact product theme behaviour.
needle = "    document.documentElement.dataset.theme = resolved;\n"
if needle not in app_js:
    raise SystemExit("theme hook not found in FCB app script")
app_js = app_js.replace(
    needle,
    needle + '    document.documentElement.dataset.themePreference = next;\n',
    1,
)

old_listener = '''    $("theme-select").addEventListener("change", (event) => {
      localStorage.setItem(THEME_KEY, event.target.value);
      applyTheme(event.target.value);
    });'''
new_listener = '''    $("theme-select").addEventListener("change", (event) => {
      localStorage.setItem(THEME_KEY, event.target.value);
      applyTheme(event.target.value);
      try {
        window.dispatchEvent(new CustomEvent("strata:themechange", {
          detail: {
            preference: event.target.value,
            resolved: document.documentElement.dataset.theme,
            source: "product"
          }
        }));
      } catch (_) {}
    });'''
if old_listener not in app_js:
    raise SystemExit("theme picker listener not found in FCB app script")
app_js = app_js.replace(old_listener, new_listener, 1)

message_listener = '''  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.type !== "strata-demo-theme" || !THEMES.includes(data.theme)) return;
    try { localStorage.setItem(THEME_KEY, data.theme); } catch (_) {}
    applyTheme(data.theme);
  });

'''
marker = "  const VIEWS = {"
if message_listener not in app_js:
    if marker not in app_js:
        raise SystemExit("VIEWS marker not found in FCB app script")
    app_js = app_js.replace(marker, message_listener + marker, 1)

(out / "app.js").write_text(app_js + "\n", encoding="utf-8")

inject = (
    '    <script src="/demo/assets/demo-shell.js?v=2026-12-17b"></script>\n'
    '    <script src="/demo/mock/fcb-mock.js?v=2026-12-17b"></script>\n'
    '    <script src="/demo/fcb/app.js?v=2026-12-17b"></script>\n'
)
replacement = "\n" + inject + "</body>"
html = html[:script_match.start()] + replacement + html[script_match.end():]

index = out / "index.html"
index.write_text(html, encoding="utf-8")
print(f"wrote {index} and {out / 'app.js'}")
PY
