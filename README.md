# zrow.dev

Marketing site for Zrow and its flagship product, Zrow Browser, a native macOS
browser built on WebKit. Built with Next.js (App Router), Tailwind CSS v4, and
Geist.

- `/` — Zrow, the studio, and the flagship browser.
- `/browser` — the Zrow Browser product page with the macOS `.dmg` download,
  releases, and issue reporting.

Design intent lives in `PRODUCT.md` (strategy) and `DESIGN.md` (visual system).

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

Copy `.env.example` to `.env.local`:

- `NEXT_PUBLIC_SITE_URL` — public origin used for canonical links, the sitemap,
  and Open Graph tags (defaults to `https://zrow.dev`).

## Content

Product facts (version, download URL, requirements) and the feature copy live in
`src/lib/site.ts`. Update the version, `.dmg` URL, and `dmgSize` there on each
release.

## Verification

```bash
npm run lint
npm run typecheck
npm run build
```

## Production preview

```bash
npm run build
npm run start
```

## Deployment

Deploy this app to Vercel and set `NEXT_PUBLIC_SITE_URL` in the project settings.
