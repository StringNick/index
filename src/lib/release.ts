import { cache } from "react";
import { browser, type BrowserInfo } from "@/lib/site";

const RELEASES_API =
  "https://api.github.com/repos/zrowdev/browser-releases/releases/latest";

type GithubAsset = {
  name: string;
  browser_download_url: string;
  size: number;
};

function formatSize(bytes: number): string {
  // Decimal megabytes, matching what macOS Finder reports (1 MB = 1,000,000 B).
  const mb = bytes / 1_000_000;
  if (mb >= 1000) return `${(mb / 1000).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

function parseVersion(tag: string): string {
  // Tags can look like "stable/v0.0.1" or "v0.0.1"; take the trailing segment.
  const last = tag.split("/").pop() ?? tag;
  return last.replace(/^v/i, "");
}

/**
 * Latest Zrow Browser release, read from the GitHub releases API at build time
 * and revalidated hourly (ISR). Falls back to the static `browser` config in
 * `lib/site.ts` on any failure, so the build and the page never break offline.
 *
 * Wrapped in React `cache` so the header, footer, and page share a single
 * fetch per render.
 */
export const getBrowserRelease = cache(async (): Promise<BrowserInfo> => {
  try {
    const res = await fetch(RELEASES_API, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "zrow.dev",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(process.env.GITHUB_TOKEN
          ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
          : {}),
      },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return browser;

    const data: { tag_name?: string; assets?: GithubAsset[] } = await res.json();
    const assets = Array.isArray(data.assets) ? data.assets : [];
    const dmg = assets.find((a) => /\.dmg$/i.test(a.name) && a.size > 0);
    if (!dmg || !data.tag_name) return browser;

    return {
      ...browser,
      version: parseVersion(data.tag_name) || browser.version,
      dmgSize: formatSize(dmg.size),
      downloadUrl: dmg.browser_download_url,
    };
  } catch {
    return browser;
  }
});
