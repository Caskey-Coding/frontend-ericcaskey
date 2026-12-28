// Bounded static-export inspection, not a general browser/HTML sanitizer.
// Deploy jobs install no npm dependencies. Ignore raw script/style/template
// payloads before inspecting actual elements and their body text.
// Home copy links (owner-approved 2026-11-18 homepage copy): each section
// must carry its real, visible anchor in initial HTML. Absolute targets are
// compared by origin and path, so CrossSiteLink's ?theme= query is ignored.
const HOME_LINKS = [
  ['selected-projects', 'https://github.com/CaskeyCoding/loop-harness'],
  ['selected-projects', 'https://specself.ai/start/'],
  ['writing', '/writing'],
  ['get-in-touch', '/contact'],
];
const METRICS = ['1,500,000', '3 million', '2,750+', '18,000', '200,000+', '60,000'];
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

function decode(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, entity) => {
    if (entity[0] === '#') return String.fromCodePoint(entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)));
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[entity.toLowerCase()];
  });
}

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)]
    .map(match => [match[1].toLowerCase(), decode(match[2] ?? match[3] ?? match[4] ?? '')]));
}

const RAW_ELEMENTS = ['script', 'style', 'template'];

function isTagBoundary(str, index) {
  if (index >= str.length) return true;
  const ch = str[index];
  return ch === '>' || ch === '/' || ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

function stripOnce(current) {
  const lower = current.toLowerCase();
  const out = [];
  let pos = 0;
  while (pos < current.length) {
    const i = current.indexOf('<', pos);
    if (i === -1) {
      out.push(current.slice(pos));
      break;
    }
    if (i > pos) out.push(current.slice(pos, i));

    if (current.startsWith('<!--', i)) {
      if (current.startsWith('<!-->', i)) {
        pos = i + 5;
      } else if (current.startsWith('<!--->', i)) {
        pos = i + 6;
      } else {
        const endDash = current.indexOf('-->', i + 4);
        const endBang = current.indexOf('--!>', i + 4);
        if (endDash === -1 && endBang === -1) {
          pos = current.length;
        } else if (endBang === -1 || (endDash !== -1 && endDash < endBang)) {
          pos = endDash + 3;
        } else {
          pos = endBang + 4;
        }
      }
      continue;
    }

    const rawTag = RAW_ELEMENTS.find(
      name => lower.startsWith(`<${name}`, i) && isTagBoundary(lower, i + 1 + name.length),
    );
    if (rawTag) {
      let openEnd = -1;
      let quote = '';
      for (let j = i + 1 + rawTag.length; j < current.length; j++) {
        const ch = current[j];
        if (quote) {
          if (ch === quote) quote = '';
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === '>') {
          openEnd = j;
          break;
        }
      }
      if (openEnd === -1) {
        pos = current.length;
        continue;
      }
      const closePrefix = `</${rawTag}`;
      let searchFrom = openEnd + 1;
      let closePos = -1;
      while (searchFrom < lower.length) {
        const candidate = lower.indexOf(closePrefix, searchFrom);
        if (candidate === -1) break;
        if (isTagBoundary(lower, candidate + closePrefix.length)) {
          const closeEnd = current.indexOf('>', candidate + closePrefix.length);
          closePos = closeEnd === -1 ? current.length : closeEnd + 1;
          break;
        }
        searchFrom = candidate + closePrefix.length;
      }
      pos = closePos === -1 ? current.length : closePos;
      continue;
    }

    out.push('<');
    pos = i + 1;
  }
  return out.join('');
}

export function stripCommentsAndRawElements(html) {
  // Fixed-point loop: repeat until stable so nested or overlapping payloads
  // (e.g., <scr<script>ipt> or <!<!-->) cannot leave residual <script or <!--
  // sequences. Every skipped comment or raw element strictly shortens the
  // string, guaranteeing termination.
  let previous;
  let current = html;
  do {
    previous = current;
    current = stripOnce(current);
  } while (current !== previous);
  return current;
}

function parseBody(html) {
  const body = stripCommentsAndRawElements(html);
  const root = { tag: '', attrs: {}, children: [] };
  const stack = [root];
  for (const token of body.matchAll(/<\/?[a-z][\w:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+/gi)) {
    const value = token[0];
    const match = value.match(/^<(\/)?([\w:-]+)\b([\s\S]*?)>$/);
    if (!match) { stack.at(-1).children.push(decode(value)); continue; }
    const tag = match[2].toLowerCase();
    if (match[1]) {
      const index = stack.findLastIndex(node => node.tag === tag);
      if (index > 0) stack.length = index;
    } else {
      const node = { tag, attrs: attributes(match[3]), children: [] };
      stack.at(-1).children.push(node);
      if (!VOID.has(tag) && !/\/$/.test(match[3])) stack.push(node);
    }
  }
  return elements(root, node => node.tag === 'body')[0] ?? root;
}

function elements(root, predicate) {
  if (typeof root === 'string' || 'hidden' in root.attrs) return [];
  return [...(predicate(root) ? [root] : []), ...root.children.flatMap(child => elements(child, predicate))];
}

function textContent(node) {
  if (typeof node === 'string') return node;
  if ('hidden' in node.attrs) return '';
  return node.children.map(textContent).join(' ').replace(/\s+/g, ' ').trim();
}

export function assertRouteHeading(html, title) {
  const heading = elements(parseBody(html), node => node.tag === 'h1')[0];
  // Current /writing uses "Selected writing"; old exports use "Writing".
  const expected = title === 'Writing' ? ['writing', 'selected writing'] : [title.toLowerCase()];
  if (!heading || !expected.includes(textContent(heading).toLowerCase())) throw Error(`deploy: route heading does not match ${title}`);
}

export function assertIdentityContent(html) {
  const body = parseBody(html);
  const hero = elements(body, node => node.tag === 'header' && node.attrs['data-identity'] === 'spec')[0];
  if (!hero) throw Error('deploy: required spec identity marker is missing');
  const heading = elements(hero, node => node.tag === 'h1');
  if (heading.length !== 1 || textContent(heading[0]) !== 'Eric Caskey') throw Error('deploy: identity heading must be Eric Caskey');
  for (const [id, target] of HOME_LINKS) {
    const section = elements(body, node => node.tag === 'section' && node.attrs.id === id)[0];
    const found = (section ? elements(section, node => node.tag === 'a' && textContent(node)) : []).some(link => {
      if (target.startsWith('/')) return link.attrs.href === target;
      try { const url = new URL(link.attrs.href), want = new URL(target); return url.origin === want.origin && url.pathname === want.pathname; } catch { return false; }
    });
    if (!found) throw Error(`deploy: required home link ${target} is missing from section #${id}`);
  }
  const text = textContent(body);
  for (const metric of METRICS) {
    if (text.split(metric).length - 1 > 1) throw Error(`deploy: metric ${metric} must occur at most once in homepage body`);
  }
  if (!elements(hero, node => node.tag === 'img' && node.attrs.src?.startsWith('/eric-caskey-avatar')).length) throw Error('deploy: small identity avatar is missing');
  const schemas = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script(?:[\s/][^>]*)?>/gi)]
    .filter(match => attributes(match[1]).type === 'application/ld+json')
    .flatMap(match => { try { const value = JSON.parse(match[2]); return Array.isArray(value) ? value : value['@graph'] ?? [value]; } catch { return []; } });
  if (!schemas.some(value => value['@type'] === 'Person' && value['@id'] === 'https://ericcaskey.com/#person' && value.image === 'https://ericcaskey.com/eric-caskey-1200.jpg')) throw Error('deploy: full Person image must be preserved');
}
