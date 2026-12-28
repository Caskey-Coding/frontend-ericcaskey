import { LAST_MODIFIED } from './lib/lastModified';
import Link from 'next/link';
import { Headshot } from './components/Headshot';
import { CrossSiteLink } from './components/CrossSiteLink';
import { PERSON_ID } from './components/PersonJsonLd';

const websiteJsonLd = {
  dateModified: LAST_MODIFIED.home,
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': 'https://ericcaskey.com/#website',
  name: 'Eric Caskey',
  url: 'https://ericcaskey.com',
  author: { '@id': PERSON_ID, '@type': 'Person', name: 'Eric Caskey' },
};

export default function Home() {
  return (
    <article className="sr dossier-home flex flex-col gap-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />

      <header className="identity-hero" data-identity="spec">
        <div className="identity-top">
          <div>
            <p className="identity-role">Platform engineer</p>
            <h1 className="identity-name">Eric Caskey</h1>
          </div>
          <Headshot
            alt="Eric Caskey, headshot"
            variant="avatar"
            avatarSize="responsive"
            eager
            className="identity-avatar"
          />
        </div>
        <p className="identity-intro text-lg leading-relaxed text-pretty" data-intro>
          I architect multi-region control planes and deterministic guardrails
          for automated infrastructure and AI-assisted delivery: systems behind
          1,500,000 cumulative pre-execution safety checks on workflow
          executions and 3,000,000 standardized monitors in production at
          Amazon, paired with open-source evaluation gates and agent
          verification tools.
        </p>
        <div className="identity-cta">
          <Link href="/work#projects" className="btn-primary">
            Explore my platform experiments →
          </Link>
        </div>
      </header>

      <aside aria-label="Career context" className="career-context">
        <p className="eyebrow">Career context</p>
        <p className="career-current">Senior Software Engineer at Amazon</p>
        <p className="text-muted">Previously: Prudential Financial</p>
        <p className="career-disclosure">
          This site and its projects are personal work, separate from my role
          at Amazon. No employer endorsement is implied.
        </p>
      </aside>

      <section id="selected-projects" aria-labelledby="selected-projects-heading" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">Open source</p>
          <h2 id="selected-projects-heading" className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">Selected projects</h2>
        </div>
        <div className="sr-tiles">
          <article className="sr-tile sr-tile--card" data-home-project="Ballast">
            <span className="k">Grounded RAG</span>
            <h3 className="t"><strong>Ballast</strong></h3>
            <p className="d">
              Grounded RAG system, guardrails gateway, and evaluation gate:
              89/89 answer-or-decline evaluation calls on its dated 2026-08-16
              run, with a pure-stdlib provenance semilattice and budgeted
              context packing.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-0 mt-1 text-sm font-medium text-accent [&_a]:inline-flex [&_a]:items-center [&_a]:min-h-11">
              <CrossSiteLink href="https://caskeycoding.com/guides/ballast" rel="noopener">Read the Ballast guide</CrossSiteLink>
            </div>
          </article>

          <article className="sr-tile sr-tile--card" data-home-project="Loop Harness">
            <span className="k">Agent loop</span>
            <h3 className="t"><strong>Loop Harness</strong></h3>
            <p className="d">
              Versioned backlog schema, one-item agent loop protocol, and
              pure-stdlib pre-push verification gates. The agent takes one item
              at a time and stops when work needs a human.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-0 mt-1 text-sm font-medium text-accent [&_a]:inline-flex [&_a]:items-center [&_a]:min-h-11">
              <CrossSiteLink href="https://caskeycoding.com/guides/loop-harness" rel="noopener">Read the Loop Harness guide</CrossSiteLink>
              <a href="https://github.com/CaskeyCoding/loop-harness" rel="noopener">Inspect the protocol</a>
            </div>
          </article>

          <article className="sr-tile sr-tile--card" data-home-project="Caskey Coding Public MCP">
            <span className="k">Serverless MCP</span>
            <h3 className="t"><strong>Caskey Coding Public MCP</strong></h3>
            <p className="d">
              Stateless 14-tool Streamable-HTTP MCP server on AWS Lambda with
              Ed25519 DNS TXT ownership proof and a 100/100 directory score.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-0 mt-1 text-sm font-medium text-accent [&_a]:inline-flex [&_a]:items-center [&_a]:min-h-11">
              <CrossSiteLink href="https://caskeycoding.com/mcp" rel="noopener">Explore Public MCP</CrossSiteLink>
            </div>
          </article>

          <article className="sr-tile sr-tile--card" data-home-project="SpecSelf">
            <span className="k">Personal OS</span>
            <h3 className="t"><strong>SpecSelf</strong></h3>
            <p className="d">
              Plain-Markdown life operating system where agents surface
              coherence gaps and the person authors every decision.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-0 mt-1 text-sm font-medium text-accent [&_a]:inline-flex [&_a]:items-center [&_a]:min-h-11">
              <CrossSiteLink href="https://specself.ai" rel="noopener">Explore SpecSelf</CrossSiteLink>
              <CrossSiteLink href="https://specself.ai/start/" rel="noopener">Try the worked example</CrossSiteLink>
            </div>
          </article>
        </div>
      </section>

      <section id="writing" aria-labelledby="writing-heading" className="flex flex-col gap-4">
        <h2 id="writing-heading" className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">Writing</h2>
        <p className="leading-relaxed text-pretty">
          I write about the decisions behind the software. One essay follows a
          C++ options pricer through the measurements that changed how I
          optimized it. Another uses Ballast, a small question-answering app,
          to show how I tested whether its answers held up against its
          sources. <Link href="/writing">Browse selected writing</Link>
        </p>
      </section>

      <section id="get-in-touch" aria-labelledby="get-in-touch-heading" className="flex flex-col items-start gap-4">
        <h2 id="get-in-touch-heading" className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">Get in touch</h2>
        <p className="leading-relaxed text-pretty">
          If you want to talk about platform engineering, speaking, or
          something I wrote, I&apos;d like to hear from you. I read every
          message and reply within a week.
        </p>
        <Link href="/contact" className="btn-primary">Send me a note</Link>
      </section>
    </article>
  );
}
