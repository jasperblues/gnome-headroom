# find-debuginfo can't parse Swift's DWARF (.debug_names, module-cache DWO units).
%global debug_package %{nil}

Name:           codexbar-cli
Version:        0.85.0
Release:        1%{?dist}
Summary:        Command-line AI usage and rate-limit monitor
License:        MIT
URL:            https://github.com/steipete/CodexBar
Source0:        %{url}/archive/v%{version}/CodexBar-%{version}.tar.gz
# Made by codexbar-vendor.sh: the SwiftPM dependencies pinned in Package.resolved.
Source1:        CodexBar-%{version}-vendor.tar.gz
ExclusiveArch:  x86_64 aarch64

BuildRequires:  swift-lang
BuildRequires:  sqlite-devel
BuildRequires:  git-core
# Vendored SwiftPM packages, statically linked into the binary.
Provides:       bundled(swift-commander)
Provides:       bundled(swift-crypto)
Provides:       bundled(swift-asn1)
Provides:       bundled(swift-log)
Provides:       bundled(sweetcookiekit)
Provides:       bundled(quickjs)

%description
The CodexBar CLI reports usage, plan rate-limit windows and costs for AI coding
providers such as Claude, Codex and Gemini, as text or JSON.

%prep
%autosetup -n CodexBar-%{version}
tar -xzf %{SOURCE1}

%build
# rpmbuild exports CC=gcc and gcc-flavoured flags; SwiftPM needs its bundled clang.
unset CC CXX CFLAGS CXXFLAGS LDFLAGS
# Fedora's Swift is built with SIL verification on, which trips over
# CostUsageJsonl.scanBounded in 6.3.2. Upstream release toolchains skip that check.
# The Swift runtime lives in %{_libdir}, so no RPATHs either.
swift build -c release --product CodexBarCLI --disable-automatic-resolution \
    -j %{_smp_build_ncpus} \
    -Xswiftc -Xfrontend -Xswiftc -sil-verify-none \
    --disable-local-rpath -Xswiftc -no-toolchain-stdlib-rpath

%install
bin=$(swift build -c release --product CodexBarCLI --show-bin-path)
dest=%{buildroot}%{_libexecdir}/codexbar
install -d $dest %{buildroot}%{_bindir}
install -m 0755 $bin/CodexBarCLI $dest/codexbar
cp -a $bin/*.resources $dest/
echo %{version} > $dest/VERSION
ln -s ../libexec/codexbar/codexbar %{buildroot}%{_bindir}/codexbar

%check
%{buildroot}%{_bindir}/codexbar --version | grep -F %{version}

%files
%license LICENSE
%doc README.md CHANGELOG.md
%{_bindir}/codexbar
%{_libexecdir}/codexbar/

%changelog
* Tue Nov 24 2026 Jasper Blues - 0.85.0-1
- Initial package
