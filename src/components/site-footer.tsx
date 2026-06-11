import Link from "next/link";
import { ZroMark } from "@/components/logo";
import { GithubMark } from "@/components/icons";
import { site } from "@/lib/site";
import { getBrowserRelease } from "@/lib/release";

export async function SiteFooter() {
  const browser = await getBrowserRelease();
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-8 px-5 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <ZroMark className="size-6 text-ink" />
          <div className="text-sm">
            <p className="font-medium text-ink">{site.name}</p>
            <p className="text-ink-faint">{site.tagline}</p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-muted">
          <Link href="/browser" className="transition-colors hover:text-ink">
            Browser
          </Link>
          <a
            href={browser.releasesUrl}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-ink"
          >
            Releases
          </a>
          <a
            href={browser.issuesUrl}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-ink"
          >
            Report an issue
          </a>
          <a
            href={browser.repoUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub"
            className="transition-colors hover:text-ink"
          >
            <GithubMark className="size-[17px]" />
          </a>
        </nav>
      </div>

      <div className="mx-auto max-w-[1120px] px-5 pb-10 sm:px-8">
        <p className="font-mono text-xs text-ink-faint">
          v{browser.version} · {browser.minMacOS}+ · © {site.name}
        </p>
      </div>
    </footer>
  );
}
