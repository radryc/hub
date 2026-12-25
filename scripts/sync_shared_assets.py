#!/usr/bin/env python3
"""Sync shared static brand/UI assets from landing/assets/ into stratasre/assets/.

Keeps stratasre/ (the executive/business site) completely self-contained for
independent deployment to Cloudflare Pages while avoiding manual asset drift
against the technical hub in landing/.

Usage:
  python3 scripts/sync_shared_assets.py
  python3 scripts/sync_shared_assets.py --check   # exit 1 if any file differs
"""

from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "landing" / "assets"
DST = ROOT / "stratasre" / "assets"

SHARED_FILES = [
    "fonts/manrope-latin.woff2",
    "fonts/space-grotesk-latin.woff2",
    "fonts/jetbrains-mono-latin.woff2",
    "favicon.svg",
    "icon-180.png",
    "og.png",
    "bg-strata-dark.webp",
    "bg-strata-light.webp",
    "screens/doctor.webp",
    "screens/guardian.webp",
    "screens/agent.webp",
    "screens/kestrel.webp",
    "screens/lbedge.webp",
    "screens/fcb.svg",
    "screens/grafana.webp",
    "tokens.css",
    "style.css",
    "app.js",
]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail when assets are out of sync")
    args = parser.parse_args()

    out_of_sync: list[str] = []
    for rel in SHARED_FILES:
        src_path = SRC / rel
        dst_path = DST / rel
        if not src_path.exists():
            sys.exit(f"missing source asset: {src_path}")

        if dst_path.exists() and dst_path.read_bytes() == src_path.read_bytes():
            continue

        out_of_sync.append(rel)
        if not args.check:
            dst_path.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src_path, dst_path)

    if args.check and out_of_sync:
        for rel in out_of_sync:
            print(f"out of sync: stratasre/assets/{rel}", file=sys.stderr)
        return 1

    if out_of_sync:
        for rel in out_of_sync:
            print(f"synced: stratasre/assets/{rel}")
    else:
        print(f"shared assets already in sync ({len(SHARED_FILES)} files)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
