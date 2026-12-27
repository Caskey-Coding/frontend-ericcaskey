'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  applyTheme,
  resolveEffectiveTheme,
  setTheme,
  type SiteThemeMode,
} from '../lib/theme';

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

const navLinks = [
  { href: '/about', label: 'About' },
  { href: '/work', label: 'Work' },
  { href: '/writing', label: 'Writing' },
  { href: '/contact', label: 'Contact' },
] as const;

export function Nav() {
  const pathname = usePathname();
  const [mode, setMode] = useState<SiteThemeMode>('light');
  const [mounted, setMounted] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    // Wrapping and text enlargement change the sticky header's real height.
    const measure = () => document.documentElement.style.setProperty('--sticky-header-height', `${header.getBoundingClientRect().height}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setMode(resolveEffectiveTheme());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted) applyTheme(mode);
  }, [mode, mounted]);

  const toggle = (e?: ReactMouseEvent<HTMLButtonElement>) => {
    const next: SiteThemeMode = mode === 'dark' ? 'light' : 'dark';
    // setTheme() applies data-theme synchronously, so the view-transition
    // callback captures the new theme without flushSync.
    const commit = () => {
      setMode(next);
      setTheme(next);
    };

    // Circular theme reveal (family design spec v2.1 §motion): bloom the new
    // theme out of a circle centered on the toggle. Bail to an instant swap
    // where the View Transitions API is unavailable or reduced motion is set
    // (the global `*` 0.01ms guard cannot reach ::view-transition-* pseudos).
    const startViewTransition = (
      document as Document & {
        startViewTransition?: (cb: () => void) => unknown;
      }
    ).startViewTransition;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (typeof startViewTransition !== 'function' || reduced) {
      commit();
      return;
    }

    const rect = e?.currentTarget.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth;
    const y = rect ? rect.top + rect.height / 2 : 0;
    const r = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const root = document.documentElement;
    root.style.setProperty('--vt-x', `${x}px`);
    root.style.setProperty('--vt-y', `${y}px`);
    root.style.setProperty('--vt-r', `${r}px`);

    startViewTransition.call(document, commit);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-10 border-b border-border"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-bg) 88%, transparent)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        minHeight: 'var(--nav-height)',
      }}
    >
      <div className="mx-auto w-full max-w-3xl px-6 flex items-center justify-between gap-2 min-h-[var(--nav-height)]">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center min-h-11 min-w-11 font-semibold tracking-tight text-text"
          style={{ fontSize: '1.0625rem' }}
          aria-label="EC — Eric Caskey, home"
        >
          {/* Below md the full wordmark + links + toggle overflow a 360px
              viewport, so collapse to a monogram. aria-label keeps the
              accessible name includes both the monogram and full wordmark. */}
          <span className="md:hidden" aria-hidden="true">
            E<span className="text-accent">C</span>
          </span>
          <span className="hidden md:inline">
            Eric <span className="text-accent">Caskey</span>
          </span>
        </Link>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 md:gap-4">
          <nav aria-label="Primary" className="min-w-0">
            {/* Text-spacing overrides can make this wider than a narrow
                viewport. Wrap links and let the header grow with its content. */}
            <ul className="flex flex-wrap items-center justify-end gap-x-3 gap-y-0 md:gap-x-5 text-[0.8125rem] md:text-sm font-medium">
              {navLinks.map(({ href, label }) => {
                const active = pathname === href;
                return (
                  <li key={href}>
                    {/* Active treatment preserves each link's dimensions. */}
                    <Link
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={`inline-flex items-center justify-center min-h-11 min-w-11 ${
                        active
                          ? ' text-accent underline decoration-2 underline-offset-[6px]'
                          : ''
                      }`}
                    >
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <button
            type="button"
            onClick={toggle}
            aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="theme-toggle shrink-0"
          >
            {mounted ? (mode === 'dark' ? <SunIcon /> : <MoonIcon />) : <MoonIcon />}
          </button>
        </div>
      </div>
    </header>
  );
}
