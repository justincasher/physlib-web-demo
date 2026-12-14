#!/usr/bin/env bash
# Brings the generated data into the site: the `data` branch laid over pipeline/data (the
# hand-written content), run through scripts/import-data.mjs into src/data and public/data,
# plus the monthly-update PDFs and the import graph, whose overview drawings are then redrawn.
#   pnpm refresh-data              # fetches origin/data
#   scripts/refresh-data.sh <dir>  # a checkout of the data branch (deploy.yml)
set -euo pipefail
cd "$(dirname "$0")/.."
tree=$(mktemp -d)
trap 'rm -rf "$tree"' EXIT
if [ $# -ge 1 ]; then
  cp -R "$1/data" "$1/public" "$tree/"
else
  git fetch -q origin data
  git archive origin/data data public | tar -x -C "$tree"
fi
cp -R pipeline/data/. "$tree/data/"
node scripts/import-data.mjs "$tree"
cp "$tree"/public/monthly-updates/*.pdf public/monthly-updates/
cp "$tree/public/my_graph.dot" public/my_graph.dot
node scripts/build-overviews.mjs
