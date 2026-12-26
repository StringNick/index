#!/usr/bin/env bash
set -euo pipefail
ZIG_BIN="${ZIG_BIN:-$HOME/.zvm/bin/zig}"
if [[ ! -x "$ZIG_BIN" ]]; then
  ZIG_BIN="$(command -v zig)"
fi
exec "$ZIG_BIN" wasm-ld "$@"
