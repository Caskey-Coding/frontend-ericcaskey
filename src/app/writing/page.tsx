import { LAST_MODIFIED, formatUpdated } from '../lib/lastModified';
import type { Metadata } from 'next';
import { CrossSiteLink } from '../components/CrossSiteLink';
import { ExternalLinkIcon } from '../components/ExternalLinkIcon';
import { ogWritingImage } from '../lib/og';
import { BreadcrumbJsonLd } from '../components/BreadcrumbJsonLd';
import writingShelf from '../../data/writing-shelf.json';
import { caskeyCodingUrl } from '../lib/caskeyCodingUrl';

export const metadata: Metadata = {
  title: 'Writing',
  description:
    'Selected essays by Eric Caskey on software engineering, running, and family.',
  openGraph: {
    siteName: 'Eric Caskey',
    locale: 'en_US',
    type: 'website',
    title: 'Writing',
    description:
      'Selected essays by Eric Caskey on software engineering, running, and family.',
    url: 'https://ericcaskey.com/writing',
    images: [ogWritingImage],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ogWritingImage.url],
  },
  alternates: { canonical: '/writing' },
};

// EC-WRITING-1 (2026-07-18): the shelf is no longer hardcoded here. Membership
// and each editorNote are curated in content/writing-shelf.yaml; title, date,
// and url are joined from caskeycoding.com/blog-index.json at build time by
// scripts/fetch-writing-feed.mjs (prebuild) and emitted to
// src/data/writing-shelf.json, so the shelf never drifts stale against the
// canonical blog. publishedDate is "Month D, YYYY", newest-first.
// Homepage selections are curated independently in src/app/page.tsx.
type Essay = {
  title: string;
  url: string;
  publishedDate: string;
  editorNote: string;
};

const essays: Essay[] = writingShelf.essays;

const itemListJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  '@id': 'https://ericcaskey.com/writing#list',
  name: 'Selected writing by Eric Caskey',
  numberOfItems: essays.length,
  itemListElement: essays.map((e, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    url: e.url,
    name: e.title,
  })),
};

// FDS-5: the writing index, recomposed as a dated editorial index. Each
// essay is one whole-row outbound link (TimelineItem grammar: border-led
// hover, external glyph + sr-only destination) with a leading date rail so
// the shelf scans by date. Stays inside the 002/004 contract: Inter only,
// single green accent on interaction, dividers not cards, h1-h2 only.
function EssayRow({ title, url, publishedDate, editorNote }: Essay) {
  return (
    <CrossSiteLink
      href={url}
      rel="noopener"
      className="link-plain block transition-colors hover:[&_h2]:text-[color:var(--color-accent)] hover:[&>div]:border-[color:var(--color-border-strong)]"
    >
      <div className="grid md:grid-cols-[150px_1fr] gap-1.5 md:gap-6 py-5 border-b border-border transition-colors">
        {/* Leading date rail — comparable data, tabular-nums (v2.1 §2.2). */}
        <p className="text-sm text-muted tabular-nums md:pt-1">
          {publishedDate}
        </p>
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold leading-snug flex items-start gap-1.5 transition-colors">
            <span>{title}</span>
            <ExternalLinkIcon className="shrink-0 mt-1 text-muted" />
          </h2>
          <p className="leading-relaxed">{editorNote}</p>
          <p className="text-sm text-muted">Caskey Coding</p>
        </div>
      </div>
      <span className="sr-only">(opens Caskey Coding)</span>
    </CrossSiteLink>
  );
}

// Reference guides and the Public MCP docs on Caskey Coding. Text-only rows in
// the EssayRow grammar (rail label, title + external glyph, one-line note), so
// the block adds no image and no preload. It renders as a <nav>, outside the
// essay <section>, so the shelf's row count stays the essay count.
type Reference = {
  kind: string;
  title: string;
  url: string;
  note: string;
};

