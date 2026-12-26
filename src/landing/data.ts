// 100% verified data grounded in zrowui-blood repository sources.
// Benchmarks sourced verbatim from zrowui-blood/docs/BENCHMARKS_ZIG_VS_BLOOD.md.

export const REPO_URL = 'https://github.com/zrowdev/zrowui-blood';

export interface TargetRow {
  platform: string;
  windowAndGpu: string;
  packages: string;
  status: string;
  tone: 'ok' | 'ice';
  notes: string;
}

export const TARGET_ROWS: TargetRow[] = [
  {
    platform: 'macOS',
    windowAndGpu: 'AppKit + Metal',
    packages: 'pkg/platform_macos, pkg/gpu_metal',
    status: 'Verified live',
    tone: 'ok',
    notes: 'NSWindow + CAMetalLayer, Retina 2.0x, NSTextInputClient IME, 23 prebuilt .metallib shaders',
  },
  {
    platform: 'Linux',
    windowAndGpu: 'Wayland + Vulkan',
    packages: 'pkg/platform_linux, pkg/gpu_vulkan',
    status: 'Headless + desktop',
    tone: 'ok',
    notes: 'wayland_gen protocol bindings, SPIR-V pipelines, FX6a compute & image batches',
  },
  {
    platform: 'Windows',
    windowAndGpu: 'Win32 + D3D12 / Vulkan',
    packages: 'pkg/platform_windows, pkg/gpu_d3d12',
    status: 'Native backend',
    tone: 'ice',
    notes: 'HLSL SM 5.1 shaders, D3D12 & Vulkan render paths, CI verification script',
  },
  {
    platform: 'iOS',
    windowAndGpu: 'UIKit + Metal',
    packages: 'pkg/platform_ios, pkg/gpu_metal',
    status: 'Mobile runtime',
    tone: 'ice',
    notes: 'Touch, safe areas, Metal drawable host, `zrowui-cli run/pack ios`',
  },
  {
    platform: 'Android',
    windowAndGpu: 'JNI + Vulkan',
    packages: 'pkg/platform_android, pkg/gpu_vulkan',
    status: 'Mobile runtime',
    tone: 'ice',
    notes: 'AHardwareBuffer live images, HarfBuzz text, `zrowui-cli run/pack android`',
  },
  {
    platform: 'WASM32',
    windowAndGpu: 'Browser + WebGL2 / Canvas2D',
    packages: 'pkg/platform_wasm, pkg/gpu_webgl2',
    status: '18 host exports',
    tone: 'ice',
    notes: '64 B Instance + 36 B Batch ABI, R8/RGBA8 atlases, Canvas2D glyph & software fallback',
  },
];

export type BenchTabId = 'layout' | 'hittest' | 'textvt' | 'ui3way' | 'build';

export interface BenchTableDef {
  id: BenchTabId;
  label: string;
  headers: { text: string; num?: boolean }[];
  rows: { cells: string[]; winCol?: number }[];
  note: string;
}

