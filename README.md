# zrowui-web

Landing page and documentation of `zrowui`. The engine itself is in the repository `zrowui-blood`.

## Structure

- `/` (`index.html`, `src/landing/`): one page that sells `zrowui`, one side of it per block, each with a demo. `main.ts` holds the order. The first screen is the evening of zrow3's first run (`src/shaders/landscape.ts`).
  - `demo-studio.ts`: a window with a live module in it. Below the first screen it pins a slider that scrolling turns (zrow3, the long list, five UI kits); the style studio and the shader demos have a window of their own. Only the window in sight runs.
  - `wall.ts`: the wall of seven motions, a live scene without a window.
  - `clip.ts`: a clip of `public/media/`. It loads near the screen, plays once and stays on its last frame. With reduced motion it is a picture until someone presses play.
  - `speed.ts`: the measured numbers. `hello.blood` is a copy of `zrowui-blood/app/hello_demo/main.blood`.
- `src/wasm/webgl2-effects.ts`, `frame-effects.ts`: effects, pictures and shaders of the application on the web. The frame comes as words packed by `zrowui-blood/pkg/wasm_runtime/frame_effects.blood`; change both and their version together.
- `src/wasm/host.ts`: the host of a module. It asks for a frame only when the module wants one, sleeps otherwise, and holds everything while the window is out of sight, the tab is hidden or the visitor paused it. `unload()` frees the instance.
- `src/landing/measured.json`: download sizes shown on the page, written by `bun run measure:wasm`. Native numbers come from `zrowui-blood/docs/BENCHMARKS_ZIG_VS_BLOOD.md`.
- `/docs/` (`docs/index.html`, `src/docs/`): the documentation. Its text is `public/docs/docs.json`, generated from the Blood sources; it is shaped only when a page is drawn. No shaders, nothing moves.
  - `content.ts`: what is written by hand: the groups and the order of the pages, their short names, a line about each, and the types to start with. A guide that is new in `docs.json` appears under "More" until it has a place here.
  - `page-start.ts` (overview, quickstart), `page-tools.ts` (guides, commands, platforms, cues, shaders, upgrades), `page-reference.ts` (packages and types). `write.ts` chooses among them. `about.ts` has the title and the description of every page.
  - `route.ts`: every page has an address, such as `/docs/guide/zrowui-motion/` or `/docs/type/zrowui_ui/Style/`. A place on the page stands after the `#`: `/docs/guide/zrowui-motion/#timing`, `/docs/type/zrowui_ui/View/#with_key`, `/docs/cli/#shot`. Addresses from before, such as `/docs/#guide/zrowui-motion/timing`, are led there by a script in `docs/index.html`.
  - `main.ts`: the build has written the text already. The script leaves it alone and makes the search, the menu and the links work. It asks for `docs.json` when the visitor moves the pointer, scrolls or types, and from then on it changes pages without loading them.
  - `search.ts` finds and ranks, `search-box.ts` shows it (`/` or Cmd+K). `symbols.ts` turns names in the text into links.
  - `bar.ts` with `src/styles/docs-frame.css` is the bar at the top and the colours, for a page beside the docs. The body needs the class `page-docs`.
- `public/wasm/zrowui_demo.wasm`: eight scenes in pure Blood, built from `zrowui-blood/app/web_demo`, the scenes themselves are in `app/showcase`: controls, flex layout, a list of up to 1,000,000 rows, input and vectors, the shader lab (4), the UI kits (5), the style studio (6) and the wall of motions (7). The code beside a kit is the code that runs, copied by `tools/gen_kit_code.py` there.
- `public/media/`: the promo and the short clips, each as webm, mp4 and a poster. All of them are rendered by `zrowui-blood/app/promo_film` with `pkg/film`. A clip with a `-tall` twin shows that one on a phone.
- `public/wasm/zrow3_workbench.wasm`: Pure-memory mock desktop workbench built from `zrow3` branch `wasm-demo` (`app/web_demo_wasm`).

