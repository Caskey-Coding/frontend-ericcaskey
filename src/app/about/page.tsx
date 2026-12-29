import { LAST_MODIFIED, formatUpdated } from '../lib/lastModified';
import type { Metadata } from 'next';
import { ValuesList } from '../components/ValuesList';
import { Headshot } from '../components/Headshot';
import { CrossSiteLink } from '../components/CrossSiteLink';
import { ogAboutImage } from '../lib/og';
import { BreadcrumbJsonLd } from '../components/BreadcrumbJsonLd';
import { caskeyCodingUrl } from '../lib/caskeyCodingUrl';

export const metadata: Metadata = {
  title: { absolute: 'About Eric Caskey | Platform Engineering & AI Reliability' },
  description:
    "Career narrative, values, and the mission behind Eric Caskey's platform engineering work.",
  openGraph: {
    siteName: 'Eric Caskey',
    locale: 'en_US',
    type: 'website',
    title: 'About',
    description:
      "Career narrative, values, and the mission behind Eric Caskey's platform engineering work.",
    url: 'https://ericcaskey.com/about',
    images: [ogAboutImage],
  },
  twitter: {
    card: 'summary_large_image',
    images: [ogAboutImage.url],
  },
  alternates: { canonical: '/about' },
};

const values = [
  {
    title: 'Guardrails, not booleans.',
    body: 'Safety systems that explain themselves are what keep velocity sustainable past the first incident. Every guardrail I build has to say not just what failed, but why, what would make it pass, and who owns remediation.',
  },
  {
    title: 'Structure before code.',
    body: 'Design before you dive in. Implementation is the fast half; the specs, folder structure, and decision logs that precede it decide whether the system holds up. The structure does not follow the AI; the AI follows the structure.',
  },
  {
    title: 'Scale is the evidence.',
    body: 'A title tells you where someone sits, not what they own. I state mine for context, then let the systems, and the numbers behind them, carry the argument.',
  },
  {
    title: 'Earned lessons only.',
    body: 'I write what I have learned by getting it wrong first, in production. The decisions I would make differently are the ones worth writing about.',
  },
];

const profilePageJsonLd = {
  dateModified: LAST_MODIFIED.about,
  '@context': 'https://schema.org',
  '@type': 'ProfilePage',
  '@id': 'https://ericcaskey.com/about#profilepage',
  url: 'https://ericcaskey.com/about',
  name: 'About Eric Caskey',
  mainEntity: { '@id': 'https://ericcaskey.com/#person' },
};

