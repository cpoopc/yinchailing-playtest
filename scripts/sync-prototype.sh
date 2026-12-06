#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 || ! -f "$1/index.html" || ! -f "$1/style.css" || ! -f "$1/js/main.js" || ! -d "$1/assets" ]]; then
  echo "Usage: bash scripts/sync-prototype.sh /path/to/yinchailing/prototype" >&2
  exit 1
fi

source_dir="$(cd -- "$1" && pwd -P)"
repo_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)"
site_dir="$repo_dir/site"

if [[ -L "$site_dir" || "$source_dir" == "$site_dir" || "$source_dir" == "$site_dir/"* ]]; then
  echo "The prototype and publication directories must be separate." >&2
  exit 1
fi

mkdir -p -- "$site_dir"
rsync -r --delete --delete-excluded \
  --exclude='.*' \
  --exclude='/js/dev.js' \
  --exclude='/js/dev/***' \
  --include='/index.html' \
  --include='/tokens.css' \
  --include='/style.css' \
  --include='/meta.css' \
  --include='/js/' \
  --include='/js/**/' \
  --include='/js/**.js' \
  --include='/assets/***' \
  --exclude='*' \
  "$source_dir/" "$site_dir/"
