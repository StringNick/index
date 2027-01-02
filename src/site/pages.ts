// The pages of the site beside the generated ones of the docs. A new page is a folder with an index.html, and one entry here:
// it gets its head tags, its text in the HTML, a place in sitemap.xml and the checks of scripts/check-site.ts.

export const SITE = 'https://ui.zrow.dev';

/** What a search engine and a link preview are told about a page. */
export interface PageMeta {
  /** With a slash at both ends. The file is `<path>index.html`. */
  path: string;
  title: string;
  description: string;
  /** The picture of a link, `public/share/<share>.jpg`, 1200 by 630. */
  share: string;
  /** What the picture shows, for who does not see it. */
  shareAlt: string;
  /** The way to the page: names and paths, the page itself last. The front page has none. */
  crumbs?: [string, string][];
  /** The page works, but does not belong in search results. */
  noindex?: boolean;
}

export const SHARE = {
  home: { share: 'home', shareAlt: 'zrowui: The UI engine for apps that feel instant. Two small pixel creatures walk along a hill at dusk.' },
  docs: { share: 'docs', shareAlt: 'zrowui docs: Build an app with zrowui.' },
  reference: { share: 'reference', shareAlt: 'zrowui reference: Every package, type and command.' },
  compare: { share: 'compare', shareAlt: 'zrowui next to Rune, NSH and MyGo: four engines, the same ten scenes, one Mac.' },
  changelog: { share: 'changelog', shareAlt: 'zrowui changelog: What is new in zrowui.' },
  material: { share: 'material', shareAlt: 'zrowui: Material 3, live in the page.' },
  fluid: { share: 'fluid', shareAlt: 'zrowui Fluid Functionalism: Fluid motion, live in the page.' },
  liquid: { share: 'liquid', shareAlt: 'zrowui Liquid Glass: Liquid Glass, live in the page.' },
};

export const PAGES: PageMeta[] = [
  {
    path: '/',
    title: 'zrowui, open source native UI library for Blood',
    description: 'Build native apps in Blood with one view tree for macOS, Windows, Linux, iOS, Android and the web, drawn on the GPU. MIT. Try a desktop app live in the page.',
    ...SHARE.home,
  },
  {
    path: '/docs/',
    title: 'zrowui docs, build a native app in Blood',
    description: 'How to build an app with zrowui: a quickstart, guides from the first view to a release, and a page for every public type, function and command.',
    ...SHARE.docs,
    crumbs: [['Docs', '/docs/']],
  },
  {
    path: '/compare/',
    title: 'Native UI engines compared: zrowui, Rune, NSH, MyGo, Expo',
    description: 'Benchmarks of native UI engines on a Mac, on Linux and on an Android phone: start, memory and the cost of a frame. All numbers, also the ones we lose.',
    ...SHARE.compare,
    crumbs: [['Comparison', '/compare/']],
  },
  {
    path: '/changelog/',
    title: 'zrowui changelog, releases and what is new',
    description: 'Every release of zrowui, the native UI library for Blood: what is new, what got faster and what to check before you update.',
    ...SHARE.changelog,
    crumbs: [['Changelog', '/changelog/']],
  },
  {
    path: '/material/',
    title: 'Material 3 components in Blood, a live gallery',
    description: 'Material Design 3 for native apps in Blood: 38 components ported from Material Components for Android to zrowui, live in the page as WebAssembly.',
    ...SHARE.material,
    crumbs: [['Material 3 gallery', '/material/']],
  },
  {
    path: '/material/full/',
    title: 'Material 3 gallery, full screen',
    description: 'The Material 3 gallery of zrowui across the whole window, run as WebAssembly. It follows the size of the window and works on a phone.',
    ...SHARE.material,
    // Nothing but a canvas. The page before it has the words.
    noindex: true,
    crumbs: [['Material 3 gallery', '/material/'], ['Full screen', '/material/full/']],
  },
  {
    path: '/fluid/',
    title: 'Fluid Functionalism in Blood, a live gallery',
    description: 'An independent port of the Fluid Functionalism components to native apps in Blood with zrowui. Try the whole gallery live in the page as WebAssembly.',
    ...SHARE.fluid,
    crumbs: [['Fluid Functionalism gallery', '/fluid/']],
  },
  {
    path: '/fluid/full/',
    title: 'Fluid Functionalism gallery, full screen',
    description: 'The Fluid Functionalism gallery of zrowui across the whole window, run as WebAssembly. It follows the size of the window and works on a phone.',
    ...SHARE.fluid,
    noindex: true,
    crumbs: [['Fluid Functionalism gallery', '/fluid/'], ['Full screen', '/fluid/full/']],
  },
  {
    path: '/liquid/',
    title: 'Liquid Glass components in Blood, a live gallery',
    description: 'An independent Liquid Glass component kit for phone, tablet and desktop in Blood with zrowui. Try the whole gallery live in the page as WebAssembly.',
    ...SHARE.liquid,
    crumbs: [['Liquid Glass gallery', '/liquid/']],
  },
  {
    path: '/liquid/full/',
    title: 'Liquid Glass gallery, full screen',
    description: 'The Liquid Glass gallery of zrowui across the whole window, run as WebAssembly. It follows the size of the window and works on a phone.',
    ...SHARE.liquid,
    noindex: true,
    crumbs: [['Liquid Glass gallery', '/liquid/'], ['Full screen', '/liquid/full/']],
  },
];

/** The file of a page, seen from the root of the project and of `dist`. */
export const fileOf = (path: string): string => `${path.slice(1)}index.html`;