export const BENCH_TABS: BenchTableDef[] = [
  {
    id: 'layout',
    label: 'Layout',
    headers: [
      { text: 'Tree (1000×800)' },
      { text: 'Nodes', num: true },
      { text: 'Zig 0.17.1 p50', num: true },
      { text: 'Blood W7 p50', num: true },
      { text: 'Speedup', num: true },
    ],
    rows: [
      { cells: ['SuperDeep-100', '301', '30.3 µs', '17.33 µs', '1.75× faster'], winCol: 4 },
      { cells: ['Wide-1000', '1,002', '66.8 µs', '52.54 µs', '1.27× faster'], winCol: 4 },
      { cells: ['HugeNested-10000', '9,111', '408.0 µs', '394.71 µs', '1.03× faster'], winCol: 4 },
      { cells: ['layout_200_full (Flex + 4-col Grid)', '200', '—', '17.25 µs', '4.74× vs W5'], winCol: 4 },
      { cells: ['layout_200_incr_1leaf (1-leaf dirty)', '200', '—', '2.46 µs', '5.16× vs W5'], winCol: 4 },
    ],
    note: 'SuperDeep-100 and HugeNested-10000 match Zig expected[] rects bit-for-bit. Wide-1000 has one 1-ULP f32 rounding delta (475.6718 vs 475.67184) on node 36.',
  },
  {
    id: 'hittest',
    label: 'Hit-Test',
    headers: [
      { text: 'Scene (1200×800, 96 probes)' },
      { text: 'Nodes', num: true },
      { text: 'Zig visual / call', num: true },
      { text: 'Blood HitGrid / call', num: true },
      { text: 'Speedup', num: true },
    ],
    rows: [
      { cells: ['flat-1000 (40×25)', '1,001', '3.67 µs', '0.020 µs', '183× faster'], winCol: 4 },
      { cells: ['flat-10000 (100×100)', '10,001', '31.75 µs', '0.035 µs', '915× faster'], winCol: 4 },
      { cells: ['deep-64 (depth 64)', '65', '2.46 µs', '0.189 µs', '13.0× faster'], winCol: 4 },
      { cells: ['deep-64-forest (16×64)', '1,025', '~6.77 µs', '0.752 µs', '~9.0× faster'], winCol: 4 },
      { cells: ['hit_test_200_nodes_1000q', '200', '—', '0.051 µs', '96.7× vs W5'], winCol: 4 },
    ],
    note: 'Blood per-call cost is p50_ns / 96 with 100% verified hit-target identity. Cold publish_full + HitGrid build: 61.4 µs (1k), 672.7 µs (10k).',
  },
  {
    id: 'textvt',
    label: 'Text & VT',
    headers: [
      { text: 'Workload' },
      { text: 'Zig 0.17.1 p50', num: true },
      { text: 'Blood W7/7.5 p50', num: true },
      { text: 'Speedup', num: true },
    ],
    rows: [
      { cells: ['ASCII replace-1B-bytes (1 MiB B+tree)', '120.8 ns', '64.0 ns', '1.89× faster'], winCol: 3 },
      { cells: ['ASCII utf16-to-byte', '41.8 ns', '2.13 ns', '19.6× faster'], winCol: 3 },
      { cells: ['Wide CJK replace-1B-utf16', '217.8 ns', '118.9–133.2 ns', '1.64×–1.83×'], winCol: 3 },
      { cells: ['Wide CJK utf16-to-byte', '81.5 ns', '57.3 ns', '1.42× faster'], winCol: 3 },
      { cells: ['Wide CJK type+delete-utf16', '435.6 ns', '360.9–364.1 ns', '1.20× faster'], winCol: 3 },
      { cells: ['Terminal VT feed (4.19 MiB ANSI)', '14.44 ms', '5.70 ms (702–737 MiB/s)', '2.53×–2.66×'], winCol: 3 },
    ],
    note: 'VT feed compares pure-Blood pkg/vt against Zig 0.17.1 + libghostty-vt.a (ReleaseSafe) across identical 64 KiB chunks at 250×70.',
  },
  {
    id: 'ui3way',
    label: '3-Way UI',
    headers: [
      { text: 'Mode (480×320 Metal, W=20, F=50)' },
      { text: 'Size', num: true },
      { text: 'Cold f0', num: true },
      { text: 'Frame p50', num: true },
      { text: 'Peak RSS', num: true },
    ],
    rows: [
      { cells: ['Mode 0: Zig 0.17.1 + Bun FFI', '7.51 MiB', '73.16 ms', '645.5 µs', '67.3 MiB'] },
      { cells: ['Mode 1: Blood 0.0.19 + Bun FFI', '5.47 MiB', '49.45 ms', '393.8 µs', '57.0 MiB'], winCol: 3 },
      { cells: ['Mode 2: Pure Blood Native (0 Bun)', '4.73 MiB', '35.73 ms', '343.5–393.4 µs', '30.4 MiB'], winCol: 4 },
    ],
    note: 'Mode 0 and Mode 1 send byte-identical ABI_HASH 0x9dd9a725 wire transactions and verify identical sampled pixels. Mode 2 drops Peak RSS by 54.8% with zero JS runtime.',
  },
  {
    id: 'build',
    label: 'Build & Size',
    headers: [
      { text: 'Target / Step' },
      { text: 'Zig 0.17.1', num: true },
      { text: 'Blood 0.0.19', num: true },
      { text: 'Delta / Ratio', num: true },
    ],
    rows: [
      { cells: ['Warm 0-edit check / build', '1,342.1 ms', '64–68 ms', '15.4×–20× faster'], winCol: 3 },
      { cells: ['Incremental 1-file blood check', '—', '77.2 ms', 'Store-backed'] },
      { cells: ['Cold release libzrowui.dylib', '91.56 s', '29.89 s', '3.06× faster'], winCol: 3 },
      { cells: ['libzrowui.dylib size (120 exports)', '7.51 MiB', '5.46 MiB', '−27.3% smaller'], winCol: 3 },
      { cells: ['Standalone counter_demo binary', '—', '4.73 MiB', '−37.1% vs Zig dylib'], winCol: 3 },
      { cells: ['zstd_patch_from_decode (20×9.3 KB)', '—', '78.25 µs', '2,262.2 MiB/s'] },
    ],
    note: 'Apple M1 Pro (10 cores, 32 GiB), macOS 27.0, Blood 0.0.19 --opt 3 --lto thin vs Zig 0.17.1 ReleaseSafe. Workspace now targets Blood 0.0.23.',
  },
];

