# zrowui-web

Landing page, interactive WebAssembly studio, and auto-generated API documentation for `zrowui-blood`.

## Structure

- `/` (`index.html`, `src/landing/`): one page that sells `zrowui`. The background is `src/shaders/`. The window under the headline (`demo-studio.ts`) runs one WASM module at a time. `?demo=gallery` or `?scene=0..3` opens the component scenes instead of zrow3.
- `src/wasm/host.ts`: the host of a module. It asks for a frame only when the module wants one, sleeps otherwise, and holds everything while the window is out of sight, the tab is hidden or the visitor paused it. `unload()` frees the instance.
- `src/landing/measured.json`: download sizes shown on the page, written by `bun run measure:wasm`. Native numbers come from `zrowui-blood/docs/BENCHMARKS_ZIG_VS_BLOOD.md`.
- `/docs/` (`docs/index.html`, `src/docs/`): Clean, shader-free documentation reader backed by `public/docs/docs.json` generated directly from `zrowui-blood` Blood sources.
- `public/wasm/zrowui_demo.wasm`: Four-scene pure-Blood `zrowui_ui` demo (`Controls`, `Flex layout`, `Virtual list` with up to 1,000,000 rows, `Input & vectors`) built from `zrowui-blood/app/web_demo`.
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

The answer of `zrowui_wasm_tick` is a set of bits: 1 a frame was drawn, 2 another one is wanted at once, 4 ask again after the milliseconds in bits 8 and up. Command 5 tells a module that the canvas has the keyboard (1) or lost it (0).

After a change of either module, measure the sizes on the page again:

```sh
bun run measure:wasm
```

Rebuild `zrowui_demo.wasm` from `zrowui-blood`:

```sh
export PATH="$HOME/.blood/bin:$PATH"
export BLOOD_WASM_LD="$(pwd)/scripts/wasm-ld.sh"
(cd ../zrowui-blood && blood build app/web_demo --target wasm32-unknown-unknown --emit cdylib --opt z -o ../zrowui-web/public/wasm/zrowui_demo.wasm)
```

Rebuild `zrow3_workbench.wasm` from a checkout of the `zrow3` repository, here in `$ZROW3`:

```sh
export BLOOD_WASM_LD="$(pwd)/scripts/wasm-ld.sh"
SITE="$PWD"; (cd "$ZROW3" && blood build app/web_demo_wasm --target wasm32-unknown-unknown --emit cdylib --opt z -o "$SITE/public/wasm/zrow3_workbench.wasm")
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
