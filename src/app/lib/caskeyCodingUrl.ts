const HANDOFF_PARAMS = {
  utm_source: 'ericcaskey.com',
  utm_medium: 'cross-site',
  utm_campaign: 'proof-handoff',
} as const;

export function caskeyCodingUrl(href: string, contentTag?: string): string {
  try {
    const url = new URL(href);
    if (url.protocol !== 'https:' || url.hostname !== 'caskeycoding.com') {
      return href;
    }
    for (const [key, value] of Object.entries(HANDOFF_PARAMS)) {
      url.searchParams.set(key, value);
    }
    if (contentTag) url.searchParams.set('utm_content', contentTag);
    return url.toString();
  } catch {
    return href;
  }
}