export const FILM_CODE_SNIPPET = `fn scene(e: Look, film: Film, f: Frame) -> View<FilmMsg> {
    if f.name == "title" {
        return title_view(f, "Pure Blood GPU UI", e.big, "", e.small, 0.1f32)
    }
    let track = film.clips[f.clip ?? 0u64].track
    let seen = Window.centred(f.w, 60.0f32, 1440.0f32, 810.0f32, 13.0f32)
        .seen(track, camera_at(e.camera, f.clip_t))
    box_view<FilmMsg>(Style.new().size(f.w, f.h), [
        ground_view(f, "film-silk", e.ground),
        window_view(seen, f.picture, 1.0f32),
        pointer_view(seen, f, track, PointerLook.arrow(1.25f32)),
        caption_view(f, track, 910.0f32, e.line, e.note),
    ])
}

let film = Film.new(1920u32, 1080u32)
film.shots = [
    Shot.new("title", 1.9f32, Enter.cut()),
    Shot.new("window", track.seconds() + 0.7f32, Enter.tiles(0.9f32, 0.5f32, 0.45f32, warm))
        .showing("app", 0.7f32),
]
let report = roll<Look>(film, look, scene, FilmOptions.parse(args)?)?`;

export const LANE_CODE_SNIPPET = `pub enum Job { Load(str), Primes(u64) }
pub enum Msg { Open(str), Loaded(str), Counted(u64), Failed(str) }

// update has no \`needs\`: Fs, sockets, and processes cannot compile here.
pub fn update(mut s: State, move m: Msg, jobs: zrowui_lane.LaneDesk<Job, Msg>) {
    match move m {
        .Open(path) => { s.line = "Reading..."; let _ = jobs.send(.Load(path)) }
        .Loaded(text) => { s.line = ""; s.text = text }
        .Counted(n) => s.line = "$n primes"
        .Failed(why) => s.line = why
    }
}

pub fn do_it(move job: Job) -> Msg needs { std.sys.Fs } {
    match move job {
        .Load(path) => .Loaded(std.sys.Fs.read_text(path) catch { _ => return .Failed("Read failed") })
        .Primes(n) => .Counted(count_primes(n))
    }
}

fn beside(port: std.sync.Channel<zrowui_lane.LaneWorker<Job, Msg>>) needs { std.sys.Fs, zrowui_lane.LoopWake } {
    zrowui_lane.serve(port) { move job => do_it(move job) }
}`;

