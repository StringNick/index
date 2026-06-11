import { Command } from "lucide-react";

/**
 * A schematic of Zrow Browser: themed Spaces sidebar, command bar, and a
 * split-view content area. Stylized brand visual, not a screenshot, so the
 * whole thing is decorative for assistive tech (the copy beside it carries the
 * meaning).
 */
export function BrowserWindow({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <div className="ambient-glow pointer-events-none absolute -inset-10 -z-10 rounded-[40px] bg-[radial-gradient(50%_50%_at_60%_35%,rgba(84,205,189,0.22),transparent_70%)] blur-2xl" />

      <div className="overflow-hidden rounded-[14px] border border-border-strong bg-surface shadow-[0_40px_120px_-30px_rgba(0,0,0,0.7)]">
        {/* Title bar */}
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <div className="flex gap-1.5">
            <span className="size-3 rounded-full bg-[#ff5f57]/80" />
            <span className="size-3 rounded-full bg-[#febc2e]/80" />
            <span className="size-3 rounded-full bg-[#28c840]/80" />
          </div>
          <div className="ml-2 flex h-7 flex-1 items-center gap-2 rounded-lg border border-border bg-bg/60 px-3">
            <Command className="size-3.5 text-accent" strokeWidth={2.2} />
            <div className="h-1.5 w-40 rounded-full bg-ink/15" />
          </div>
        </div>

        <div className="flex">
          {/* Sidebar */}
          <div className="w-[150px] shrink-0 space-y-4 border-r border-border bg-bg-2 p-3 sm:w-[168px]">
            <div className="space-y-2">
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
                Spaces
              </div>
              <div className="flex gap-1.5">
                <span className="size-5 rounded-md bg-[rgba(84,205,189,0.22)] ring-1 ring-accent/70" />
                <span className="size-5 rounded-md bg-[rgba(224,170,90,0.18)]" />
                <span className="size-5 rounded-md bg-[rgba(150,130,230,0.18)]" />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <span key={i} className="aspect-square rounded-md bg-ink/[0.06]" />
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-2 rounded-md bg-[rgba(84,205,189,0.1)] px-2 py-1.5">
                <span className="size-1.5 rounded-full bg-accent" />
                <span className="h-1.5 flex-1 rounded-full bg-ink/25" />
              </div>
              {[0.6, 0.8, 0.45].map((w, i) => (
                <div key={i} className="flex items-center gap-2 px-2 py-1.5">
                  <span className="size-1.5 rounded-full bg-ink/20" />
                  <span
                    className="h-1.5 rounded-full bg-ink/12"
                    style={{ width: `${w * 100}%` }}
                  />
                </div>
              ))}
              <div className="flex items-center gap-2 pl-5 pr-2 py-1.5">
                <span className="size-1.5 rounded-full bg-ink/15" />
                <span className="h-1.5 w-1/2 rounded-full bg-ink/10" />
              </div>
            </div>
          </div>

          {/* Content: split view */}
          <div className="flex flex-1">
            <div className="flex-1 space-y-3 p-4 sm:p-5">
              <div className="h-2.5 w-1/2 rounded-full bg-ink/25" />
              <div className="h-24 rounded-lg bg-gradient-to-br from-[rgba(84,205,189,0.12)] to-[rgba(35,76,80,0.18)] ring-1 ring-border" />
              <div className="space-y-2">
                <div className="h-1.5 w-full rounded-full bg-ink/10" />
                <div className="h-1.5 w-[88%] rounded-full bg-ink/10" />
                <div className="h-1.5 w-[72%] rounded-full bg-ink/10" />
              </div>
            </div>
            <div className="hidden w-px bg-border sm:block" />
            <div className="hidden flex-1 space-y-3 p-5 sm:block">
              <div className="h-2.5 w-2/5 rounded-full bg-ink/20" />
              <div className="space-y-2">
                <div className="h-1.5 w-full rounded-full bg-ink/[0.08]" />
                <div className="h-1.5 w-[80%] rounded-full bg-ink/[0.08]" />
                <div className="h-1.5 w-[90%] rounded-full bg-ink/[0.08]" />
                <div className="h-1.5 w-[64%] rounded-full bg-ink/[0.08]" />
              </div>
              <div className="h-16 rounded-lg bg-ink/[0.04] ring-1 ring-border" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
