import { LAST_MODIFIED, formatUpdated } from '../lib/lastModified';
import type { Metadata } from 'next';
import { TimelineItem } from '../components/TimelineItem';
import { ProjectCard } from '../components/ProjectCard';
import { employers, personalProjects } from '../lib/work';
import { CrossSiteLink } from '../components/CrossSiteLink';
import { ogWorkImage } from '../lib/og';
import { BreadcrumbJsonLd } from '../components/BreadcrumbJsonLd';
import { caskeyCodingUrl } from '../lib/caskeyCodingUrl';

export const metadata: Metadata = {
  title: 'Work',
  description:
    'Where Eric Caskey has built platforms, infrastructure, and safety-critical systems. Amazon, Prudential Financial, Caskey Coding LLC, NJ Army National Guard.',
  openGraph: {
    siteName: 'Eric Caskey',
    locale: 'en_US',
    type: 'website',
    title: 'Work',
    description:
      'Where Eric Caskey has built platforms, infrastructure, and safety-critical systems. Amazon, Prudential Financial, Caskey Coding LLC, NJ Army National Guard.',
    url: 'https://ericcaskey.com/work',
    images: [ogWorkImage],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ogWorkImage.url],
  },
  alternates: { canonical: '/work' },
};

// EC-BRAND-1 (specs → ericcaskey-com/content/004 amendment 2026-07-08):
// "Selected builds" range band. Each entry is a portfolio-proof OUTBOUND link
// (spec 009 policy: work-shaped surfaces resolve to caskeycoding, never
// duplicated here) to the live tool, the public writeup, or the playground.
// `kind` is the mono tile label. Finance entries are framed as engineering,
// never as investment edge (the composite fails net-of-cost; an edge claim to
// a finance-literate reader is a credibility risk, not a selling point).
type Build = {
  kind: string;
  name: string;
  tagline: string;
  url: string;
  project?: (typeof personalProjects)[number];
};

const tools: Build[] = [
  {
    kind: 'Method',
    name: 'Spec-driven engineering platform',
    tagline:
      'One engineer, a fleet of AI coding agents, a work queue, and an attested merge gate, written up as a case study and taught as a lesson series.',
    url: 'https://caskeycoding.com/case-studies/sdd-platform',
  },
  {
    kind: 'Tool',
    name: 'Marathon Coach',
    tagline: 'Grounded AI marathon training plans with Garmin integration.',
    // EC-WORK-1: the public preview (/lab/marathon-coach), not the signed-in door (/coach) which
    // lands anonymous visitors on a sign-in wall.
    url: 'https://caskeycoding.com/lab/marathon-coach',
  },
  {
    kind: 'Tool',
    name: 'Finance Reviewer',
    tagline:
      'Deterministic factor scores narrated through six investor perspectives.',
    // EC-WORK-1: the public preview (/lab/investment-committee), not /finance.
    url: 'https://caskeycoding.com/lab/investment-committee',
  },
  ...personalProjects.map((project) => ({
    kind: project.kind,
    name: project.name,
    tagline: project.description,
    url: project.href,
    project,
  })),
  {
    kind: 'Engine',
    name: 'C++ pricing engine',
    tagline:
      'A Black-Scholes options engine tuned from 15 to 215 million prices a second on AVX2 SIMD.',
    url: 'https://caskeycoding.com/blog/pricing-215-million-options-a-second',
  },
  {
    kind: 'Gallery',
    name: 'First Impressions',
    tagline:
      'Multi-model interactive and still works, organized into collections with per-work provenance.',
    url: 'https://caskeycoding.com/art',
  },
  {
    kind: 'Playground',
    name: 'Market visualizations',
    tagline:
      'Real-data 3D views of market structure, volatility surfaces, and factor behavior.',
    url: 'https://caskeycoding.com/lab',
  },
  {
    kind: 'Platform',
    name: 'Finance research platform',
    tagline:
      'The decision engine, backtester, and methodology behind the Reviewer, documented in the open.',
    url: 'https://caskeycoding.com/finance/methodology',
  },
];

type Proof = {
  name: string;
  description: string;
  url: string;
};

const proofGroups: { label: string; proofs: Proof[] }[] = [
  {
    label: 'Interface & contracts',
    proofs: [
      {
        name: 'Visual Axioms',
        description:
          'Run perceptual checks for overlap, clipping, contrast, motion, dead tokens, and touch targets.',
        url: 'https://caskeycoding.com/lab/visual-axioms',
      },
      {
        name: 'Hyperproperties',
        description:
          'Sweep monotonicity, subset dominance, and permutation symmetry, then audit planted mutants.',
        url: 'https://caskeycoding.com/lab/hyperproperties',
      },
    ],
  },
  {
    label: 'Diagnosis & delivery',
    proofs: [
      {
        name: 'Causal Bisect',
        description:
          'Bisect failing execution graphs with counterfactual probes and exact Shapley blame attribution.',
        url: 'https://caskeycoding.com/lab/causal-bisect',
      },
      {
        name: 'CI Slice',
        description:
          'Compare changed-file heuristics, impact-cone slicing, and brute-force suites on a dependency graph.',
        url: 'https://caskeycoding.com/lab/ci-slice',
      },
      {
        name: 'Six Rounds',
        description:
          'Follow one change through six release rounds and five fault cases, with a receipt for what stays unproven.',
        url: 'https://caskeycoding.com/lab/six-rounds',
      },
    ],
  },
  {
    label: 'Public data',
    proofs: [
      {
        name: 'Signal Atlas',
        description:
          'Compare public fuel, weather, storm, and Wikipedia series across their shared weeks.',
        url: 'https://caskeycoding.com/lab/signal-atlas',
      },
    ],
  },
];

const webPageJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  '@id': 'https://ericcaskey.com/work#webpage',
  url: 'https://ericcaskey.com/work',
  name: 'Work',
  dateModified: LAST_MODIFIED.work,
  about: { '@id': 'https://ericcaskey.com/#person' },
};

export default function Work() {
  return (
    <article className="sr flex flex-col gap-12">
      <BreadcrumbJsonLd name="Work" path="/work" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }}
      />
      {/* Sub-page header: a mono coordinate line +
          Inter title, hairline-sealed. */}
      <header className="sr-pagehead">
        <p className="coord">
          <span>Experience</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>5 roles</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>2009 → present</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>updated <time dateTime={LAST_MODIFIED.work}>{formatUpdated(LAST_MODIFIED.work)}</time></span>
        </p>
        <h1 className="page-title">Work</h1>
        <p className="sub">
          My career in platforms and infrastructure, followed by what I build
          on my own time. The architectural decisions are in the{' '}
          <CrossSiteLink href={caskeyCodingUrl('https://caskeycoding.com/case-studies')} rel="noopener">
            Caskey Coding case studies
          </CrossSiteLink>
          .
        </p>
        <nav aria-label="On this page" className="work-jumps">
          <a href="#experience">Experience <span aria-hidden="true">↓</span></a>
          <a href="#projects">Selected builds <span aria-hidden="true">↓</span></a>
          <a href="#interactive-proofs">Interactive proofs <span aria-hidden="true">↓</span></a>
        </nav>
      </header>

      <section id="experience" className="flex flex-col gap-5" aria-labelledby="experience-heading">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">Career</p>
          <h2 id="experience-heading" className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">Experience</h2>
        </div>
        <div className="flex flex-col border-t border-border">
          {employers.map((e) => (
            <TimelineItem
              key={e.company}
              {...e}
              href={e.href ? caskeyCodingUrl(e.href) : undefined}
            />
          ))}
        </div>
      </section>

      <figure className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[#13130f]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/dossier/work-guardrail-architecture.webp"
          alt="Architectural diagram of automated workflow streams passing through layered safety verification gates into a balanced distributed platform"
          width={1344}
          height={756}
          loading="lazy"
          decoding="async"
          className="block w-full h-auto aspect-[16/9] object-cover"
        />
      </figure>

      {/* The home hero primary action targets /work#projects. */}
      <section id="projects" className="flex flex-col gap-5" aria-labelledby="projects-heading">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">Personal projects</p>
          <h2 id="projects-heading" className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">Selected builds</h2>
        </div>
        <p className="leading-relaxed">
          A selection of what I build on my own time, on the same stack I use at
          work. Most link to the live tool, the writeup, or the playground on
          Caskey Coding. The finance work is engineering, not investment
          advice. I write up what I build at{' '}
          <CrossSiteLink href={caskeyCodingUrl('https://caskeycoding.com')} rel="noopener">
            caskeycoding.com
          </CrossSiteLink>
          : case studies with the design decisions and the limits, a lesson
          series on running an engineering team of one, and a lab of working
          experiments. The open-source projects are personal work, separate
          from my role at Amazon. The Amazon and Prudential entries above
          describe my work in those organizations and imply no employer
          endorsement.
        </p>
        <div className="sr-tiles">
          {tools.map((t) => t.project ? (
            <ProjectCard
              key={t.name}
              project={{ ...t.project, href: caskeyCodingUrl(t.project.href) }}
              variant="tile"
            />
          ) : (
            <CrossSiteLink
              key={t.name}
              href={caskeyCodingUrl(t.url)}
              rel="noopener"
              className="sr-tile link-plain"
            >
              <span className="k">{t.kind}</span>
              <span className="t">{t.name} →</span>
              <span className="d">{t.tagline}</span>
            </CrossSiteLink>
          ))}
        </div>
      </section>

      <section id="interactive-proofs" className="flex flex-col gap-5" aria-labelledby="interactive-proofs-heading">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">Run the checks</p>
          <h2 id="interactive-proofs-heading" className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">Interactive proofs</h2>
        </div>
        <p className="leading-relaxed">
          Runnable workbenches for exercising checks, guards, and review gates
          in the browser, with live inputs and explicit limits instead of
          static screenshots.
        </p>
        <div className="flex flex-col gap-5">
          {proofGroups.map((group) => (
            <section key={group.label} aria-label={group.label}>
              <h3 className="text-sm font-semibold text-muted">{group.label}</h3>
              <ul className="proof-list">
                {group.proofs.map((proof) => (
                  <li key={proof.url}>
                    <CrossSiteLink href={caskeyCodingUrl(proof.url)} rel="noopener" className="proof-row link-plain">
                      <span className="proof-name">{proof.name}</span>
                      <span className="proof-description">{proof.description}</span>
                      <span aria-hidden="true" className="proof-arrow">→</span>
                    </CrossSiteLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>

      <p className="leading-relaxed text-muted">
        Read the architectural decisions and tradeoffs in my{' '}
        <CrossSiteLink href={caskeyCodingUrl('https://caskeycoding.com/case-studies')} rel="noopener">
          public case studies
        </CrossSiteLink>
        .
      </p>
    </article>
  );
}
