'use client';

import { useEffect, useRef, type AnchorHTMLAttributes } from 'react';
import { withThemeQuery } from '../lib/theme';

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/** Keep outbound hrefs current for clicks, copy-link and open-in-new-tab. */
export function CrossSiteLink({ href, children, ...rest }: Props) {
  const ref = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      el.href = withThemeQuery(href);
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
  }, [href]);

  return (
    <a ref={ref} href={href} {...rest}>
      {children}
    </a>
  );
}