export default function About() {
  return (
    <article className="sr flex flex-col gap-12">
      <BreadcrumbJsonLd name="About" path="/about" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profilePageJsonLd) }}
      />
      {/* Systems Readout sub-page header: mono coordinate line + serif title,
          hairline-sealed , same voice as the home masthead. */}
      <header className="sr-pagehead">
        <p className="coord">
          <span>Background</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>new jersey</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>since 2011</span>
          <span className="sep" aria-hidden="true">·</span>
          <span>updated <time dateTime={LAST_MODIFIED.about}>{formatUpdated(LAST_MODIFIED.about)}</time></span>
        </p>
        <h1 className="page-title">About</h1>
        <p className="sub">
          Eric Caskey is a Senior Software Engineer at Amazon with fifteen years
          in enterprise infrastructure, from the NJ Army National Guard and
          Prudential Financial to the workflow orchestration and monitoring
          platforms he owns today. This page is the long version, in his own
          words.
        </p>
      </header>

      <section className="flex flex-col gap-5 leading-relaxed text-pretty">
        <p>
          I am an AI reliability engineer and open-source builder. On my own
          time, I design and build guardrails, evaluation gates, and
          spec-driven agent workflows for AI-assisted software delivery. The
          public work is the evidence: Ballast, Loop Harness, SpecSelf, and the
          case studies that document their decisions and limits.
        </p>
        <p>
          That work builds on fifteen years in enterprise infrastructure. I am
          a Senior Software Engineer at Amazon, where I architect a workflow
          orchestration platform that gates every automated operation behind concurrent
          safety checks, and I previously spent nine years at Prudential
          Financial. The open-source projects are personal work, separate from
          that role.
        </p>
        <p>
          I came into tech in 2011 through{' '}
          <a
            href="https://medium.com/@wforceorg/success-story-eric-caskey-prudential-financial-d2d2e7258f49"
            target="_blank"
            rel="noopener noreferrer"
          >
            Workforce Opportunity Services
          </a>
          , placed at Prudential Financial while I was still serving in the NJ
          Army National Guard, and taught myself to code on the job. By 2013 I
          was the Remote Access Analyst: Tier 3 help desk work with a side
          project generating QR codes for MFA enrollment. That side project
          ran for eight years and produced over 300,000 activation codes. It
          also settled which job I wanted: the engineering one, not the
          support one.
        </p>
        <p>
          From there I moved up through Remote Access SRE and Senior Remote
          Access SRE at Prudential, where I built the MFA self-service portal
          used more than 18,000 times in six languages, automated over 200,000
          administrative actions, and kept the VPN running for 60,000
          corporate users through the early months of COVID. Most of that work
          was figuring out how to make safety-critical infrastructure quiet:
          how to remove failure modes rather than paper over them.
        </p>
        <p>
          My last year there, from July 2021, was as a Cloud Engineer in Site
          Reliability Engineering: hands-on AWS and Azure ownership at Fortune
          100 scale, building the monitoring flow that alerted leadership
          channels to global cloud outages in real time and partnering with
          application teams to unblock deployments between on-prem and the
          cloud. It was a deliberate pivot, and it is the year that made the
          next move possible.
        </p>
        <p>
          In June 2022 I joined Amazon, where I built a monitoring lifecycle
          platform that onboarded more than 2,750 application stages and
          brought 3 million monitors under standardized management, and hired
          and mentored eight new-to-industry engineers in New York. In August
          2024 I moved into my current role as a Senior Software Engineer on a
          platform team, architecting a multi-region workflow orchestration
          control plane whose guardrails have run 1,500,000 cumulative safety checks
          on workflow executions, validating every change before it lands. Since then I have mentored
          engineers on three continents. The lesson carried over from
          Prudential intact: the platforms worth building are the ones that
          stay quiet while everything they watch does not.
        </p>
        <p>
          Outside work I carry the same convictions into an engineering team of
          one: one engineer, a fleet of AI coding agents, and a spec-driven
          method where every feature starts as a written spec and nothing
          merges until it passes the same gate the pipeline runs. Caskey Coding carries the case studies, a lesson
          series that teaches the setup one file at a time, architecture guides
          that show how the repo stays organized, and backtests that
          report what did not work. The builds include Ballast, an open-source
          RAG system engineered to refuse when it should; SpecSelf, a
          spec-driven operating system for a life whose agents read but never
          write; a C++ options engine tuned to 215 million prices a second;
          and AI finance tools where the model narrates numbers it is never
          allowed to derive. The selected builds are on the{' '}
          <a href="/work">work page</a>; the full writeups live on Caskey
          Coding.
        </p>
        <p>
          Along the way I ran a New Jersey WordPress shop called Caskey Coding
          from 2015 to 2018 (ten sites for small businesses and community
          organizations), and served six years as a Military Police Officer in
          the 50th Brigade of the NJ Army National Guard, including a 2012
          Superstorm Sandy activation where I safeguarded the distribution of
          241,000 gallons of FEMA fuel for nearly a month.
        </p>
        <p>
          Outside of engineering: a dad, a marathoner, and a constant reader on AI and distributed systems.
        </p>
      </section>

      <figure className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[#13130f]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/dossier/about-quiet-infrastructure.webp"
          alt="Architectural cross-section showing layered bedrock strata supporting trussed infrastructure and concentric monitoring rings"
          width={1344}
          height={756}
          loading="lazy"
          decoding="async"
          className="block w-full h-auto aspect-[16/9] object-cover"
        />
      </figure>

      <section className="flex flex-col gap-5">
        <h2 className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">Values</h2>
        <ValuesList values={values} />
      </section>

      {/* Hairlines only (v2.1 §2.5): 1px border; 2px belongs to the focus
          ring alone. */}
      <blockquote className="border-l border-accent pl-4 italic text-lg leading-snug text-text">
        Build the systems other engineers depend on. Write honestly about how
        it goes.
      </blockquote>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold [letter-spacing:var(--ls-tight)]">On writing</h2>
        <p className="leading-relaxed">
          I publish long-form essays on workflow orchestration, safety-critical
          platforms, and spec-driven development at{' '}
          <strong>
            <CrossSiteLink href={caskeyCodingUrl('https://caskeycoding.com')} rel="noopener">
              Caskey Coding
            </CrossSiteLink>
          </strong>
          {' '}(caskeycoding.com), including An Engineering Team of One, a
          lesson series on running a software team of one engineer and a
          fleet of AI agents. My open-source projects are personal work,
          separate from my role at Amazon. This site covers my career; that
          one covers the method and the evidence behind it.
        </p>
        <p className="leading-relaxed text-pretty">
          I write up what I build at{' '}
          <CrossSiteLink href={caskeyCodingUrl('https://caskeycoding.com')} rel="noopener">caskeycoding.com</CrossSiteLink>
          : case studies with the design decisions and the limits, a lesson
          series on running an engineering team of one, and a lab of working
          experiments.
        </p>
        <p className="leading-relaxed">
          For a conversation about engineering or writing,{' '}
          <a href="/contact">get in touch</a>.
        </p>
      </section>

      {/* FDS-8: border-led frame on the headshot (v2.1 §2.1, no lift),
          matching the hero treatment. */}
      <div className="max-w-xs overflow-hidden rounded-[var(--radius-lg)] border border-border">
        <Headshot alt="Eric Caskey" />
      </div>
    </article>
  );
}
