#!/usr/bin/env bash
# Publish the two separate static sites to Cloudflare Pages:
#   - stratasre/  -> project "stratasre"  (stratasre.com  — business/executive)
#   - landing/    -> project "sretoolhub" (sretoolhub.com — technical hub)
#
# Usage:
#   ./scripts/publish.sh                  # deploy both sites
#   ./scripts/publish.sh --site stratasre
#   ./scripts/publish.sh --site sretoolhub
#   PAGES_BRANCH=preview ./scripts/publish.sh --site stratasre
set -euo pipefail

cd "$(dirname "$0")/.."

SITE="all"
EXTRA_ARGS=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --site)
      SITE="${2:-}"
      shift 2
      ;;
    *)
      EXTRA_ARGS+=("$1")
      shift
      ;;
  esac
done

BRANCH="${PAGES_BRANCH:-main}"

python3 scripts/sync_test_counts.py
python3 scripts/sync_shared_assets.py

if [[ "$SITE" == "all" || "$SITE" == "stratasre" ]]; then
  echo "Deploying stratasre/ -> Cloudflare Pages project 'stratasre' (branch: $BRANCH)..."
  npx --yes wrangler pages deploy stratasre \
    --project-name stratasre \
    --branch "$BRANCH" \
    "${EXTRA_ARGS[@]}"
fi

if [[ "$SITE" == "all" || "$SITE" == "sretoolhub" ]]; then
  echo "Deploying landing/ -> Cloudflare Pages project 'sretoolhub' (branch: $BRANCH)..."
  npx --yes wrangler pages deploy landing \
    --project-name sretoolhub \
    --branch "$BRANCH" \
    "${EXTRA_ARGS[@]}"
fi