export const CLI_COMMANDS: { cmd: string; desc: string; example: string }[] = [
  { cmd: 'shot', desc: 'Headless PNG + DOM JSON + SHA-256 RGBA telemetry', example: 'zrowui-cli shot --scene counter --out frame.png --json dom.json --gpu auto' },
  { cmd: 'record', desc: 'Multi-frame filmstrip PNG, lossless .y4m, and GIF89a', example: 'zrowui-cli record --scene counter --frames 12 --fps 60 --filmstrip strip.png --gif out.gif' },
  { cmd: 'audit', desc: 'Layout, WCAG 2.1 contrast, focus-trap & overflow checks', example: 'zrowui-cli audit --scene audit_bad_demo --json audit.json' },
  { cmd: 'diff', desc: 'Golden pixel comparison with magenta heatmap output', example: 'zrowui-cli diff --a base.png --b curr.png --heatmap diff.png --tolerance 0' },
  { cmd: 'replay', desc: 'Deterministic .zrepro time-travel replay', example: 'zrowui-cli replay --repro bug.zrepro --frame 8 --out frame8.png --gpu auto' },
  { cmd: 'bench', desc: 'Per-scene p50/p95/p99 + ios/android/linux device runs', example: 'zrowui-cli bench --suite all --rounds 10 --json curr.json --compare base.json' },
  { cmd: 'stalls', desc: 'Summarize main-thread stall traces from stderr logs', example: 'zrowui-cli stalls --log stalls.log' },
  { cmd: 'codegen', desc: 'Emit 8 TS / C11 / GLSL / Metal / WGSL SSOT files', example: 'zrowui-cli codegen --out-dir ./generated' },
  { cmd: 'ext-init', desc: 'Scaffold a pure-Blood Extension ABI 1.5 plugin package', example: 'zrowui-cli ext-init --name zrow-editor --out-dir ./zrow-editor' },
  { cmd: 'ext-codegen', desc: 'Emit modular Bun/Solid TS and C11 plugin bindings', example: 'zrowui-cli ext-codegen --manifest ./zrow-editor --out-dir ./zrow-editor/gen --target all' },
  { cmd: 'install-skills', desc: 'Install 22 agent skills + optional llms.txt bundle', example: 'zrowui-cli install-skills --dir . --llms' },
  { cmd: 'llms', desc: 'Generate compact or full llms.txt API index', example: 'zrowui-cli llms --full --out llms-full.txt' },
  { cmd: 'run', desc: 'Build and launch on iOS or Android device/simulator', example: 'zrowui-cli run ios --device simulator --logs' },
  { cmd: 'pack', desc: 'Bundle macOS/Windows/iOS/Android app artifacts', example: 'zrowui-cli pack --config zrowui.json --platform macos --arch arm64' },
  { cmd: 'install-local', desc: 'Sign and install local .app bundle into /Applications', example: 'zrowui-cli install-local --config zrowui.json --ad-hoc --open' },
  { cmd: 'dmg', desc: 'Package signed macOS distributable DMG', example: 'zrowui-cli dmg --config zrowui.json --app ./dist/App.app --out ./dist/App.dmg' },
  { cmd: 'release', desc: 'Channel releases with pure-Blood Zstd --patch-from deltas', example: 'zrowui-cli release --config zrowui.json --channel canary --out ./releases' },
  { cmd: 'assets', desc: 'Generate multi-platform app icons and manifest assets', example: 'zrowui-cli assets --config zrowui.json --platform all --out ./assets' },
];

export const SKILLS_LIST: string[] = [
  'zrowui-abilities',
  'zrowui-ai-devtools',
  'zrowui-blood',
  'zrowui-diagnose',
  'zrowui-feel',
  'zrowui-film',
  'zrowui-film-app',
  'zrowui-film-graphics',
  'zrowui-film-sound',
  'zrowui-glance',
  'zrowui-input',
  'zrowui-lane',
  'zrowui-lib-release',
  'zrowui-lists',
  'zrowui-measure',
  'zrowui-motion',
  'zrowui-phone',
  'zrowui-release',
  'zrowui-style',
  'zrowui-tray',
  'zrowui-ts',
  'zrowui-ui-testing',
];

export interface SkillGroup {
  label: string;
  skills: string[];
}

export const SKILL_GROUPS: SkillGroup[] = [
  {
    label: 'Core UI',
    skills: [
      'zrowui-blood',
      'zrowui-style',
      'zrowui-input',
      'zrowui-motion',
      'zrowui-lists',
      'zrowui-feel',
      'zrowui-tray',
    ],
  },
  {
    label: 'Concurrency & Perf',
    skills: ['zrowui-lane', 'zrowui-measure', 'zrowui-diagnose'],
  },
  {
    label: 'Testing & DevTools',
    skills: ['zrowui-ui-testing', 'zrowui-ai-devtools'],
  },
  {
    label: 'Film & Video',
    skills: ['zrowui-film', 'zrowui-film-app', 'zrowui-film-graphics', 'zrowui-film-sound'],
  },
  {
    label: 'Mobile & Release',
    skills: [
      'zrowui-phone',
      'zrowui-abilities',
      'zrowui-glance',
      'zrowui-release',
      'zrowui-lib-release',
    ],
  },
  {
    label: 'TypeScript & C ABI',
    skills: ['zrowui-ts'],
  },
];

