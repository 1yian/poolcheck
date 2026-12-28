#!/bin/bash
set -e
cd "$(dirname "$0")"
npx tsc --noEmit
npx vite build
d=$(mktemp -d)
cp -R dist/. "$d"
touch "$d/.nojekyll"
git -C "$d" init -q -b gh-pages
git -C "$d" add -A
git -C "$d" -c commit.gpgsign=false commit -qm "Publish $(git rev-parse --short HEAD)"
git -C "$d" push -qf https://github.com/1yian/poolcheck.git gh-pages
