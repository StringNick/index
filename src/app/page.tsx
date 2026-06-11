import Link from "next/link";
import { ArrowUpRight, Download } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BrowserWindow } from "@/components/browser-window";
import { Reveal } from "@/components/reveal";
import { PrimaryButton, SecondaryButton } from "@/components/ui";
import { AppleLogo } from "@/components/icons";
import { homeHighlights } from "@/lib/site";
import { getBrowserRelease } from "@/lib/release";

export default async function HomePage() {
  const browser = await getBrowserRelease();
  return (
    <>
      <SiteHeader />
      <main id="main">
        {/* Hero */}
        <section className="relative mx-auto max-w-[1120px] px-5 pb-20 pt-16 sm:px-8 sm:pt-24">
          <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-[1.04fr_1fr] lg:gap-12">
            <div>
              <h1
                data-rise
                style={{ "--rise-delay": "60ms" } as React.CSSProperties}
                className="text-balance text-[clamp(2.5rem,5.6vw,4.5rem)] font-semibold leading-[1.03] tracking-[-0.03em] text-ink"
              >
                Native software, built for the Mac.
              </h1>
              <p
                data-rise
                style={{ "--rise-delay": "180ms" } as React.CSSProperties}
                className="mt-6 max-w-[34rem] text-pretty text-[1.125rem] leading-[1.65] text-ink-muted"
              >
                Zrow makes a small number of tools that feel like the Mac they
                run on. No Electron, no Chromium wrapper. The flagship is{" "}
                <span className="text-ink">Zrow Browser</span>.
              </p>

              <div
                data-rise
                style={{ "--rise-delay": "300ms" } as React.CSSProperties}
                className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center"
              >
                <PrimaryButton href="/browser">
                  Explore Zrow Browser
                  <ArrowUpRight
                    className="size-[18px] transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    strokeWidth={2.2}
                  />
                </PrimaryButton>
                <SecondaryButton href={browser.downloadUrl}>
                  <Download className="size-[18px]" strokeWidth={2.1} />
                  Download for macOS
                </SecondaryButton>
              </div>

              <div
                data-rise
                style={{ "--rise-delay": "420ms" } as React.CSSProperties}
                className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs text-ink-faint"
              >
                <span>Built on WebKit</span>
                <span className="text-ink/20">/</span>
                <span>{browser.minMacOS}+</span>
                <span className="text-ink/20">/</span>
                <span>v{browser.version}</span>
              </div>
            </div>

            <div
              data-rise
              style={{ "--rise-delay": "260ms" } as React.CSSProperties}
              className="lg:pl-4"
            >
              <BrowserWindow />
            </div>
          </div>
        </section>

        {/* The product */}
        <section className="border-y border-border bg-bg-2/50">
          <div className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8 sm:py-24">
            <Reveal className="max-w-[40rem]">
              <h2 className="text-balance text-[clamp(1.75rem,3.4vw,2.7rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink">
                The browser, reimagined as a Mac app.
              </h2>
              <p className="mt-4 max-w-[36rem] text-pretty text-[1.0625rem] leading-[1.65] text-ink-muted">
                Spaces to keep your work apart, rules that route links where they
                belong, and the Chrome extensions you already rely on. Here is
                where it starts.
              </p>
            </Reveal>

            <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-3">
              {homeHighlights.map((feature, i) => (
                <Reveal key={feature.key} delay={i * 90}>
                  <div className="flex h-full flex-col bg-bg-2 p-6 sm:p-7">
                    <span className="font-mono text-[0.7rem] uppercase tracking-[0.14em] text-accent">
                      {feature.label}
                    </span>
                    <h3 className="mt-5 text-[1.18rem] font-semibold tracking-[-0.015em] text-ink">
                      {feature.title}
                    </h3>
                    <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-ink-muted">
                      {feature.body}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal delay={120}>
              <div className="mt-8">
                <Link
                  href="/browser"
                  className="group inline-flex items-center gap-1.5 text-[0.95rem] font-medium text-ink transition-colors hover:text-accent"
                >
                  See everything in Zrow Browser
                  <ArrowUpRight
                    className="size-[18px] transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    strokeWidth={2.2}
                  />
                </Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Why native */}
        <section className="mx-auto max-w-[1120px] px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-[0.85fr_1fr] lg:gap-16">
            <Reveal>
              <h2 className="text-balance text-[clamp(1.75rem,3.4vw,2.7rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink">
                Why we build native.
              </h2>
            </Reveal>
            <Reveal delay={120}>
              <dl className="divide-y divide-border">
                {whyNative.map((item) => (
                  <div
                    key={item.title}
                    className="flex flex-col gap-1.5 py-5 first:pt-0 sm:flex-row sm:gap-8"
                  >
                    <dt className="shrink-0 text-[1.0625rem] font-medium text-ink sm:w-48">
                      {item.title}
                    </dt>
                    <dd className="text-[0.975rem] leading-[1.6] text-ink-muted">
                      {item.body}
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </section>

        {/* Download band */}
        <section className="border-t border-border bg-bg-2/50">
          <div className="mx-auto max-w-[1120px] px-5 py-20 text-center sm:px-8 sm:py-24">
            <Reveal>
              <h2 className="mx-auto max-w-[28rem] text-balance text-[clamp(1.75rem,3.4vw,2.6rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-ink">
                Try Zrow Browser on your Mac.
              </h2>
              <p className="mx-auto mt-4 max-w-[24rem] text-[1.0625rem] leading-[1.6] text-ink-muted">
                Free download. {browser.dmgSize} disk image, {browser.minMacOS}{" "}
                or later.
              </p>
              <div className="mt-8 flex justify-center">
                <PrimaryButton href={browser.downloadUrl}>
                  <AppleLogo className="size-[18px]" />
                  Download for macOS
                </PrimaryButton>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

const whyNative = [
  {
    title: "Lighter by default",
    body: "WKWebView shares the engine the system already runs, so Zrow uses less memory and less battery than a Chromium-based browser.",
  },
  {
    title: "It feels like macOS",
    body: "SwiftUI under the hood means native gestures, native windows, and the responsiveness you expect from a Mac app, not a web page in a frame.",
  },
  {
    title: "A focused set of tools",
    body: "We would rather ship a few things that are genuinely good than a suite that is merely fine. The browser is where that starts.",
  },
];
