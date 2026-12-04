#!/usr/bin/env bash
# Build the zip for extensions.gnome.org (upload at https://extensions.gnome.org/upload/).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
gnome-extensions pack --force --out-dir=dist \
    --extra-source=icons --extra-source=LICENSE --extra-source=slim.mjs .
ls -l dist/*.shell-extension.zip
