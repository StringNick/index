#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export HOME=$tmp/home PATH="$tmp:$PATH" SHELL=/bin/bash ZROWUI_NO_BLOOD=1
unset ZROWUI_HOME ZROWUI_ARCHIVE ZROWUI_NO_PATH
printf '#!/bin/sh\necho "$PLATFORM"\n' >"$tmp/uname"
printf '#!/bin/sh\necho "zrowui test"\n' >"$tmp/zrowui"
cat >"$tmp/curl" <<'SH'
#!/bin/sh
while [ "$1" != -o ]; do shift; done
echo "$3" >>"$HOME/urls"
cp "$HOME/${3##*/}" "$2"
SH
printf '#!/bin/sh\nexit 1\n' >"$tmp/gh"
chmod +x "$tmp/uname" "$tmp/curl" "$tmp/gh" "$tmp/zrowui"
mkdir "$HOME"
export ZROWUI_VERSION=v0.3.2
check() {
  export PLATFORM="$1"
  name=zrowui-$2.tar.gz
  tar -czf "$HOME/$name" -C "$tmp" zrowui
  if command -v sha256sum >/dev/null; then
    sha256sum "$HOME/$name" >"$HOME/$name.sha256"
  else
    shasum -a 256 "$HOME/$name" >"$HOME/$name.sha256"
  fi
  sh public/install.sh >/dev/null
  grep -Fxq "https://github.com/StringNick/zrowui/releases/download/v0.3.2/$name" "$HOME/urls"
  [ "$("$HOME/.zrowui/bin/zrowui" --version)" = 'zrowui test' ]
}
check 'Linux x86_64' linux-x86_64
check 'Linux aarch64' linux-arm64
check 'Linux arm64' linux-arm64
[ "$(grep -c 'export PATH' "$HOME/.bashrc")" = 1 ]
[ ! -e "$HOME/.bash_profile" ]
check 'Darwin arm64' macos-arm64
if PLATFORM='Linux i686' sh public/install.sh >/dev/null 2>&1; then exit 1; fi
echo corrupt >>"$HOME/$name"
if ZROWUI_ARCHIVE="$HOME/$name" sh public/install.sh >/dev/null 2>&1; then exit 1; fi
[ "$("$HOME/.zrowui/bin/zrowui" --version)" = 'zrowui test' ]
