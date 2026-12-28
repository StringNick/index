#!/bin/sh
# Installs the zrowui tool:  curl -fsSL https://ui.zrow.dev/install.sh | sh
#
#   ~/.zrowui/bin/zrowui   the tool, checked against the SHA-256 of its release
#   ~/.blood               the Blood compiler, with Blood's own installer, only when there is no `blood` yet
#   one line in the profile of your shell, so that both are found
#
# Settings, all optional:
#   ZROWUI_VERSION=0.1.0   this version and not the newest
#   ZROWUI_HOME=DIR        in place of ~/.zrowui
#   ZROWUI_NO_BLOOD=1      leave Blood alone
#   ZROWUI_NO_PATH=1       leave the profile alone
#   ZROWUI_ARCHIVE=FILE    install this file, with FILE.sha256 beside it, and download nothing
set -eu

REPO=StringNick/zrowui
BLOOD_WANTED=0.0.25
BLOOD_INSTALLER=https://raw.githubusercontent.com/anomalyco/blood/HEAD/tools/install/install.sh

say() { printf '%s\n' "$*"; }
die() { printf 'zrowui: %s\n' "$*" >&2; exit 1; }

sha256_of() {
  if command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1"; else sha256sum "$1"; fi | cut -d ' ' -f 1
}

# One release file: from the web, or with `gh` for who may read a private repository.
fetch() {
  if [ "$version" = latest ]; then from="latest/download"; else from="download/v$version"; fi
  curl -fsSL --proto '=https' --retry 2 --connect-timeout 15 -o "$tmp/$1" "https://github.com/$REPO/releases/$from/$1" 2>/dev/null && return 0
  command -v gh >/dev/null 2>&1 || return 1
  if [ "$version" = latest ]; then tag=; else tag="v$version"; fi
  gh release download $tag --repo "$REPO" --pattern "$1" --dir "$tmp" --clobber >/dev/null 2>&1
}

# Everything is in a function, so that half a download runs nothing.
main() {
  home=${ZROWUI_HOME:-$HOME/.zrowui}
  version=${ZROWUI_VERSION:-latest}
  version=${version#v}
  case "$home" in /*) ;; *) die "ZROWUI_HOME has to start with /" ;; esac
  case "$version" in *[!0-9A-Za-z.-]*) die "'$version' is no version" ;; esac

  case "$(uname -sm)" in
    "Darwin arm64") name=zrowui-macos-arm64.tar.gz ;;
    "Darwin x86_64") die "there is no build for Intel Macs, because Blood has none" ;;
    *) die "there is a build for Macs with Apple silicon only so far. On $(uname -s) build the tool from its source: https://ui.zrow.dev/docs/quickstart/" ;;
  esac

  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 1' HUP INT TERM

  if [ -n "${ZROWUI_ARCHIVE:-}" ]; then
    cp "$ZROWUI_ARCHIVE" "$tmp/$name"
    cp "$ZROWUI_ARCHIVE.sha256" "$tmp/$name.sha256"
  else
    say "Downloading zrowui ($version)"
    { fetch "$name" && fetch "$name.sha256"; } || die "found no release to download. If the repository is still private for you, run 'gh auth login' with an account that can read https://github.com/$REPO"
  fi

  want=$(cut -d ' ' -f 1 "$tmp/$name.sha256")
  [ "${#want}" -eq 64 ] || die "the checksum of the release cannot be read"
  [ "$(sha256_of "$tmp/$name")" = "$want" ] || die "the download does not match its checksum, nothing was installed"
  tar -xzf "$tmp/$name" -C "$tmp" zrowui
  chmod 755 "$tmp/zrowui"
  got=$("$tmp/zrowui" --version) || die "the tool does not start on this system"

  mkdir -p "$home/bin"
  # Beside the old one first, then over it: a running tool is not cut in half.
  cp "$tmp/zrowui" "$home/bin/.zrowui.new"
  mv -f "$home/bin/.zrowui.new" "$home/bin/zrowui"
  say "Installed $got in $home/bin"

  blood_dir=
  if [ -z "${ZROWUI_NO_BLOOD:-}" ] && ! command -v blood >/dev/null 2>&1; then
    if [ ! -x "$HOME/.blood/bin/blood" ]; then
      say "Installing Blood $BLOOD_WANTED with its own installer"
      curl -fsSL --proto '=https' "$BLOOD_INSTALLER" -o "$tmp/blood.sh" || die "cannot download the installer of Blood"
      BLOOD_VERSION=$BLOOD_WANTED sh "$tmp/blood.sh" || die "Blood was not installed. zrowui is there, run this again to retry"
    fi
    blood_dir=$HOME/.blood/bin
  fi

  case ":$PATH:" in *":$home/bin:"*) dirs= ;; *) dirs=$home/bin ;; esac
  if [ -n "$blood_dir" ]; then dirs="${dirs:+$dirs:}$blood_dir"; fi
  if [ -n "$dirs" ]; then
    line="export PATH=\"$dirs:\$PATH\""
    case "${SHELL:-}" in
      */zsh) profile=${ZDOTDIR:-$HOME}/.zshrc ;;
      */bash) profile=$HOME/.bash_profile ;;
      */fish)
        profile=${XDG_CONFIG_HOME:-$HOME/.config}/fish/config.fish
        line="fish_add_path $(printf '%s' "$dirs" | tr ':' ' ')"
        ;;
      *) profile= ;;
    esac
    if [ -z "$profile" ] || [ -n "${ZROWUI_NO_PATH:-}" ]; then
      say "Add this to the profile of your shell:"
    else
      if ! grep -qsF "$line" "$profile"; then
        mkdir -p "$(dirname "$profile")"
        printf '\n# zrowui\n%s\n' "$line" >> "$profile"
      fi
      say "Added to $profile. For this window run:"
    fi
    say ""
    say "  $line"
  fi
  say ""
  say "Then make an app:"
  say ""
  say "  zrowui new my-app"
}

main