const references: Reference[] = [
  {
    kind: 'Guide',
    title: 'Public MCP Server Operator Guide',
    url: 'https://caskeycoding.com/guides/public-mcp',
    note: 'Clone the Public MCP server, test it offline, self-host it, or extend it.',
  },
  {
    kind: 'Guide',
    title: 'Ballast Grounded RAG & Refusal Guide',
    url: 'https://caskeycoding.com/guides/ballast',
    note: 'Run Ballast locally: no-key tests, grounded answers, guardrails, and dated evaluation evidence.',
  },
  {
    kind: 'Guide',
    title: 'Coding Agent Loop Harness Guide',
    url: 'https://caskeycoding.com/guides/loop-harness',
    note: 'Turn a repository into dependency-ordered agent work with a versioned backlog schema.',
  },
  {
    kind: 'Server',
    title: 'Public MCP',
    url: 'https://caskeycoding.com/mcp',
    note: 'Connect an AI agent to my published posts, guides, and case studies: setup, examples, and the tool reference.',
  },
];

function ReferenceRow({ kind, title, url, note }: Reference) {
  return (
    <li>
      <CrossSiteLink
        href={url}
        rel="noopener"
        className="link-plain block transition-colors hover:[&_strong]:text-[color:var(--color-accent)] hover:[&>div]:border-[color:var(--color-border-strong)]"
      >
        <div className="grid md:grid-cols-[150px_1fr] gap-1.5 md:gap-6 py-5 border-b border-border transition-colors">
          <p className="text-sm text-muted md:pt-1">{kind}</p>
          <div className="flex flex-col gap-2">
            <p className="text-lg leading-snug flex items-start gap-1.5">
              <strong className="font-semibold transition-colors">{title}</strong>
              <ExternalLinkIcon className="shrink-0 mt-1 text-muted" />
            </p>
            <p className="leading-relaxed">{note}</p>
          </div>
        </div>
        <span className="sr-only">(opens Caskey Coding)</span>
      </CrossSiteLink>
    </li>
  );
}

const webPageJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': 'https://ericcaskey.com/writing#webpage',
  url: 'https://ericcaskey.com/writing',
  name: 'Selected writing',
  dateModified: LAST_MODIFIED.writing,
  about: { '@id': 'https://ericcaskey.com/#person' },
};

export default function Writing() {
  return (
    <article className="sr flex flex-col gap-10">
      <BreadcrumbJsonLd name="Writing" path="/writing" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />
      <header className="sr-pagehead">
        <p className="coord">
          <span>Essays</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>{essays.length} selected</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>caskeycoding.com</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>updated <time dateTime={LAST_MODIFIED.writing}>{formatUpdated(LAST_MODIFIED.writing)}</time></span>
        </p>
        <h1 className="page-title">Selected writing</h1>
        <p className="sub">
          I write about low-latency C++, spec-driven development,
          distributed-system safety, and AI reliability, alongside personal
          essays about running and family.
          The full archive is on{' '}
          <CrossSiteLink href={caskeyCodingUrl('https://caskeycoding.com/blog')} rel="noopener">
            Caskey Coding
          </CrossSiteLink>
          .
        </p>
      </header>

      <figure className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[#13130f]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/dossier/writing-systems-notebook.webp"
          alt="Editorial technical plate showing layered archival specification sheets, subtle elevation contours, and emerald structural lines"
          width={1344}
          height={756}
          loading="lazy"
          decoding="async"
          className="block w-full h-auto aspect-[16/9] object-cover"
        />
      </figure>

      <section className="flex flex-col border-t border-border">
        {essays.map((e) => (
          <EssayRow key={e.url} {...e} url={caskeyCodingUrl(e.url)} />
        ))}
      </section>

      <nav aria-labelledby="reference-heading" className="flex flex-col gap-4">
        <h2
          id="reference-heading"
          className="text-xl font-semibold [letter-spacing:var(--ls-tight)]"
        >
          Reference guides &amp; Public MCP
        </h2>
        <ul className="flex flex-col border-t border-border list-none p-0 m-0">
          {references.map((r) => (
            <ReferenceRow key={r.url} {...r} url={caskeyCodingUrl(r.url)} />
          ))}
        </ul>
      </nav>

    </article>
  );
}
