import { REPO_URL } from '../landing/data';

export interface Release {
  version: string;
  url: string;
  /** ISO time it came out. */
  at: string;
  early: boolean;
  notes: string;
}

const KEPT = 'zrowui-releases';
const MINUTES = 10;

/** GitHub allows 60 questions an hour from one address, so an answer is kept for a while. */
function kept(): Release[] | undefined {
  try {
    const { at, list } = JSON.parse(sessionStorage.getItem(KEPT) ?? '') as { at: number; list: Release[] };
    return Date.now() - at < MINUTES * 60_000 ? list : undefined;
  } catch {
    return undefined;
  }
}

/** The releases of the engine on GitHub, the newest first. Empty while the repository is private or has none. */
export async function loadReleases(): Promise<Release[]> {
  const before = kept();
  if (before) return before;
  const repo = new URL(REPO_URL).pathname;
  let list: Release[] = [];
  try {
    const answer = await fetch(`https://api.github.com/repos${repo}/releases?per_page=50`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(8000),
    });
    if (answer.ok) {
      const raw = (await answer.json()) as { tag_name: string; html_url: string; published_at: string | null; prerelease: boolean; body: string | null }[];
      list = raw
        .filter((r) => r.published_at)
        .map((r) => ({ version: r.tag_name, url: r.html_url, at: r.published_at!, early: r.prerelease, notes: (r.body ?? '').replace(/\r\n/g, '\n') }))
        .sort((a, b) => b.at.localeCompare(a.at));
    } else if (answer.status !== 404) return [];
  } catch {
    // No network, or GitHub is slow. The next visit asks again.
    return [];
  }
  try {
    sessionStorage.setItem(KEPT, JSON.stringify({ at: Date.now(), list }));
  } catch {
    // Private windows may refuse to keep anything.
  }
  return list;
}
