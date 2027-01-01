// What the reader sees around the generated text: the order of the pages, their short names and a line about each.
// A guide in docs.json has a text for people and a skill for coding agents. The description of a skill says when an agent should load it, so a page
// has a line of its own here.

export interface PageInfo {
  /** The route without `#`. */
  page: string;
  name: string;
  about: string;
}

export interface PageGroup {
  name: string;
  pages: PageInfo[];
}

const guide = (id: string, name: string, about: string): PageInfo => ({ page: `guide/${id}`, name, about });

export const GUIDE_GROUPS: PageGroup[] = [
  {
    name: 'Start',
    pages: [
      { page: 'overview', name: 'Overview', about: 'What zrowui is, the smallest app, and where to go next.' },
      { page: 'quickstart', name: 'Quickstart', about: 'Run a whole app from the repository, then add zrowui to a package of your own.' },
      guide(
        'zrowui',
        'App and views',
        'How an app is put together, shown on a small task list.',
      ),
    ],
  },
  {
    name: 'Build the interface',
    pages: [
      guide('zrowui-style', 'Style and layout', 'A style is a chain of calls. It covers flex layout, sizes, colors, type and the look of a control that is hovered, pressed or focused. A theme and ready-made components come with it.'),
      guide('zrowui-input', 'Input and layers', 'Scroll areas, the pointer, keys and focus, drag and drop (including OS files), integrated title bars, and the menus and tooltips that lie over a page.'),
      guide('zrowui-motion', 'Motion', 'How to make a change glide: transitions and springs, nodes that enter and leave, panels that open and close, loops, and Reduce Motion.'),
      guide('zrowui-shaders', 'Shaders', 'Write a fragment shader once in GLSL with @param inputs that generate a typed Blood struct and .to_words(). LiveEffect.of_shader enables static backdrop detection automatically. Run zrowui shaders to emit SPIR-V for Linux and Android (with optional spirv-opt), .metallib for macOS and iOS when run on a Mac with Xcode xcrun metal (without a prebuilt library, Metal compiles MSL at runtime and caches pipelines in MTLBinaryArchive except on iOS Simulator), HLSL for Windows (cached on disk as .dxbc plus ID3D12PipelineLibrary PSOs), and keep the GLSL body for the browser. GPU drivers compile bytecode to machine code on first draw and cache it on disk.'),
      guide('zrowui-lists', 'Long lists', 'What to do when a view has many rows or changes many times a second.'),
      guide('zrowui-feel', 'Sound and haptics', 'Controls can be heard and felt. This guide shows how to turn that on, change a cue, and make it quieter.'),
      guide('zrowui-tray', 'Tray and badges', 'An icon in the menu bar, its menu, a window of your own views that hangs from it, and the badge on an app icon.'),
    ],
  },
  {
    name: 'Keep it fast',
    pages: [
      guide('zrowui-lane', 'Slow work', 'Files, processes, the network and long computations go to another thread, and the result comes back as a message.'),
      guide('zrowui-measure', 'Measuring', 'A benchmark of one component or a whole app: what each part of a frame costs, and what grows with the data.'),
      guide('zrowui-diagnose', 'Diagnosing', 'Where to look when an interface jerks, freezes, shows something old or breaks under unexpected input.'),
    ],
  },
  {
    name: 'Test it',
    pages: [
      guide('zrowui-ui-testing', 'Headless testing', 'Press, type, look and compare without opening a window. A test runs the same view and update functions as the app.'),
      guide('zrowui-ai-devtools', 'Developer tools', 'Pictures, help for coding agents, plugins and bindings, all from one command.'),
    ],
  },
  {
    name: 'On a phone',
    pages: [
      guide('zrowui-phone', 'Phone apps', 'One app for iOS and Android: safe areas, the keyboard, pages and sheets, and a stage that plays the app on a Mac.'),
      guide('zrowui-abilities', 'Permissions, camera and files', 'How an app asks for the camera, microphone, location, system file and folder dialogs, or file reveal, and what it hears when the person says no.'),
      guide('zrowui-glance', 'Widgets and live activities', 'What an app shows while it is closed: the lock screen, the Dynamic Island, a notice that stays, and widgets.'),
      guide('zrowui-sensors', 'Motion sensors', 'How the phone is held and moved, its compass, and the steps of the person who carries it.'),
      guide('zrowui-bluetooth', 'Bluetooth', 'Find a Bluetooth Low Energy device near the phone, connect to it, and read, write or watch its values.'),
      guide('zrowui-nfc', 'NFC tags', 'Read and write a tag that is held to the phone.'),
      guide('zrowui-calendar', 'Calendar', 'Add an event to the calendar of the phone, or read and change the events that are there.'),
      guide('zrowui-contacts', 'Contacts', 'Pick a person from the address book, search it, or add somebody.'),
    ],
  },
  {
    name: 'Ship it',
    pages: [
      guide('zrowui-release', 'App releases', 'Export mobile inputs and ship desktop, TestFlight, and Google Play releases with an external tool such as Zroship.'),
      { page: 'upgrade', name: 'Upgrade notes', about: 'What changed in each release of zrowui, and what to do about it in your code.' },
      guide('zrowui-lib-release', 'Library releases', 'For people who work on zrowui itself: the steps from a version number to a tag.'),
    ],
  },
  {
    name: 'Make a film',
    pages: [
      guide('zrowui-film', 'Films', 'A film is a program: it plays your app on made-up data and writes a video, a loop or a GIF.'),
      guide('zrowui-film-app', 'Filming the app', 'The scenario the app plays, the track of what happens in it, the pointer, the keys and the camera.'),
      guide('zrowui-film-graphics', 'Titles and shaders', 'Transitions between shots, titles and captions, and shaders of your own.'),
      guide('zrowui-film-sound', 'Film sound', 'The sounds of the filmed app, sound files, music written as notes, and the mix.'),
    ],
  },
  {
    name: 'From another language',
    pages: [guide('zrowui-ts', 'TypeScript and Bun', 'The engine as a dynamic library, driven from TypeScript through bun:ffi with generated bindings.')],
  },
];

