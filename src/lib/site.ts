export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://zrow.dev";

export const site = {
  name: "Zrow",
  url: SITE_URL,
  tagline: "Native macOS tools.",
  description:
    "Zrow builds a small number of native macOS tools. The flagship is Zrow Browser, a native Mac browser built on WebKit, not Chromium.",
} as const;

export type BrowserInfo = {
  name: string;
  version: string;
  dmgSize: string;
  minMacOS: string;
  description: string;
  downloadUrl: string;
  releasesUrl: string;
  issuesUrl: string;
  repoUrl: string;
};

/**
 * Static fallback used when the GitHub releases API is unreachable (offline
 * build, rate limit, outage). `getBrowserRelease()` in `lib/release.ts` fetches
 * the live values and merges them over this. Keep this in sync with the latest
 * shipped release so the site is correct even without network.
 */
export const browser: BrowserInfo = {
  name: "Zrow Browser",
  version: "0.0.1",
  dmgSize: "139 MB",
  minMacOS: "macOS 14",
  description:
    "A native Mac browser built on WebKit. Spaces, link routing, Chrome extensions, and a built-in Brave ad blocker, lighter on memory and battery than Chromium.",
  downloadUrl:
    "https://github.com/zrowdev/browser-releases/releases/download/stable/v0.0.1/Zrow.Browser-0.0.1-macOS.dmg",
  releasesUrl: "https://github.com/zrowdev/browser-releases/releases",
  issuesUrl: "https://github.com/zrowdev/browser-releases/issues/new",
  repoUrl: "https://github.com/zrowdev/browser-releases",
};

/** The three capabilities that define the browser. */
export const headlineFeatures = [
  {
    key: "spaces",
    label: "Spaces",
    title: "Spaces, each with its own tint",
    body: "Keep work, side projects, and the rest in separate themed Spaces. Each carries its own color and set of tabs, so switching context is a glance, not a hunt.",
  },
  {
    key: "atc",
    label: "Air Traffic Control",
    title: "Links land where they belong",
    body: "Write rules once and Air Traffic Control routes every opened link into the right Space automatically. A GitHub link opens in work; a recipe opens in personal.",
  },
  {
    key: "extensions",
    label: "Extensions",
    title: "Chrome extensions, including your password manager",
    body: "Real Manifest V3 support through WKWebExtension. It is not full Chrome parity yet, but the extensions people depend on most already work, 1Password and NordPass included.",
  },
  {
    key: "webkit",
    label: "WKWebView",
    title: "Native WebKit, not Chromium",
    body: "Built on SwiftUI and WKWebView, the same engine as Safari. It uses less memory and less battery than a Chromium shell, and it feels like a Mac app because it is one.",
  },
] as const;

/** The three experience highlights teased on the home page. */
export const homeHighlights = headlineFeatures.filter(
  (f) => f.key !== "webkit",
);

/** The supporting feature set, shown as a compact definition list. */
export const features = [
  {
    label: "⌘",
    title: "Command bar",
    body: "One keystroke jumps to any tab, Space, or URL. Type, don't reach for the mouse.",
  },
  {
    label: "Brave",
    title: "Built-in ad blocker",
    body: "A built-in ad and tracker blocker powered by Brave's blocking engine, on by default. Pages load lighter from the first visit.",
  },
  {
    label: "⌥ Split",
    title: "Split view",
    body: "Put two pages side by side inside one tab when you need to read and write at once.",
  },
  {
    label: "Sidebar",
    title: "Sidebar that holds the shape of your day",
    body: "Essentials, pinned tabs, and a live tab tree, all in one quiet column you can collapse.",
  },
  {
    label: "Idle",
    title: "Tab suspension",
    body: "Idle tabs sleep to free memory, then wake instantly when you come back to them.",
  },
  {
    label: "Profiles",
    title: "Profiles",
    body: "Separate cookies, logins, and history per profile. Keep accounts cleanly apart.",
  },
  {
    label: "Glance",
    title: "Glance overlay",
    body: "Peek at a link in a floating overlay without losing the page you are on.",
  },
  {
    label: "Search",
    title: "Tab search",
    body: "Find any open tab by title or URL, across every Space, in a single search.",
  },
  {
    label: "Sparkle",
    title: "Automatic updates",
    body: "Sparkle keeps the browser current in the background. New versions arrive without a download trip.",
  },
] as const;
