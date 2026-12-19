// Shared Open Graph image descriptor: the designed share card rendered
// by src/app/og.png/route.ts. The root layout sets it as the default;
// subpages that export their own `openGraph` must include it too,
// because Next.js replaces the parent's resolved openGraph object
// wholesale when a child segment defines one. twitter:image autofills
// from openGraph, so no separate twitter wiring is needed.
export const OG_IMAGE_ALT =
  'Eric Caskey: open-source guardrails, evals, and agent workflows. Safe by default. Validated before it ships.';

export const ogImage = {
  url: '/og.png',
  width: 1200,
  height: 630,
  alt: OG_IMAGE_ALT,
};

export const ogWorkImage = {
  url: '/og/work.png',
  width: 1200,
  height: 630,
  alt: 'Eric Caskey: Work. Career in platforms and infrastructure, plus personal open-source builds.',
};

export const ogWritingImage = {
  url: '/og/writing.png',
  width: 1200,
  height: 630,
  alt: 'Eric Caskey: Selected writing on systems engineering, spec-driven development, and AI reliability.',
};

export const ogAboutImage = {
  url: '/og/about.png',
  width: 1200,
  height: 630,
  alt: 'About Eric Caskey: platform engineering background, values, and open-source work.',
};
