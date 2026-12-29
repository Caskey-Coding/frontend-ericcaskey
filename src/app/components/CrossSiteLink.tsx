'use client';

import { useEffect, useRef, type AnchorHTMLAttributes } from 'react';
import { caskeyCodingUrl } from '../lib/caskeyCodingUrl';
import { withThemeQuery } from '../lib/theme';

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  contentTag?: string;
};

/** Keep outbound hrefs current for clicks, copy-link and open-in-new-tab. */
export function CrossSiteLink({ href, contentTag, children, ...rest }: Props) {
  const ref = useRef<HTMLAnchorElement | null>(null);
  const trackedHref = caskeyCodingUrl(href, contentTag);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      el.href = withThemeQuery(trackedHref);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    el.addEventListener('mouseenter', sync);
    el.addEventListener('focus', sync);
    return () => {
      observer.disconnect();
      el.removeEventListener('mouseenter', sync);
      el.removeEventListener('focus', sync);
    };
  }, [trackedHref]);

  return (
    <a ref={ref} href={trackedHref} {...rest}>
      {children}
    </a>
  );
}
