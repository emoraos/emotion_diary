#!/usr/bin/env bash
set -euo pipefail
CDPATH= cd -- "$(dirname "$0")/.."

target=${1:-api}
case "$target" in
    api|android|ios) ;;
    *) echo "Usage: bash scripts/start.sh [api|android|ios]" >&2; exit 2 ;;
esac
if [[ ! -d node_modules || ( "$target" != api && ! -d mobile/node_modules ) ]]; then
    echo "Run bash scripts/setup.sh first." >&2
    exit 1
fi

# Passing a task reuses the selected Node.js runtime without reinstalling packages.
exec bash scripts/setup.sh "$target"
