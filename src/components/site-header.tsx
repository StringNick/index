import Link from "next/link";
import { Download } from "lucide-react";
import { ZroIcon } from "@/components/logo";
import { GithubMark } from "@/components/icons";
import { getBrowserRelease } from "@/lib/release";

export async function SiteHeader() {
  const browser = await getBrowserRelease();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5"
          aria-label="Zrow home"
        >
          <ZroIcon idPrefix="hdr" className="size-7 rounded-[7px]" />
          <span className="text-[0.98rem] font-semibold tracking-tight text-ink">
            Zrow
          </span>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/browser"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink sm:block"
          >
            Browser
          </Link>
          <a
            href={browser.repoUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Zrow Browser on GitHub"
            className="flex size-9 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <GithubMark className="size-[18px]" />
          </a>
          <a
            href={browser.downloadUrl}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink transition-colors duration-300 hover:bg-accent-hover"
          >
            <Download className="size-4" strokeWidth={2.4} />
            <span>Download</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
