import { REPO_URL } from '../landing/data';
import { SITE, type PageMeta } from './pages';

export const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

const START = '<!--head-->';
const END = '<!--/head-->';

const website = { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'zrowui', url: `${SITE}/` };

/** Only what the site says itself. */
function structured(p: PageMeta, kind?: 'TechArticle' | 'APIReference'): object[] {
  const out: object[] = [];
  if (p.path === '/') {
    out.push(website, {
      '@type': 'SoftwareSourceCode',
      name: 'zrowui',
      description: p.description,
      url: `${SITE}/`,
      codeRepository: REPO_URL,
      license: 'https://opensource.org/license/mit',
      isAccessibleForFree: true,
      programmingLanguage: { '@type': 'ComputerLanguage', name: 'Blood' },
      targetProduct: { '@type': 'SoftwareApplication', name: 'zrowui', applicationCategory: 'DeveloperApplication', operatingSystem: 'macOS, Linux, Windows, iOS, Android' },
    });
  }
  if (kind) {
    out.push({
      '@type': kind,
      headline: p.crumbs![p.crumbs!.length - 1][0],
      description: p.description,
      url: SITE + p.path,
      image: `${SITE}/share/${p.share}.jpg`,
      inLanguage: 'en',
      isPartOf: website,
      about: { '@type': 'SoftwareSourceCode', name: 'zrowui', codeRepository: REPO_URL },
    });
  }
  if (p.crumbs) {
    const way: [string, string][] = [['zrowui', '/'], ...p.crumbs];
    out.push({ '@type': 'BreadcrumbList', itemListElement: way.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });
  }
  return out;
}

export interface HeadOptions {
  kind?: 'TechArticle' | 'APIReference';
  /** The page works, but does not belong in search results. */
  noindex?: boolean;
  /** The same text as Markdown. */
  markdown?: string;
}

/** The tags of a page. Comments stand around them, so that a page made from another one can put its own in their place. */
export function headTags(p: PageMeta, { kind, noindex = p.noindex, markdown }: HeadOptions = {}): string {
  const image = `${SITE}/share/${p.share}.jpg`;
  const meta = (key: 'name' | 'property', name: string, content: string) => `<meta ${key}="${name}" content="${escapeHtml(content)}" />`;
  const fonts = ['schibsted-grotesk-latin', ...(p.path.startsWith('/docs/') ? ['martian-mono-latin'] : [])];
  const data = structured(p, kind);
  return [
    START,
    `<title>${escapeHtml(p.title)}</title>`,
    meta('name', 'description', p.description),
    ...(noindex ? [meta('name', 'robots', 'noindex')] : []),
    `<link rel="canonical" href="${SITE}${p.path}" />`,
    ...(markdown ? [`<link rel="alternate" type="text/markdown" href="${markdown}" />`] : []),
    meta('name', 'theme-color', '#070912'),
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
    '<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />',
    '<link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192" />',
    '<link rel="icon" href="/favicon.ico" sizes="any" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
    '<link rel="manifest" href="/site.webmanifest" />',
    ...fonts.map((f) => `<link rel="preload" href="/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin />`),
    meta('property', 'og:site_name', 'zrowui'),
    meta('property', 'og:type', kind ? 'article' : 'website'),
    meta('property', 'og:title', p.title),
    meta('property', 'og:description', p.description),
    meta('property', 'og:url', SITE + p.path),
    meta('property', 'og:image', image),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', p.shareAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    ...(data.length ? [`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replace(/</g, '\\u003c')}</script>`] : []),
    END,
  ].join('\n    ');
}

export function replaceHead(html: string, tags: string): string {
  return html.slice(0, html.indexOf(START)) + tags + html.slice(html.indexOf(END) + END.length);
}
