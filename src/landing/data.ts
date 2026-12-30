// Facts about zrowui that the landing and the docs share. The tables of the comparison are in src/compare/results.json.

export const REPO_URL = 'https://github.com/StringNick/zrowui';

/** Off, the first screen hides the install command, the notes about access come back, and nothing is asked of GitHub. */
export const REPO_IS_PUBLIC: boolean = true;

export const NOT_PUBLIC = 'The repository is not public yet. Until it is, the install works only for people who have access to it, with the GitHub CLI signed in and gh auth setup-git run once.';

export const INSTALL = 'curl -fsSL https://ui.zrow.dev/install.sh | sh';

export const NEW_APP = `zrowui new my-app
cd my-app
blood pkg lock
blood run app`;

/** For the chat of a coding agent. The last line is for the person. */
export const AGENT_PROMPT = `Make a native app with zrowui, a UI framework for the Blood language.

1. Install the tools: ${INSTALL}
   On Linux, follow https://ui.zrow.dev/docs/quickstart/ for dependencies and the source build if needed.
   Then put ~/.zrowui/bin and ~/.blood/bin in PATH.
2. Run: zrowui new my-app && cd my-app && blood pkg lock
   You get a small app that runs, a test, and the zrowui skills in .agents/skills.
   The first build takes a few minutes.
3. Read AGENTS.md and the skill zrowui before you write code.
   Without skills, read https://ui.zrow.dev/llms.txt
4. After every change run blood test and look at the picture in .shots/app.png.

The app I want: `;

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
    status: 'Verified live',
    tone: 'ok',
    notes: 'Several windows, SPIR-V pipelines, tried with NVIDIA and without a graphics card; not with AMD or Intel',
  },
  {
    platform: 'Windows',
    windowAndGpu: 'Win32 + D3D12 / Vulkan',
    packages: 'pkg/platform_windows, pkg/gpu_d3d12',
    status: 'Verified live',
    tone: 'ok',
    notes: 'Several windows, typing, clipboard, resize on Windows 11 x64 with NVIDIA; arm64 is compiled, not run',
  },
  {
    platform: 'iOS',
    windowAndGpu: 'UIKit + Metal',
    packages: 'pkg/platform_ios, pkg/gpu_metal',
    status: 'Verified on a phone',
    tone: 'ok',
    notes: 'Touch, safe areas, Metal drawable host, `zrowui run/pack ios`',
  },
  {
    platform: 'Android',
    windowAndGpu: 'JNI + Vulkan',
    packages: 'pkg/platform_android, pkg/gpu_vulkan',
    status: 'Verified on a phone',
    tone: 'ok',
    notes: 'AHardwareBuffer live images, HarfBuzz text, `zrowui run/pack android`',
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


export const CLI_COMMANDS: { cmd: string; desc: string; example: string }[] = [
  { cmd: 'shot', desc: 'Headless PNG + DOM JSON + SHA-256 RGBA telemetry', example: 'zrowui shot --scene counter --out frame.png --json dom.json --gpu auto' },
  { cmd: 'record', desc: 'Multi-frame filmstrip PNG, lossless .y4m, and GIF89a', example: 'zrowui record --scene counter --frames 12 --fps 60 --filmstrip strip.png --gif out.gif' },
  { cmd: 'audit', desc: 'Layout, WCAG 2.1 contrast, focus-trap & overflow checks', example: 'zrowui audit --scene audit_bad_demo --json audit.json' },
  { cmd: 'diff', desc: 'Golden pixel comparison with magenta heatmap output', example: 'zrowui diff --a base.png --b curr.png --heatmap diff.png --tolerance 0' },
  { cmd: 'replay', desc: 'Deterministic .zrepro time-travel replay', example: 'zrowui replay --repro bug.zrepro --frame 8 --out frame8.png --gpu auto' },
  { cmd: 'bench', desc: 'Per-scene p50/p95/p99 + ios/android/linux device runs', example: 'zrowui bench --suite all --rounds 10 --json curr.json --compare base.json' },
  { cmd: 'stalls', desc: 'Summarize main-thread stall traces from stderr logs', example: 'zrowui stalls --log stalls.log' },
  { cmd: 'codegen', desc: 'Emit 8 TS / C11 / GLSL / Metal / WGSL SSOT files', example: 'zrowui codegen --out-dir ./generated' },
  { cmd: 'ext-init', desc: 'Scaffold a pure-Blood Extension ABI 1.5 plugin package', example: 'zrowui ext-init --name zrow-editor --out-dir ./zrow-editor' },
  { cmd: 'ext-codegen', desc: 'Emit modular Bun/Solid TS and C11 plugin bindings', example: 'zrowui ext-codegen --manifest ./zrow-editor --out-dir ./zrow-editor/gen --target all' },
  { cmd: 'install-skills', desc: 'Install the agent skills + optional llms.txt bundle', example: 'zrowui install-skills --dir . --llms' },
  { cmd: 'llms', desc: 'Generate compact or full llms.txt API index', example: 'zrowui llms --full --out llms-full.txt' },
  { cmd: 'run', desc: 'Build and launch on iOS or Android device/simulator', example: 'zrowui run ios --device simulator --logs' },
  { cmd: 'pack', desc: 'Bundle macOS/Windows/iOS/Android app artifacts', example: 'zrowui pack --config zrowui.json --platform macos --arch arm64' },
  { cmd: 'install-local', desc: 'Sign and install local .app bundle into /Applications', example: 'zrowui install-local --config zrowui.json --ad-hoc --open' },
  { cmd: 'dmg', desc: 'Package signed macOS distributable DMG', example: 'zrowui dmg --config zrowui.json --app ./dist/App.app --out ./dist/App.dmg' },
  { cmd: 'release', desc: 'Channel releases with pure-Blood Zstd --patch-from deltas', example: 'zrowui release --config zrowui.json --channel canary --out ./releases' },
  { cmd: 'assets', desc: 'Generate multi-platform app icons and manifest assets', example: 'zrowui assets --config zrowui.json --platform all --out ./assets' },
];

export const SKILLS_LIST: string[] = [
  'zrowui',
  'zrowui-abilities',
  'zrowui-ai-devtools',
  'zrowui-bluetooth',
  'zrowui-calendar',
  'zrowui-contacts',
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
  'zrowui-nfc',
  'zrowui-phone',
  'zrowui-release',
  'zrowui-sensors',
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
      'zrowui',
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
    label: 'Phone Hardware & Data',
    skills: ['zrowui-bluetooth', 'zrowui-calendar', 'zrowui-contacts', 'zrowui-nfc', 'zrowui-sensors'],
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

/** The tag `latest` moves with every release. `package.lock` of an app keeps its commit. */
export const REMOTE_PKG_CLI = `blood pkg add github:StringNick/zrowui@latest --name zrowui_ui --path pkg/zrowui_ui --caps Clock,Env,Fs,Random,Scheduler,Stdio --allow-ffi
blood pkg lock`;

export const REMOTE_DEP_MANIFEST = `Dep {
    name: "zrowui_ui"
    source: .Git {
        url: "https://github.com/StringNick/zrowui.git"
        tag: "latest"
        path: "pkg/zrowui_ui"
    }
    caps: [.Clock, .Env, .Fs, .Random, .Scheduler, .Stdio]
    allow_ffi: true
}`;

export const REMOTE_DEP_NOTES: string[] = [
  'Dependencies use .Git sources pinned by package.lock.',
  'Pass --name <pkg_name> whenever the folder name differs from Package.name (for example pkg/lane -> --name zrowui_lane, pkg/feel -> --name zrowui_feel).',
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

