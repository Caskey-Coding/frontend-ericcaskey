import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import Script from 'next/script';
import './globals.css';
import { Nav } from './components/Nav';
import { Footer } from './components/Footer';
import { PersonJsonLd } from './components/PersonJsonLd';
import { ogImage } from './lib/og';
import { THEME_COLORS } from './lib/theme-colors';

// Font palette aligned with caskeycoding.com: Inter for display + prose,
// JetBrains Mono for the Systems Readout structural labels (spec rail, status
// panel, eyebrows). No third typeface: the same two faces as the engineering site.
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://ericcaskey.com'),
  title: {
    default: 'Eric Caskey: AI Reliability & Open-Source Engineering',
    template: '%s | Eric Caskey',
  },
  description:
    'Eric Caskey builds open-source guardrails, evaluation gates, and spec-driven agent workflows for AI-assisted software delivery.',
  openGraph: {
    siteName: 'Eric Caskey',
    locale: 'en_US',
    type: 'website',
    url: 'https://ericcaskey.com',
    // Designed 1200x630 share card (src/app/og.png/route.ts). Subpages
    // that export their own openGraph re-add it via the same descriptor.
    images: [ogImage],
  },
  twitter: { card: 'summary_large_image' },
  // Static export of the existing mobile EC wordmark (Nav.tsx).
  icons: { icon: [{ url: '/favicon.ico', type: 'image/x-icon' }] },
  alternates: { canonical: 'https://ericcaskey.com/' },
};

function serializeForInlineScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const themeInitScript = `(function(){try{var KEY='eric-caskey-theme';var LEGACY=['theme','caskey-site-theme'];var v=null;try{var u=new URL(window.location.href);var q=u.searchParams.get('theme');if(q==='dark'||q==='light'){v=q;u.searchParams.delete('theme');var next=u.pathname+(u.searchParams.toString()?'?'+u.searchParams:'')+u.hash;window.history.replaceState(null,'',next);localStorage.setItem(KEY,v);}}catch(e){}if(!v){var s=localStorage.getItem(KEY);if(s==='dark'||s==='light')v=s;}if(!v){for(var i=0;i<LEGACY.length;i++){var k=LEGACY[i];var lv=localStorage.getItem(k);if(lv==='dark'||lv==='light'){v=lv;localStorage.setItem(KEY,v);localStorage.removeItem(k);break;}}}var t=v||(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',t);var colors=${serializeForInlineScript(THEME_COLORS)};document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute('content',colors[t]);});}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-01C9GQ8W3Q';

  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta id="meta-theme-color" name="theme-color" content={THEME_COLORS.light} media="(prefers-color-scheme: light)" />
        <meta id="meta-theme-color-dark" name="theme-color" content={THEME_COLORS.dark} media="(prefers-color-scheme: dark)" />
        {/* A literal link: a page's own metadata.alternates would replace a layout-level one. */}
        <link rel="alternate" type="application/rss+xml" title="Eric Caskey: Selected writing" href="https://ericcaskey.com/feed.xml" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <PersonJsonLd />
        {gaId ? (
          <>
            <Script id="ga4-consent" strategy="beforeInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('consent', 'default', {
                  ad_storage: 'denied',
                  ad_user_data: 'denied',
                  ad_personalization: 'denied',
                  analytics_storage: 'granted',
                  wait_for_update: 500,
                });
                gtag('consent', 'default', {
                  ad_storage: 'denied',
                  ad_user_data: 'denied',
                  ad_personalization: 'denied',
                  analytics_storage: 'denied',
                  region: ['AT','BE','BG','CY','CZ','DE','DK','EE','ES','FI','FR','GR','HR','HU','IE','IT','LT','LU','LV','MT','NL','PL','PT','RO','SE','SI','SK','IS','LI','NO'],
                });
              `}
            </Script>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                var isInternal = false;
                try {
                  var u = new URL(window.location.href);
                  if (u.searchParams.has('internal')) {
                    var q = u.searchParams.get('internal');
                    try {
                      if (q === '1') {
                        localStorage.setItem('caskey-internal-traffic', '1');
                      } else if (q === '0') {
                        localStorage.removeItem('caskey-internal-traffic');
                      }
                    } catch (e) {}
                    u.searchParams.delete('internal');
                    var next = u.pathname + (u.searchParams.toString() ? '?' + u.searchParams : '') + u.hash;
                    window.history.replaceState(null, '', next);
                  }
                  isInternal = localStorage.getItem('caskey-internal-traffic') === '1';
                } catch (e) {}
                if (
                  (window.location.hostname === 'ericcaskey.com' ||
                    window.location.hostname === 'www.ericcaskey.com') &&
                  !isInternal
                ) {
                  gtag('js', new Date());
                  gtag('config', '${gaId}');
                } else {
                  window['ga-disable-${gaId}'] = true;
                }
              `}
            </Script>
          </>
        ) : null}
      </head>
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Nav />
        <main
          id="main"
          className="flex-1 mx-auto w-full max-w-3xl px-6 py-12 md:py-20"
        >
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
