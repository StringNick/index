/**
 * Brand marks, derived from ~/Projects/browser/AppIcon/ZroLogo.svg and
 * ZroAppIcon.svg. ZroMark is the monochrome horizon (inherits currentColor);
 * ZroIcon is the full teal app-icon tile.
 */

type MarkProps = {
  className?: string;
  title?: string;
};

export function ZroMark({ className, title = "Zrow" }: MarkProps) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={className}
      role="img"
      aria-label={title}
      fill="currentColor"
    >
      <path d="M255.7 586.8a256.3 256.3 0 0 1 512.6 0v41.6h-58.9v-41.6a197.4 197.4 0 0 0-394.8 0v41.6h-58.9z" />
      <path d="M176 736.8c92.6-75.8 205-116.9 336-116.9s243.4 41.1 336 116.9c-96.3-42.3-208.3-65.5-336-65.5s-239.7 23.2-336 65.5z" />
    </svg>
  );
}

type IconProps = {
  className?: string;
  idPrefix?: string;
  title?: string;
};

export function ZroIcon({
  className,
  idPrefix = "zi",
  title = "Zrow Browser",
}: IconProps) {
  const tile = `${idPrefix}-tile`;
  const sheen = `${idPrefix}-sheen`;
  const mark = `${idPrefix}-mark`;
  const edge = `${idPrefix}-edge`;
  const clip = `${idPrefix}-clip`;
  return (
    <svg
      viewBox="0 0 1024 1024"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient
          id={tile}
          x1="180"
          y1="92"
          x2="844"
          y2="932"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#436b6b" />
          <stop offset="0.5" stopColor="#234c50" />
          <stop offset="1" stopColor="#153438" />
        </linearGradient>
        <linearGradient
          id={sheen}
          x1="256"
          y1="96"
          x2="768"
          y2="772"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="0.34" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.1" />
        </linearGradient>
        <linearGradient
          id={mark}
          x1="276"
          y1="262"
          x2="748"
          y2="756"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.58" stopColor="#f4f1ea" />
          <stop offset="1" stopColor="#dce7e8" />
        </linearGradient>
        <linearGradient
          id={edge}
          x1="172"
          y1="661"
          x2="852"
          y2="661"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.52" stopColor="#f8f6f0" />
          <stop offset="1" stopColor="#d4e0e2" />
        </linearGradient>
        <clipPath id={clip}>
          <rect x="64" y="64" width="896" height="896" rx="206" ry="206" />
        </clipPath>
      </defs>
      <rect
        x="64"
        y="64"
        width="896"
        height="896"
        rx="206"
        ry="206"
        fill={`url(#${tile})`}
      />
      <g clipPath={`url(#${clip})`}>
        <rect x="64" y="64" width="896" height="896" fill={`url(#${sheen})`} />
        <path
          d="M64 124c155 24 755-42 896 62"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.2"
          strokeWidth="3"
        />
        <path
          d="M118 943c224-22 551 16 788-23"
          fill="none"
          stroke="#061c20"
          strokeOpacity="0.35"
          strokeWidth="5"
        />
      </g>
      <rect
        x="66.5"
        y="66.5"
        width="891"
        height="891"
        rx="203.5"
        ry="203.5"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.16"
        strokeWidth="5"
      />
      <path
        fill={`url(#${mark})`}
        d="M259 575.5a253 253 0 0 1 506 0v41h-58v-41a195 195 0 0 0-390 0v41h-58z"
      />
      <path
        fill={`url(#${edge})`}
        d="M172 729.5c93.8-75.4 207.7-116.3 340-116.3s246.2 40.9 340 116.3c-98-42.1-211.3-65.2-340-65.2s-242 23.1-340 65.2z"
      />
    </svg>
  );
}
