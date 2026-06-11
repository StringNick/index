import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BrowserWindow } from "@/components/browser-window";
import { Reveal } from "@/components/reveal";
import { PrimaryButton, SecondaryButton } from "@/components/ui";
import { AppleLogo } from "@/components/icons";
import { ZroIcon } from "@/components/logo";
import { SITE_URL, features, headlineFeatures } from "@/lib/site";
import { getBrowserRelease } from "@/lib/release";

export const metadata: Metadata = {
  title: "Zrow Browser",
  description:
    "Zrow Browser is a native Mac browser built on WebKit: Spaces, Air Traffic Control link routing, Chrome extensions, content blocking, and split view. Download the macOS .dmg.",
  alternates: { canonical: "/browser" },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/browser`,
    title: "Zrow Browser — a native Mac browser, built on WebKit",
    description:
      "Spaces, link routing, Chrome extensions, and split view. Lighter than Chromium. Download for macOS.",
  },
};

export default async function BrowserPage() {
  const browser = await getBrowserRelease();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: browser.name,
    applicationCategory: "BrowserApplication",
    operatingSystem: `${browser.minMacOS}+`,
    softwareVersion: browser.version,
    url: `${SITE_URL}/browser`,
    downloadUrl: browser.downloadUrl,
    description: browser.description,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />
      <main id="main">
        {/* Hero */}
        <section className="mx-auto max-w-[1120px] px-5 pb-16 pt-16 text-center sm:px-8 sm:pt-24">
          <div
            data-rise
            className="inline-flex items-center gap-2.5 rounded-full border border-border bg-surface/60 py-1.5 pl-1.5 pr-4"
          >
            <ZroIcon idPrefix="hero" className="size-6 rounded-md" />
            <span className="text-sm font-medium text-ink-muted">
              {browser.name}
            </span>
          </div>

          <h1
            data-rise
            style={{ "--rise-delay": "100ms" } as CSSProperties}
            className="mx-auto mt-7 max-w-[18ch] text-balance text-[clamp(2.4rem,5.4vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-ink"
          >
            A native Mac browser, built on WebKit.
          </h1>
          <p
            data-rise
            style={{ "--rise-delay": "200ms" } as CSSProperties}
            className="mx-auto mt-6 max-w-[40rem] text-pretty text-[1.125rem] leading-[1.6] text-ink-muted"
          >
            Spaces keep your contexts apart, Air Traffic Control routes links
            where they belong, and the Chrome extensions you rely on, password
            managers included, just work. All on WKWebView, so it stays light on
            memory and battery.
          </p>

          <div
            data-rise
            style={{ "--rise-delay": "300ms" } as CSSProperties}
            className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <PrimaryButton href={browser.downloadUrl}>
              <AppleLogo className="size-[18px]" />
              Download for macOS
            </PrimaryButton>
            <SecondaryButton href={browser.releasesUrl} target="_blank" rel="noreferrer">
              All releases
              <ArrowUpRight className="size-[17px]" strokeWidth={2.1} />
            </SecondaryButton>
          </div>

          <div
            data-rise
            style={{ "--rise-delay": "400ms" } as CSSProperties}
            className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 font-mono text-xs text-ink-faint"
          >
            <span>v{browser.version}</span>
            <span className="text-ink/20">/</span>
            <span>{browser.dmgSize}</span>
            <span className="text-ink/20">/</span>
            <span>{browser.minMacOS}+</span>
            <span className="text-ink/20">/</span>
            <a
              href={browser.issuesUrl}
              target="_blank"
              rel="noreferrer"
              className="text-ink-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              Report an issue
            </a>
          </div>

          <div
            data-rise
            style={{ "--rise-delay": "320ms" } as CSSProperties}
            className="mx-auto mt-16 max-w-[920px]"
          >
            <BrowserWindow />
          </div>
        </section>

        {/* Headline capabilities */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8 sm:py-24">
            <div className="divide-y divide-border">
              {headlineFeatures.map((feature, i) => (
                <Reveal key={feature.key} delay={i * 80}>
                  <div className="grid grid-cols-1 gap-4 py-9 first:pt-0 last:pb-0 md:grid-cols-[0.9fr_1.1fr] md:gap-12">
                    <div>
                      <span className="font-mono text-[0.72rem] uppercase tracking-[0.14em] text-accent">
                        {feature.label}
                      </span>
                      <h2 className="mt-3 text-balance text-[clamp(1.5rem,3vw,2.1rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
                        {feature.title}
                      </h2>
                    </div>
                    <p className="max-w-[42ch] self-center text-pretty text-[1.0625rem] leading-[1.65] text-ink-muted">
                      {feature.body}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Everything else */}
        <section className="border-t border-border bg-bg-2/50">
          <div className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8 sm:py-24">
            <Reveal>
              <h2 className="max-w-[30rem] text-balance text-[clamp(1.6rem,3.2vw,2.4rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink">
                And the details that make it daily.
              </h2>
            </Reveal>

            <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, i) => (
                <Reveal
                  key={feature.title}
                  delay={(i % 3) * 70}
                  className={
                    i === features.length - 1
                      ? "sm:col-span-2 lg:col-span-1"
                      : ""
                  }
                >
                  <div className="flex h-full gap-4 bg-bg-2 p-6 sm:p-7">
                    <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md border border-border bg-surface px-2 py-1 font-mono text-[0.68rem] text-accent">
                      {feature.label}
                    </span>
                    <div>
                      <h3 className="text-[1.05rem] font-semibold tracking-[-0.01em] text-ink">
                        {feature.title}
                      </h3>
                      <p className="mt-1.5 text-[0.93rem] leading-[1.55] text-ink-muted">
                        {feature.body}
                      </p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Download */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-[1120px] px-5 py-20 text-center sm:px-8 sm:py-24">
            <Reveal>
              <h2 className="mx-auto max-w-[26rem] text-balance text-[clamp(1.75rem,3.4vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink">
                Download Zrow Browser.
              </h2>
              <p className="mx-auto mt-4 max-w-[26rem] text-[1.0625rem] leading-[1.6] text-ink-muted">
                Version {browser.version}, a {browser.dmgSize} disk image for{" "}
                {browser.minMacOS} or later.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <PrimaryButton href={browser.downloadUrl}>
                  <AppleLogo className="size-[18px]" />
                  Download for macOS
                </PrimaryButton>
                <SecondaryButton
                  href={browser.releasesUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  All releases
                  <ArrowUpRight className="size-[17px]" strokeWidth={2.1} />
                </SecondaryButton>
              </div>
              <p className="mt-6 text-sm text-ink-faint">
                Something broken?{" "}
                <a
                  href={browser.issuesUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink-muted underline underline-offset-4 transition-colors hover:text-ink"
                >
                  Report an issue
                </a>
                .
              </p>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
