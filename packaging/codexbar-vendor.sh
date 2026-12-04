#!/usr/bin/env bash
# Make the two source tarballs for codexbar-cli.spec: upstream's tag archive, and the
# SwiftPM dependencies resolved from its Package.resolved (COPR/mock builds are offline).
# Usage: packaging/codexbar-vendor.sh <version> <out-dir>   (needs swift and git)
set -euo pipefail
ver=${1:?version, e.g. 0.85.0}
out=$(realpath "${2:?output dir}")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

curl -fsSL "https://github.com/steipete/CodexBar/archive/v$ver/CodexBar-$ver.tar.gz" -o "$out/CodexBar-$ver.tar.gz"
tar -xzf "$out/CodexBar-$ver.tar.gz" -C "$work"
cd "$work/CodexBar-$ver"
swift package resolve
# Checkouts + workspace state are all `swift build --disable-automatic-resolution` needs;
# drop git metadata and the macOS-only Sparkle binary to keep the tarball small.
rm -rf .build/repositories .build/checkouts/*/.git
tar --sort=name --owner=0 --group=0 --mtime=@0 -czf "$out/CodexBar-$ver-vendor.tar.gz" \
    .build/checkouts .build/artifacts .build/workspace-state.json
ls -lh "$out"/CodexBar-"$ver"*.tar.gz
