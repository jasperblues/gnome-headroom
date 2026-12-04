%global uuid headroom@jasperblues.github.io

Name:           gnome-shell-extension-headroom
Version:        1.0
Release:        1%{?dist}
Summary:        AI plan limits and daily token usage in the GNOME top bar
License:        MIT
URL:            https://github.com/jasperblues/gnome-headroom
Source0:        %{url}/archive/v%{version}/gnome-headroom-%{version}.tar.gz
BuildArch:      noarch

BuildRequires:  glib2
Requires:       gnome-shell >= 50
# Data sources. Headroom shows install hints when either is missing.
Recommends:     codexbar-cli
Recommends:     nodejs-npm

%description
Headroom is a GNOME Shell extension that shows how much of your AI plan's
rate-limit windows you have left (via the CodexBar CLI) and today's token
usage (via ccusage) in the top bar.

%prep
%autosetup -n gnome-headroom-%{version}

%build
# Nothing to build.

%install
dest=%{buildroot}%{_datadir}/gnome-shell/extensions/%{uuid}
install -d $dest/icons
install -m 0644 metadata.json extension.js stylesheet.css slim.mjs $dest/
install -m 0644 icons/*.svg $dest/icons/
install -Dm 0644 schemas/org.gnome.shell.extensions.headroom.gschema.xml \
    %{buildroot}%{_datadir}/glib-2.0/schemas/org.gnome.shell.extensions.headroom.gschema.xml

%check
glib-compile-schemas --strict --dry-run schemas

%files
%license LICENSE
%doc README.md
%{_datadir}/gnome-shell/extensions/%{uuid}/
%{_datadir}/glib-2.0/schemas/org.gnome.shell.extensions.headroom.gschema.xml

%changelog
* Tue Nov 24 2026 Jasper Blues - 1.0-1
- Initial package