- `/changelog/` (`src/changelog/`): the notes of the next version in `next.md`, then the releases of `zrowdev/zrowui` read from GitHub in the browser. While that repository is private the page says that no release is public yet. When a version comes out, put its notes into the GitHub release and start `next.md` again.
- Files of `public/wasm` and `public/media` get a hash in their names in the build. Code asks for them with `asset('wasm/x.wasm')` from `src/shared/asset.ts`; a name that is not there fails the build.

## Text for search engines and link previews

- `src/site/pages.ts` lists the pages beside the generated ones. A new page is a folder with an `index.html` (a `<div id="…"></div>` and a module script, no title), a script that takes its root with `takeOver('…')` from `src/shared/take-over.ts`, and one entry in `PAGES`. It gets its title, description, canonical address, preview tags, its text in the HTML and a line in `sitemap.xml`.
- `scripts/prerender.ts` is the last step of `bun run build`. It runs the scripts of the pages in happy-dom and writes what they made into `dist`: the landing, the changelog, and a file for every guide, package, type and tool of the docs. It also writes `sitemap.xml`, `robots.txt`, `docs/404.html`, and the guides as Markdown under `skills/`, where `llms.txt` points. The scripts of a page must therefore run without a layout: sizes are 0 there, and a canvas gives no context.
- A type without a word of documentation and without a method has a page for the links to it, but it is marked `noindex` and is not in the sitemap.
- `src/site/head.ts` writes the tags and the structured data.
- `scripts/check-site.ts` (`bun run check:site`, part of `ci`) reads `dist` without scripts. It fails when a page has no title, description, canonical address, preview picture or `h1`, when two pages share a title or a description, and when a link inside the site leads nowhere.
- `public/share/*.jpg` are the pictures of link previews. To take one again, run `bun run dev`, open `/scripts/share-card.html?card=home` in a window of 1200 by 630 with reduced motion, and save a picture of it as JPEG. The cards are `home`, `docs`, `reference`, `compare` and `changelog`.

## Deployment

The site is static files on Cloudflare Workers, `wrangler.jsonc` says how. Cloudflare builds every push: `bun run ci` (build, the check of the pages, the tests of the worker and the wasm checks), then `npx wrangler deploy` on `main` or a preview on other branches. `public/_headers` keeps hashed files for a year, `public/404.html` answers unknown addresses. `worker/index.ts` runs for video only: Cloudflare sends static files whole, and Safari wants video in parts. No page needs COOP or COEP: the modules use one thread and no shared memory.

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

The answer of `zrowui_wasm_wheel` is 1 when something in the module scrolled and 0 when nothing could: then the wheel is for the page (`onWheel` in `src/wasm/host.ts`).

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

Re-render the promo and the clips from `zrowui-blood` (macOS, Metal). The film shows the scenes of `app/showcase` through a program of its own, `app/showcase_reel`:

```sh
export PATH="$HOME/.blood/bin:$PATH"; MEDIA="$PWD/public/media"
cd ../zrowui-blood
blood build app/showcase_reel -o /tmp/reel && blood build app/promo_film -o /tmp/film
/tmp/film --reel /tmp/reel --social --scale 1 --out "$MEDIA/promo.mp4" --out "$MEDIA/promo.webm"
/tmp/film --film agent --reel /tmp/reel --scale 1.5 --fps 60 --out "$MEDIA/agent.mp4" --out "$MEDIA/agent.webm"
```

The other clips are `agent-tall`, `update`, `measure`, `phone`, `fuzz`, `fuzz-tall`, `code` and `code-tall`. Keep `--scale` at 1.5: the sky of a clip is a shader, and the engine leaves a shader out above 4,194,304 pixels.

Update the `web/` subtree inside `zrowui-blood`:

```sh
git -C ../zrowui-blood subtree pull --prefix=web ../zrowui-web main --squash
```
