# zrowui-web

Landing page, interactive WebAssembly studio, and auto-generated API documentation for `zrowui-blood`.

## Structure

- `/` (`index.html`, `src/landing/`): Cosmic pixel-tile backdrop (`WebGPU` WGSL primary, `WebGL2` GLSL secondary, `Canvas2D` fallback) with three switchable scenes (`orbital`, `nebula`, `telemetry` via corner bar, keys `1`/`2`/`3`, or `?shader=`), procedural WebAudio feedback ported from `zrowui-blood/pkg/feel` and `zrow3`, a native `pkg/film` promo clip (`public/media/`), verified target/benchmark/devtools bands, and the live WASM host (`?demo=zrow3` or `?scene=0..3`).
- `/docs/` (`docs/index.html`, `src/docs/`): Clean, shader-free documentation reader backed by `public/docs/docs.json` generated directly from `zrowui-blood` Blood sources.
- `public/wasm/zrowui_demo.wasm`: Four-scene pure-Blood `zrowui_ui` demo (`Controls & Springs`, `Flex Layout`, `Virtual List 10K`, `Input & Vectors`) built from `zrowui-blood/app/web_demo`.
- `public/wasm/zrow3_workbench.wasm`: Pure-memory mock desktop workbench built from `zrow3` branch `wasm-demo` (`app/web_demo_wasm`).

## Commands

Run locally and build static output:

```sh
bun install
bun run dev
bun run build
bun run preview
```

Regenerate and check API documentation from `zrowui-blood` (auto-detects standalone `zrowui-web/` using `../zrowui-blood` or `zrowui-blood/web/` subtree using `..`, and syncs `public/llms.txt`, `public/llms-full.txt`, and `public/UPGRADE.txt` via `--sync-public ./public`):

```sh
bun run gen:docs
bun run check:docs
```

Run the headless WASM smoke suite verifying both `public/wasm/zrowui_demo.wasm` and `public/wasm/zrow3_workbench.wasm` (ABI imports/exports, scenes, theme flip, cues, scrolling, text input, origin bounds, and multi-frame streaming):

```sh
bun run test:wasm
```

Rebuild `zrowui_demo.wasm` from `zrowui-blood`:

```sh
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_WASM_LD="$(pwd)/scripts/wasm-ld.sh"
(cd ../zrowui-blood && blood build app/web_demo --target wasm32-unknown-unknown --emit cdylib --opt z -o ../zrowui-web/public/wasm/zrowui_demo.wasm)
```

Re-render the `pkg/film` promo clip from `zrowui-blood`:

```sh
export PATH="$HOME/.blood/bin:$PATH"
(cd ../zrowui-blood && blood run app/promo_film -- --social --scale 1 --fps 30 --out ../zrowui-web/public/media/promo.mp4 --out ../zrowui-web/public/media/promo.webm)
```

Update the `web/` subtree inside `zrowui-blood`:

```sh
git -C ../zrowui-blood subtree pull --prefix=web ../zrowui-web main --squash
```
