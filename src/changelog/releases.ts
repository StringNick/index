import { REPO_IS_PUBLIC, REPO_URL } from '../landing/data';
import written from '../releases.json';

export interface Release {
  version: string;
  url: string;
  /** ISO time it came out. */
  at: string;
  early: boolean;
  notes: string;
}

interface FromGitHub {
  tag_name: string;
  html_url: string;
  published_at: string | null;
  prerelease: boolean;
  body: string | null;
}

/** What GitHub answers, the newest first. A draft has no time and stays out. */
export function releasesOf(raw: FromGitHub[]): Release[] {
  return raw
    .filter((r) => r.published_at)
    .map((r) => ({ version: r.tag_name, url: r.html_url, at: r.published_at!, early: r.prerelease, notes: (r.body ?? '').replace(/\r\n/g, '\n').trim() }))
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** The releases as they were when this site was built (`bun run gen:releases`). */
export const RELEASES: Release[] = written;

const KEPT = 'zrowui-releases';
const MINUTES = 3;

/** GitHub allows 60 questions an hour from one address, so an answer is kept for a while. */
function kept(): Release[] | undefined {
  try {
    const { at, list } = JSON.parse(sessionStorage.getItem(KEPT) ?? '') as { at: number; list: Release[] };
    return Date.now() - at < MINUTES * 60_000 ? list : undefined;
  } catch {
    return undefined;
  }
}

/** An answer may be older than this site, and then it does not know the newest releases yet. */
const withBuilt = (list: Release[]): Release[] => [...RELEASES.filter((r) => r.at > list[0].at), ...list];

/** The releases on GitHub now, or those of the build when GitHub does not tell: it is silent about a private repository. */
export async function loadReleases(): Promise<Release[]> {
  if (!REPO_IS_PUBLIC) return RELEASES;
  const before = kept();
  if (before?.length) return withBuilt(before);
  try {
    const answer = await fetch(`https://api.github.com/repos${new URL(REPO_URL).pathname}/releases?per_page=50`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(8000),
    });
    const list = answer.ok ? releasesOf((await answer.json()) as FromGitHub[]) : [];
    if (!list.length) return RELEASES;
    try {
      sessionStorage.setItem(KEPT, JSON.stringify({ at: Date.now(), list }));
    } catch {
      // Private windows may refuse to keep anything.
    }
    return withBuilt(list);
  } catch {
    // No network, or GitHub is slow. The next visit asks again.
    return RELEASES;
  }
}

/** What came out after this site was built, the newest first. */
export async function newReleases(): Promise<Release[]> {
  const list = await loadReleases();
  return list.filter((r) => r.at > RELEASES[0].at && r.version !== RELEASES[0].version);
}

/** The upgrade guides of these releases, from the repository. A release without one is left out. */
export async function loadGuides(list: Release[]): Promise<{ version: string; file: string; content: string }[]> {
  const all = await Promise.all(
    list.map(async ({ version }) => {
      const file = `upgrades/${version}.txt`;
      try {
        const answer = await fetch(`https://raw.githubusercontent.com${new URL(REPO_URL).pathname}/${version}/${file}`, { signal: AbortSignal.timeout(8000) });
        return answer.ok ? [{ version, file, content: await answer.text() }] : [];
      } catch {
        return [];
      }
    }),
  );
  return all.flat();
}
