#!/usr/bin/env python3
"""Sync the test counts shown in landing/ with landing/coverage/data.json.

The landing pages are static, so the numbers are written into the HTML at
publish time instead of being fetched at runtime. This script rewrites the
per-repository counts and the site-wide total so a coverage snapshot refresh
never leaves the published pages behind.

Usage:
  python3 scripts/sync_test_counts.py
  python3 scripts/sync_test_counts.py --check   # exit 1 when the HTML is stale
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "landing" / "coverage" / "data.json"
LANDING = ROOT / "landing"
STRATASRE = ROOT / "stratasre"
HTML_FILES = (
    sorted(LANDING.glob("*.html"))
    + sorted(LANDING.glob("*/index.html"))
    + (sorted(STRATASRE.glob("*.html")) + sorted(STRATASRE.glob("*/index.html")) if STRATASRE.exists() else [])
)

# Module name in data.json -> labels used as anchors in the HTML.
MODULE_LABELS = {
    "monofs": ["MonoFS", "monofs"],
    "guardian": ["Guardian", "guardian"],
    "doctor": ["Doctor", "doctor"],
    "agent": ["Agent &amp; Nightwatch", "Agent", "agent"],
    "lb": ["LB-Edge", "lb"],
    "kvs": ["kvs"],
    "sqlagregator": ["sqlagregator"],
    "cfg": ["cfg"],
    "k8s-top": ["k8s-top"],
    "packager": ["packager"],
    "prefetcher": ["prefetcher"],
    "tlsx": ["tlsx"],
    "compressor": ["compressor"],
    "kestrel": ["Kestrel", "kestrel"],
    "sse": ["sse"],
}


def fmt(value: int) -> str:
    return f"{value:,}"


def load_data() -> tuple[dict[str, int], int]:
    if not DATA.exists():
        sys.exit(f"missing coverage snapshot: {DATA}")
    data = json.loads(DATA.read_text(encoding="utf-8"))
    modules = {
        module["name"]: int(module.get("tests") or 0)
        for module in data.get("modules", [])
        if module.get("tests") is not None
    }
    total = int((data.get("totals", {}).get("tests", {}) or {}).get("count") or sum(modules.values()))
    return modules, total


def sync(html: str, modules: dict[str, int], total: int) -> str:
    # 1. Repository cards on the systems page:
    #    <span class="repo-name">X</span> ... <span class="repo-loc">N tests</span>
    for name, labels in MODULE_LABELS.items():
        if name not in modules:
            continue
        count = fmt(modules[name])
        for label in labels:
            anchor = re.escape(label)
            pattern = re.compile(
                rf'(<span class="repo-name">{anchor}</span>.*?<span class="repo-loc">)([\d,]+)( tests</span>)',
                re.S,
            )
            html = pattern.sub(rf"\g<1>{count}\g<3>", html)

    # 2. Homepage layer tags: "<h3>Agent</h3><span class="layer-tag">… · 297 tests</span>".
    for name, labels in MODULE_LABELS.items():
        if name not in modules:
            continue
        count = fmt(modules[name])
        for label in labels:
            anchor = re.escape(label)
            pattern = re.compile(
                rf'(<h3>{anchor}</h3><span class="layer-tag">[^<]*· )([\d,]+)( tests)'
            )
            html = pattern.sub(rf"\g<1>{count}\g<3>", html)

    # 3. Deep-dive kickers such as "01 · MonoFS (1,901 tests)".
    for name, labels in MODULE_LABELS.items():
        if name not in modules:
            continue
        count = fmt(modules[name])
        for label in labels:
            pattern = re.compile(rf"({re.escape(label)}[^<]{{0,60}}?\()([\d,]+)( tests\))")
            html = pattern.sub(rf"\g<1>{count}\g<3>", html)

    # 4. Site-wide totals: "5,371 tests", "5,371 Tests" and the stat blocks
    #    ("<b>5,371</b> tests", "<span class="metric-val">5,371</span>" + Tests label).
    #    Per-module counts are already correct after steps 1-3; only replace
    #    numbers that are not one of those module counts (the published total is
    #    always the largest figure on the page).
    module_values = set(modules.values())

    def total_or_original(match: re.Match[str]) -> str:
        raw = match.group(2) if match.lastindex and match.lastindex >= 2 else match.group(1)
        try:
            value = int(raw.replace(",", ""))
        except ValueError:
            return match.group(0)
        if value in module_values or value < 1000:
            return match.group(0)
        return match.group(0).replace(raw, fmt(total), 1)

    html = re.sub(
        r"(\d{1,3}(?:,\d{3})+|\d{3,})(?= [Tt]ests?\b)",
        total_or_original,
        html,
    )
    html = re.sub(
        r"(<b>)([\d,]+)(</b>\s*[Tt]ests?\b)",
        total_or_original,
        html,
    )
    html = re.sub(
        r'(<b>)([\d,]+)(</b>\s*<span[^>]*>\s*Tests)',
        total_or_original,
        html,
    )
    html = re.sub(
        r'(<span class="metric-val">)([\d,]+)(</span>\s*<span class="metric-label">Tests</span>)',
        total_or_original,
        html,
    )
    return html


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail when files are out of date")
    args = parser.parse_args()

    modules, total = load_data()
    stale = []
    for path in HTML_FILES:
        original = path.read_text(encoding="utf-8")
        updated = sync(original, modules, total)
        if updated == original:
            continue
        stale.append(path)
        if not args.check:
            path.write_text(updated, encoding="utf-8")

    if args.check and stale:
        for path in stale:
            print(f"stale: {path.relative_to(ROOT)}", file=sys.stderr)
        return 1
    for path in stale:
        print(f"updated: {path.relative_to(ROOT)}")
    if not stale:
        print(f"test counts already in sync ({fmt(total)} tests)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