export const REMOTE_PKG_CLI = `blood pkg add github:zrowdev/zrowui-blood@v0.1.0 --name zrowui_ui --path pkg/zrowui_ui --allow-ffi
blood pkg lock`;

export const REMOTE_DEP_MANIFEST = `Dep {
    name: "zrowui_ui"
    source: .Git {
        url: "https://github.com/zrowdev/zrowui-blood.git"
        tag: "v0.1.0"
        path: "pkg/zrowui_ui"
    }
    caps: [.Env]
    allow_ffi: true
}`;

export const REMOTE_DEP_NOTES: string[] = [
  'Blood 0.0.23 has no central registry; dependencies use .Git sources pinned by package.lock.',
  'Pass --name <pkg_name> whenever the folder name differs from Package.name (for example pkg/lane -> --name zrowui_lane, pkg/feel -> --name zrowui_feel; Blood 0.0.23 has no aliases).',
  'blood pkg add prints transitive Grant { via: [...], caps: [...], allow_ffi: true } lines required in your workspace.blood (fetched dependencies\' own grants are ignored).',
];

export const LLM_ENDPOINTS: { file: string; desc: string; hrefRoot: string; hrefDocs: string }[] = [
  {
    file: 'llms.txt',
    desc: 'Compact ~9 KB orientation index for LLM sessions and coding agents.',
    hrefRoot: './llms.txt',
    hrefDocs: '../llms.txt',
  },
  {
    file: 'llms-full.txt',
    desc: 'Complete verified API signatures across workspace packages.',
    hrefRoot: './llms-full.txt',
    hrefDocs: '../llms-full.txt',
  },
  {
    file: 'UPGRADE.txt',
    desc: 'Per-version migration notes published via zrowui-lib-release alongside upgrades/vX.Y.Z.txt.',
    hrefRoot: './UPGRADE.txt',
    hrefDocs: '../UPGRADE.txt',
  },
];

export const CODEGEN_OUTPUTS: { file: string; contents: string }[] = [
  { file: 'abi.gen.ts', contents: 'ABI_HASH (0x9dd9a725), 18 domains, layouts, 120 native/inspect symbols, status codes' },
  { file: 'key-codes.gen.ts', contents: 'KEY_CODE_COUNT (165), KeyboardEvent.code wire IDs & union types' },
  { file: 'style-values.gen.ts', contents: 'STYLE_CONSTS & animatable property definitions' },
  { file: 'ext-abi.gen.ts', contents: 'Extension ABI 1.5 (0x0f18d535), module (152 B) & host API (496 B) layouts' },
  { file: 'zrowui_ext.h', contents: 'C11 Extension ABI 1.5 header with _Static_assert size & offset checks' },
  { file: 'inst.gen.glsl', contents: 'GLSL std430/std140 GPU Instance (64 B) & push-constant structs' },
  { file: 'shader_layout.metal', contents: 'Metal Shading Language struct parity definitions' },
  { file: 'shader_layout.wgsl', contents: 'WGSL struct parity definitions for WebGPU' },
];

export const FEEL_PRIMARY_CUES: { cue: string; label: string }[] = [
  { cue: 'press', label: 'press' },
  { cue: 'pick', label: 'pick' },
  { cue: 'switch-on', label: 'switch-on' },
  { cue: 'unfold', label: 'unfold' },
  { cue: 'copied', label: 'copied' },
  { cue: 'arrival', label: 'arrival' },
  { cue: 'open', label: 'zrow3 open' },
  { cue: 'ready', label: 'zrow3 ready' },
];

export const FEEL_STEP_CUES: string[] = ['step-0', 'step-1', 'step-2', 'step-3', 'step-4'];

export type QuickstartTabId = 'remote' | 'skills' | 'local';

export const QUICKSTART_SNIPPETS: Record<QuickstartTabId, string> = {
  remote: REMOTE_PKG_CLI,
  skills: `zrowui-cli install-skills --dir . --llms
zrowui-cli llms --full --out llms-full.txt`,
  local: `export PATH="$HOME/.blood/bin:$PATH"
blood run app/counter_demo          # native macOS Metal window
blood run app/counter_demo -- --headless
blood run app/jobs_demo             # pkg/lane worker demo`,
};
