import type { ComponentProps, ReactNode } from "react";

/** Primary call to action: the reserved teal fill. */
export function PrimaryButton({
  children,
  className = "",
  ...props
}: { children: ReactNode } & ComponentProps<"a">) {
  return (
    <a
      {...props}
      className={`group inline-flex h-12 items-center justify-center gap-2.5 rounded-[10px] bg-accent px-5 text-[0.95rem] font-semibold text-accent-ink transition-[transform,background-color,box-shadow] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_40px_-12px_rgba(84,205,189,0.6)] ${className}`}
    >
      {children}
    </a>
  );
}

/** Secondary action: quiet, hairline border. */
export function SecondaryButton({
  children,
  className = "",
  ...props
}: { children: ReactNode } & ComponentProps<"a">) {
  return (
    <a
      {...props}
      className={`group inline-flex h-12 items-center justify-center gap-2 rounded-[10px] border border-border-strong px-5 text-[0.95rem] font-medium text-ink transition-colors duration-300 ease-[var(--ease-out-expo)] hover:border-ink-faint hover:bg-surface ${className}`}
    >
      {children}
    </a>
  );
}
