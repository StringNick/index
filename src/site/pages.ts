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
}

export const SHARE = {
  home: { share: 'home', shareAlt: 'zrowui: The UI engine for apps that feel instant. Two small pixel creatures walk along a hill at dusk.' },
  docs: { share: 'docs', shareAlt: 'zrowui docs: Build an app with zrowui.' },
  reference: { share: 'reference', shareAlt: 'zrowui reference: Every package, type and command.' },
  compare: { share: 'compare', shareAlt: 'zrowui next to Rune, NSH and MyGo: four engines, the same four scenes, one Mac.' },
  changelog: { share: 'changelog', shareAlt: 'zrowui changelog: What is new in zrowui.' },
};

export const PAGES: PageMeta[] = [
  {
    path: '/',
    title: 'zrowui, the UI engine for apps that feel instant',
    description: 'A GPU UI engine in pure Blood. One view tree for macOS, Linux, Windows, iOS, Android and the web. Try a full desktop app live in the page.',
    ...SHARE.home,
  },
  {
    path: '/docs/',
    title: 'zrowui docs',
    description: 'How to build an app with zrowui: a quickstart, guides from the first view to a release, and a page for every public type, function and command.',
    ...SHARE.docs,
    crumbs: [['Docs', '/docs/']],
  },
  {
    path: '/compare/',
    title: 'zrowui compared with Rune, NSH and MyGo',
    description: 'Start, memory and the cost of a frame of four engines for native apps, measured with the same scenes on one Mac. All numbers, also the ones we lose.',
    ...SHARE.compare,
    crumbs: [['Comparison', '/compare/']],
  },
  {
    path: '/changelog/',
    title: 'zrowui changelog',
    description: 'What is new in zrowui, what got faster and what to check before you update.',
    ...SHARE.changelog,
    crumbs: [['Changelog', '/changelog/']],
  },
  {
    path: '/material/',
    title: 'Material 3 gallery, built with zrowui',
    description: 'The Material 3 components of Material Components for Android, ported to zrowui and run in the page as WebAssembly. A live gallery of 38 demos.',
    ...SHARE.home,
    shareAlt: 'The Material 3 gallery of zrowui in a window, running as WebAssembly in the page.',
    crumbs: [['Material 3 gallery', '/material/']],
  },
  {
    path: '/material/full/',
    title: 'Material 3 gallery, full screen',
    description: 'The Material 3 gallery of zrowui across the whole window, run as WebAssembly. It follows the size of the window and works on a phone.',
    ...SHARE.home,
    shareAlt: 'The Material 3 gallery of zrowui across the whole window, running as WebAssembly.',
    crumbs: [['Material 3 gallery', '/material/'], ['Full screen', '/material/full/']],
  },
];

/** The file of a page, seen from the root of the project and of `dist`. */
export const fileOf = (path: string): string => `${path.slice(1)}index.html`;
