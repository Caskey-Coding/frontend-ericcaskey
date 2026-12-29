export interface WorkMetric {
  label: string;
  value: string;
}

export interface Employer {
  company: string;
  role: string;
  dates: string;
  oneLineImpact: string;
  chronology?: string;
  metrics?: WorkMetric[];
  href?: string;
}

// /work renders these career records. Each figure appears once, in its
// owning employer's evidence rows, rather than repeating in prose and chips.
export const employers: Employer[] = [
  {
    company: 'Amazon',
    role: 'Software Engineer → Senior Software Engineer',
    dates: 'Jun 2022 – Present',
    chronology: 'Joined in June 2022 to build the monitoring lifecycle platform. Senior Software Engineer since August 2024, working on workflow orchestration.',
    oneLineImpact:
      'Architected a workflow orchestration platform built safe by default: validation guardrails run before every automated change, and a spec-as-code system gives AI coding agents curated context instead of raw access. I also own the monitoring platform that standardizes monitors across application stages.',
    metrics: [
      { label: 'guardrails', value: '1,500,000 cumulative safety checks on workflow executions (as of December 2026)' },
      { label: 'monitoring', value: '3 million monitors' },
      { label: 'monitoring coverage', value: '2,750+ application stages' },
    ],
    href: 'https://caskeycoding.com/case-studies/workflow-orchestration#safety-checks-result',
  },
  {
    company: 'Prudential Financial',
    role: 'Remote Access Analyst → Senior Remote Access SRE → Cloud Engineer, SRE',
    dates: 'Apr 2013 – Jun 2022',
    chronology: 'Cloud Engineer in Site Reliability Engineering from July 2021 to June 2022, following the remote access roles.',
    oneLineImpact:
      'Built the MFA self-service portal, automated administrative work, and kept the VPN running through the early months of COVID.',
    metrics: [
      { label: 'MFA self-service', value: 'over 18,000 uses' },
      { label: 'portal languages', value: 'six languages' },
      { label: 'automation', value: '200,000+ administrative actions' },
      { label: 'VPN continuity', value: '60,000 corporate users' },
    ],
    href: 'https://caskeycoding.com/case-studies/mfa-at-scale',
  },
  {
    company: 'Workforce Opportunity Services',
    role: 'Consultant',
    dates: '2011 – 2013',
    oneLineImpact:
      "Launched my technology career as a WOS consultant, rapidly learning enterprise IT environments and contributing to Prudential's remote access platform operations.",
  },
  {
    company: 'Caskey Coding, LLC',
    role: 'Owner, operator',
    dates: 'Feb 2015 – May 2018',
    oneLineImpact:
      'Ran a New Jersey WordPress shop. Delivered ten sites for small businesses and community organizations. SEO work for The Drain Guys took monthly organic clicks from 2 to 52 in six months.',
  },
  {
    company: 'NJ Army National Guard',
    role: 'Military Police Officer, 50th Brigade Special Troops Battalion',
    dates: 'Jul 2009 – Jun 2015',
    oneLineImpact:
      'Reached senior Specialist rank. Activated for 2012 Superstorm Sandy recovery, assigned to safeguard and distribute 241,000 gallons of FEMA fuel for nearly a month.',
  },
];

export const featuredWork = employers.slice(0, 2);

export interface PersonalProject {
  name: string;
  kind: string;
  context: string;
  dates?: string;
  description: string;
  href: string;
  cta: string;
  // Optional second action, rendered as its own link beside the primary one.
  secondary?: { cta: string; href: string };
  status: 'shipped' | 'active';
  statusMeaning: string;
}

// /work renders these records as tiles in Selected builds.
// Order: Ballast, Loop Harness, Caskey Coding Public MCP, SpecSelf.
export const personalProjects: PersonalProject[] = [
  {
    name: 'Ballast',
    kind: 'Open source',
    context: 'Personal project · Open source',
    description:
      'An open-source RAG system with a guardrails gateway, engineered to refuse when it should.',
    href: 'https://caskeycoding.com/case-studies/ballast',
    cta: 'Read the Ballast case study',
    secondary: { cta: 'Inspect the source', href: 'https://github.com/CaskeyCoding/ballast' },
    status: 'shipped',
    statusMeaning: 'Public versioned release',
  },
  {
    name: 'Loop Harness',
    kind: 'Open source',
    context: 'Personal project · Open source',
    description:
      'A versioned backlog schema and loop protocol for agent work. The agent takes one item per iteration, verifies before merge, and never starts an item marked for a human.',
    href: 'https://github.com/CaskeyCoding/loop-harness',
    cta: 'Inspect Loop Harness on GitHub',
    status: 'shipped',
    statusMeaning: 'Public versioned release',
  },
  {
    name: 'Caskey Coding Public MCP',
    kind: 'Open source',
    context: 'Personal project · Open source',
    description:
      'Stateless 14-tool Streamable-HTTP MCP server on AWS Lambda with Ed25519 DNS TXT ownership proof and a 100/100 directory score.',
    href: 'https://caskeycoding.com/mcp',
    cta: 'Read the Public MCP docs',
    secondary: {
      cta: 'Inspect the source',
      href: 'https://github.com/CaskeyCoding/caskeycoding-public-mcp',
    },
    status: 'shipped',
    statusMeaning: 'Public versioned release',
  },
  {
    name: 'SpecSelf',
    kind: 'Open source',
    context: 'Personal project · Open source',
    dates: '2026 – Present',
    description:
      'An operating system for a life, run like a spec-driven codebase: principles, goals, and decisions as versioned spec files, with AI agents that read but never write.',
    href: 'https://specself.ai',
    cta: 'Explore SpecSelf',
    secondary: { cta: 'Inspect SpecSelf Starter', href: 'https://github.com/CaskeyCoding/specself-starter' },
    status: 'active',
    statusMeaning: 'Current development with an evolving spec',
  },
];
