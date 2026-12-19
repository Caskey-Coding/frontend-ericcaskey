import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Keep the .png route: CloudFront rewrites extensionless routes to .html.
// The export build renders these cards; no font or image fetch runs at request time.
export const OG_CARD_SIZE = { width: 1200, height: 630 };

// Inverse hero roles from globals.css. ImageResponse cannot read CSS variables.
const INK = '#13130f';
const PAPER = '#ece9df';
const MUTED = '#b5b3a3';
const LINE = '#38382c';
const ACCENT = '#73d5ab';

export type OgRouteVariant = 'work' | 'writing' | 'about';

const ROUTE_CARDS: Record<
  OgRouteVariant,
  {
    plate: string;
    eyebrow: string;
    title: string;
    subtitle: string;
    meta: string;
    footer: string;
  }
> = {
  work: {
    plate: 'work-plate.jpg',
    eyebrow: 'ERICCASKEY.COM / WORK',
    title: 'Work',
    subtitle: 'Platforms, infrastructure, and personal open-source builds.',
    meta: '5 career roles · Ballast · Loop Harness · SpecSelf',
    footer: 'ericcaskey.com/work',
  },
  writing: {
    plate: 'writing-plate.jpg',
    eyebrow: 'ERICCASKEY.COM / WRITING',
    title: 'Selected writing',
    subtitle: 'Essays on low-latency C++, spec-driven development, and AI reliability.',
    meta: 'Curated shelf · Full archive on caskeycoding.com',
    footer: 'ericcaskey.com/writing',
  },
  about: {
    plate: 'about-plate.jpg',
    eyebrow: 'ERICCASKEY.COM / ABOUT',
    title: 'About',
    subtitle: 'Fifteen years in enterprise infrastructure and safety-critical platforms.',
    meta: 'New Jersey · Platform engineering · Open-source',
    footer: 'ericcaskey.com/about',
  },
};

function loadFont() {
  return readFile(path.join(process.cwd(), 'assets', 'fonts', 'JetBrainsMono-Regular.ttf'));
}

function loadPlate(fileName: string) {
  return readFile(path.join(process.cwd(), 'assets', 'og', fileName));
}

export async function renderOgCard(): Promise<ImageResponse> {
  const [plate, avatar, font] = await Promise.all([
    loadPlate('home-plate.jpg'),
    readFile(path.join(process.cwd(), 'public', 'eric-caskey-avatar-320.jpg')),
    loadFont(),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          display: 'flex',
          backgroundColor: INK,
          color: PAPER,
          fontFamily: 'JetBrains Mono',
        }}
      >
        {/* ImageResponse needs embedded imgs, not the Next Image component. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`data:image/jpeg;base64,${plate.toString('base64')}`}
          width={1200}
          height={630}
          alt=""
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        <div
          style={{
            position: 'relative',
            width: 744,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            padding: '52px 44px 52px 64px',
          }}
        >
          <div style={{ display: 'flex', color: ACCENT, fontSize: 18, letterSpacing: '0.12em' }}>
            ERICCASKEY.COM / DOSSIER
          </div>
          <div style={{ display: 'flex', alignItems: 'center', marginTop: 26 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`data:image/jpeg;base64,${avatar.toString('base64')}`}
              width={88}
              height={88}
              alt=""
              style={{
                borderRadius: 999,
                border: `2px solid ${LINE}`,
                marginRight: 24,
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ fontSize: 56, lineHeight: 1.1, letterSpacing: '-0.04em', color: PAPER }}>
                Eric Caskey
              </div>
              <div style={{ marginTop: 8, fontSize: 20, color: ACCENT }}>
                Platform engineer
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', marginTop: 36, fontSize: 19, lineHeight: 1.45 }}>
            <span style={{ color: MUTED, width: 84, flexShrink: 0 }}>role:</span>
            <span style={{ flex: 1 }}>Senior Software Engineer, Amazon</span>
          </div>
          <div style={{ display: 'flex', marginTop: 14, fontSize: 19, lineHeight: 1.45 }}>
            <span style={{ color: MUTED, width: 84, flexShrink: 0 }}>focus:</span>
            <span style={{ flex: 1, display: 'flex' }}>
              <span>Open-source guardrails, evals, and agent workflows</span>
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 32,
              paddingTop: 24,
              borderTop: `1px solid ${LINE}`,
              fontSize: 24,
              lineHeight: 1.38,
              color: PAPER,
            }}
          >
            Safe by default. Validated before it ships.
          </div>
          <div style={{ display: 'flex', marginTop: 'auto', color: ACCENT, fontSize: 18 }}>
            ericcaskey.com
          </div>
        </div>
      </div>
    ),
    {
      ...OG_CARD_SIZE,
      fonts: [{ name: 'JetBrains Mono', data: font, weight: 400, style: 'normal' }],
    },
  );
}

export async function renderRouteOgCard(variant: OgRouteVariant): Promise<ImageResponse> {
  const card = ROUTE_CARDS[variant];
  const [plate, font] = await Promise.all([loadPlate(card.plate), loadFont()]);

  return new ImageResponse(
    (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          display: 'flex',
          backgroundColor: INK,
          color: PAPER,
          fontFamily: 'JetBrains Mono',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`data:image/jpeg;base64,${plate.toString('base64')}`}
          width={1200}
          height={630}
          alt=""
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
        <div
          style={{
            position: 'relative',
            width: 744,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            padding: '56px 44px 52px 64px',
          }}
        >
          <div style={{ display: 'flex', color: ACCENT, fontSize: 18, letterSpacing: '0.12em' }}>
            {card.eyebrow}
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 32,
              fontSize: 64,
              lineHeight: 1.12,
              letterSpacing: '-0.04em',
              color: PAPER,
            }}
          >
            {card.title}
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 28,
              fontSize: 26,
              lineHeight: 1.45,
              color: PAPER,
            }}
          >
            {card.subtitle}
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 36,
              paddingTop: 24,
              borderTop: `1px solid ${LINE}`,
              fontSize: 19,
              lineHeight: 1.45,
              color: MUTED,
            }}
          >
            {card.meta}
          </div>
          <div style={{ display: 'flex', marginTop: 'auto', color: ACCENT, fontSize: 18 }}>
            {card.footer}
          </div>
        </div>
      </div>
    ),
    {
      ...OG_CARD_SIZE,
      fonts: [{ name: 'JetBrains Mono', data: font, weight: 400, style: 'normal' }],
    },
  );
}
