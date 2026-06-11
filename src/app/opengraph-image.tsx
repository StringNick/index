import { ImageResponse } from "next/og";

export const alt = "Zrow — native macOS tools";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "84px",
          backgroundColor: "#080c0c",
          backgroundImage:
            "radial-gradient(120% 90% at 70% -10%, #16302e, #080c0c 60%)",
          color: "#eef4f2",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 96,
              height: 96,
              borderRadius: 22,
              background: "linear-gradient(135deg, #436b6b, #234c50, #153438)",
              boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
            }}
          >
            <svg width="60" height="60" viewBox="0 0 1024 1024" fill="#ffffff">
              <path d="M255.7 586.8a256.3 256.3 0 0 1 512.6 0v41.6h-58.9v-41.6a197.4 197.4 0 0 0-394.8 0v41.6h-58.9z" />
              <path d="M176 736.8c92.6-75.8 205-116.9 336-116.9s243.4 41.1 336 116.9c-96.3-42.3-208.3-65.5-336-65.5s-239.7 23.2-336 65.5z" />
            </svg>
          </div>
          <div style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1 }}>
            Zrow
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div
            style={{
              fontSize: 76,
              fontWeight: 600,
              letterSpacing: -3,
              lineHeight: 1.05,
              maxWidth: 900,
            }}
          >
            A native Mac browser, built on WebKit.
          </div>
          <div style={{ fontSize: 30, color: "#9eb2ad", maxWidth: 820 }}>
            Spaces, link routing, and Chrome extensions. Lighter than Chromium.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 26,
            color: "#7c918d",
          }}
        >
          <span style={{ color: "#54cdbd" }}>zrow.dev</span>
          <span>·</span>
          <span>macOS 14+</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