export const TOOL_PAGES: PageInfo[] = [
  { page: 'packages', name: 'All packages', about: 'Everything in the workspace, by layer. An app needs the first one, and the others are there when you go deeper.' },
  { page: 'cli', name: 'Commands', about: 'zrowui takes pictures of an interface, checks it, measures it and packs it. It is a native program and opens no window to do so.' },
  { page: 'targets', name: 'Platforms', about: 'The window system and the graphics API that zrowui uses on each platform, and the packages behind them.' },
  { page: 'feel', name: 'Sound cues', about: 'The cues that controls play, with their level and the tap that goes along. Press one to hear it.' },
  { page: 'film', name: 'Film shaders', about: 'Transitions and moving grounds that come with the film package.' },
];

/** The types a reader of a package needs first, in the order in which an app meets them. */
export const FIRST_TYPES: Record<string, Record<string, string>> = {
  zrowui_ui: {
    View: 'The tree that a view function returns. Functions such as `col` and `text` make one, and calls on it add keys, events and behaviour.',
    Style: 'The size, the place and the look of a node, as a chain of calls.',
    Theme: 'The colors and corners of the ready-made components. `Theme.dark()` and `Theme.light()` come with the package.',
    UiEvent: 'What the person did: the node, the place, the key, the text.',
    AppConfig: 'The title and the size of the window, and how it is drawn.',
    AppSession: 'An app without a window. It mounts a view, presses and types, draws a frame and saves a picture.',
    App: 'An app that also hears the system and knows the screen it is on. Phone apps are written this way.',
  },
};

/** The way through the 200 functions of the package that apps are made of. */
export const FIRST_FUNCTIONS: Record<string, string[]> = {
  zrowui_ui: ['run', 'col', 'row', 'text', 'primary_button', 'text_input', 'scroll_area', 'virtual_list_of'],
};

export const COMMAND_GROUPS: { name: string; commands: string[] }[] = [
  { name: 'Look and compare', commands: ['shot', 'record', 'audit', 'diff', 'replay'] },
  { name: 'Measure', commands: ['bench', 'stalls'] },
  { name: 'Mobile and export', commands: ['run', 'pack', 'export'] },
  { name: 'Generate code', commands: ['codegen', 'ext-init', 'ext-codegen'] },
  { name: 'Teach an agent', commands: ['install-skills', 'llms'] },
];

export const pageInfo = (page: string): PageInfo | undefined =>
  [...GUIDE_GROUPS.flatMap((g) => g.pages), ...TOOL_PAGES].find((p) => p.page === page);
