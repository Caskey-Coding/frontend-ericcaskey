import Image from 'next/image';
import Link from 'next/link';
import { CrossSiteLink } from './CrossSiteLink';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border mt-12">
      <div className="mx-auto w-full max-w-3xl px-6 py-8 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-4 text-sm text-muted">
        <p>© {year} Eric Caskey</p>
        <div className="flex flex-col md:flex-row md:items-center gap-0 md:gap-6">
          <p className="flex flex-wrap items-center gap-x-1.5">
            <span>The engineering side:</span>
            <CrossSiteLink
              href="https://caskeycoding.com"
              rel="me noopener"
              className="inline-flex items-center min-h-11"
            >
              <span className="whitespace-nowrap">
                <Image
                  src="/caskey-coding-mark.svg"
                  width={16}
                  height={16}
                  alt=""
                  aria-hidden="true"
                  className="mr-1 inline-block align-[-2px] [html[data-theme=dark]_&]:hidden [@media(prefers-color-scheme:dark)]:[html:not([data-theme])_&]:hidden"
                />
                <Image
                  src="/caskey-coding-mark-dark.svg"
                  width={16}
                  height={16}
                  alt=""
                  aria-hidden="true"
                  className="mr-1 hidden align-[-2px] [html[data-theme=dark]_&]:inline-block [@media(prefers-color-scheme:dark)]:[html:not([data-theme])_&]:inline-block"
                />
                Caskey Coding
              </span>
            </CrossSiteLink>
          </p>
          <ul className="flex flex-wrap items-center gap-x-6">
            <li>
              <a
                href="https://www.linkedin.com/in/ericrcaskey"
                rel="me noopener"
                target="_blank"
                className="inline-flex items-center min-h-11"
              >
                LinkedIn
              </a>
            </li>
            <li>
              <a
                href="https://github.com/CaskeyCoding"
                rel="me noopener"
                target="_blank"
                className="inline-flex items-center min-h-11"
              >
                GitHub
              </a>
            </li>
            <li>
              <Link href="/privacy" className="inline-flex items-center min-h-11">
                Privacy
              </Link>
            </li>
            <li>
              <a href="/feed.xml" className="inline-flex items-center min-h-11 min-w-11 md:min-w-0">
                RSS
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
