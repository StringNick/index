# zrowui-blood Web (zrowui-web)

## Product Truth
- **Subject:** `zrowui-blood`, a native GPU-accelerated UI engine written in pure Blood (`0.0.23`), targeting macOS (AppKit + Metal), Linux (Wayland + Vulkan), Windows (Win32 + D3D12/Vulkan), iOS (UIKit + Metal), Android (JNI + Vulkan), and WASM32 (Browser + WebGL2).
- **Audience:** Systems and UI engineers evaluating `zrowui-blood` for native desktop, mobile, and web applications, plus AI coding agents using `llms.txt` and `zrowui-cli`.
- **Two Surfaces:**
  1. **Landing (`/`) — Persuade & Experience:** sells `zrowui`: anything can be built on it, and it is fast and small. One claim, one action and a live app in the first screen. zrow3 runs in the page as WASM with panes, a command palette, search and a log of 200,000 lines; the visitor resizes, pauses and stops it. The background is neon light and smoke that follow the pointer. Text sits on the page without cards.
  2. **Documentation (`/docs/`) — Read:** Clean, shader-free reference and guide reader sharing the typography, color tokens, and restraint of the landing page, auto-generated deterministically from `zrowui-blood` Blood sources (`workspace.blood`, `pkg/*/*.blood`, `skills/*/SKILL.md`, `app/zrowui_cli/main.blood`).
- **Source Repository:** `https://github.com/zrowdev/zrowui-blood` (and sibling `https://github.com/zrowdev/ui`).
- **Constraints:** Zero runtime UI framework bloat, zero third-party font CDNs, full `prefers-reduced-motion` compliance, mute/mode toggle for audio, WebGL2 fallback when WebGPU is unavailable, and every claim grounded in verified repository facts.
