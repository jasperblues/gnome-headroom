# Packaging

## extensions.gnome.org

```sh
tools/pack.sh          # → dist/headroom@jasperblues.github.io.shell-extension.zip
```

Upload the zip at <https://extensions.gnome.org/upload/>. Bump nothing: EGO assigns its own
version number on each upload; `version-name` in metadata.json is the human-facing one.

## Fedora COPR

Two packages, both in this directory:

| Spec | What | Notes |
|------|------|-------|
| `gnome-shell-extension-headroom.spec` | the extension, noarch | Builds from the `v<version>` tag archive on GitHub. `Recommends` both data sources. |
| `codexbar-cli.spec` | steipete's CodexBar CLI, built from source with Fedora's `swift-lang` | Needs a vendored-dependency tarball (COPR builds are offline). |

### Building the SRPMs

```sh
# Extension: tag first, the spec's Source0 is the GitHub tag archive.
git tag v1.0 && git push origin v1.0
spectool -g -R packaging/gnome-shell-extension-headroom.spec
rpmbuild -bs packaging/gnome-shell-extension-headroom.spec

# CodexBar: fetch upstream + vendor SwiftPM dependencies (needs swift-lang + network).
packaging/codexbar-vendor.sh 0.85.0 ~/rpmbuild/SOURCES
rpmbuild -bs packaging/codexbar-cli.spec
```

No Swift on the host? Run the vendor script in a `fedora:45` container with `swift-lang
sqlite-devel git-core` installed; that's how the specs were tested.

### Uploading

```sh
copr-cli create headroom --chroot fedora-45-x86_64 --chroot fedora-45-aarch64 \
    --chroot fedora-rawhide-x86_64 --chroot fedora-rawhide-aarch64
copr-cli build headroom ~/rpmbuild/SRPMS/codexbar-cli-*.src.rpm
copr-cli build headroom ~/rpmbuild/SRPMS/gnome-shell-extension-headroom-*.src.rpm
```

Users then:

```sh
sudo dnf copr enable jasperblues/headroom
sudo dnf install gnome-shell-extension-headroom codexbar-cli
```

ccusage isn't packaged: it's an npm CLI, and `npm i -g ccusage` is the sane route.

### Swift quirk

Fedora's Swift 6.3.2 has SIL verification switched on, and it rejects
`CostUsageJsonl.scanBounded` during optimisation. Upstream release toolchains don't run that
check, so the spec passes `-sil-verify-none`. The resulting binary's `codexbar cost` output
was diffed against upstream's release build over 30 days of logs: identical. Drop the flag
once Fedora ships a Swift that builds CodexBar cleanly.
