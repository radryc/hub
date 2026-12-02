#!/usr/bin/env bash
# Publish the static landing site to Cloudflare Pages.
#
# Test counts shown on the pages are generated from the latest coverage
# snapshot first, so a deploy can never ship a stale "N tests" figure.
set -euo pipefail

cd "$(dirname "$0")/.."

python3 scripts/sync_test_counts.py

exec npx --yes wrangler pages deploy landing --project-name stratasre "$@"
