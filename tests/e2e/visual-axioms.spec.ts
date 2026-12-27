import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

/**
 * Permanent Visual Axioms (VA-1, VA-2, VA-3, VA-4, VA-7) Playwright gate.
 *
 * Dynamically discovers every public route under src/app/**\/page.tsx and audits
 * each route across four viewport/theme matrices:
 *   - 1440x900 light
 *   - 1440x900 dark
 *   - 375x812 light
 *   - 375x812 dark
 *
 * Axioms enforced:
 *   VA-1: Label/text/SVG overlap (1px-inset IoMin <= 0.04)
 *   VA-2: Horizontal viewport overflow, clipping-container overrun, and SVG viewBox clipping (<= 1.5px)
 *   VA-3: Mobile (<= 480px) interactive touch targets (>= 44x44px or >= 24px spacing; flag < 8px gaps whenever under 24px)
 *   VA-4: Porter-Duff alpha-composited WCAG 2.1 sRGB contrast (>= 4.5:1 normal, >= 3.0:1 large text)
 *   VA-7: Undefined var(--*) CSS custom properties without non-empty fallback (runtime stylesheets + inline styles + static CSS scan)
 */

test.use({ reducedMotion: 'reduce' });

const REPO_ROOT = path.resolve(__dirname, '../..');
const APP_DIR = path.join(REPO_ROOT, 'src', 'app');

interface ViewportThemeConfig {
  name: string;
  width: number;
  height: number;
  theme: 'light' | 'dark';
}

interface VarCall {
  name: string;
  fallback: string | null;
}

const CONFIGS: ViewportThemeConfig[] = [
  { name: 'desktop-light', width: 1440, height: 900, theme: 'light' },
  { name: 'desktop-dark', width: 1440, height: 900, theme: 'dark' },
  { name: 'mobile-light', width: 375, height: 812, theme: 'light' },
  { name: 'mobile-dark', width: 375, height: 812, theme: 'dark' },
];

function discoverPublicRoutes(appDir: string): string[] {
  const routes: string[] = [];
  function walk(dir: string, prefix: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (entry.name.startsWith('_')) continue;
        const segment =
          entry.name.startsWith('(') && entry.name.endsWith(')')
            ? prefix
            : `${prefix}/${entry.name}`;
        walk(path.join(dir, entry.name), segment);
      } else if (entry.name === 'page.tsx') {
        routes.push(prefix || '/');
      }
    }
  }
  walk(appDir, '');
  return routes.sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
}

function parseVarCallsStatic(value: string): VarCall[] {
  const calls: VarCall[] = [];
  let idx = 0;
  while ((idx = value.indexOf('var(', idx)) !== -1) {
    let depth = 1;
    let pos = idx + 4;
    let commaPos = -1;
    while (pos < value.length && depth > 0) {
      const ch = value[pos];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === ',' && depth === 1 && commaPos === -1) commaPos = pos;
      pos++;
    }
    if (depth === 0) {
      if (commaPos !== -1) {
        const name = value.slice(idx + 4, commaPos).trim();
        const fallback = value.slice(commaPos + 1, pos - 1);
        calls.push({ name, fallback });
      } else {
        const name = value.slice(idx + 4, pos - 1).trim();
        calls.push({ name, fallback: null });
      }
      idx = pos;
    } else {
      break;
    }
  }
  return calls;
}

function isStaticVarResolved(call: VarCall, definedVars: ReadonlySet<string>): boolean {
  if (definedVars.has(call.name)) return true;
  if (call.fallback === null) return false;
  const trimmed = call.fallback.trim();
  if (trimmed === '') return false;
  const nested = parseVarCallsStatic(trimmed);
  if (nested.length === 0) return true;
  return nested.every((nestedCall) => isStaticVarResolved(nestedCall, definedVars));
}

function collectSourceFiles(dir: string, exts: ReadonlySet<string>): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath, exts));
    } else if (exts.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

const ROUTES = discoverPublicRoutes(APP_DIR);

test('VA-7 static scan: all CSS and source var(--*) references resolve or carry non-empty fallbacks', () => {
  expect(ROUTES.length).toBeGreaterThanOrEqual(6);
  expect(ROUTES).toContain('/');

  const srcDir = path.join(REPO_ROOT, 'src');
  const cssFiles = collectSourceFiles(srcDir, new Set(['.css']));
  expect(cssFiles.length).toBeGreaterThan(0);

  const definedVars = new Set<string>();
  for (const cssFile of cssFiles) {
    const content = fs.readFileSync(cssFile, 'utf8');
    for (const match of content.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
      definedVars.add(match[1]);
    }
  }

  // Next.js next/font/google variables declared in src/app/layout.tsx.
  const layoutContent = fs.readFileSync(path.join(APP_DIR, 'layout.tsx'), 'utf8');
  for (const match of layoutContent.matchAll(/variable:\s*['"](--[a-zA-Z0-9_-]+)['"]/g)) {
    definedVars.add(match[1]);
  }

  const allSourceFiles = collectSourceFiles(srcDir, new Set(['.css', '.ts', '.tsx']));
  const unresolved: Array<{ file: string; varName: string; fallback: string | null }> = [];
  for (const file of allSourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const call of parseVarCallsStatic(content)) {
      if (!call.name.startsWith('--')) continue;
      if (!isStaticVarResolved(call, definedVars)) {
        unresolved.push({
          file: path.relative(REPO_ROOT, file),
          varName: call.name,
          fallback: call.fallback,
        });
      }
    }
  }

  expect(unresolved, 'Unresolved static CSS var(--*) references found in src/').toEqual([]);
});

for (const cfg of CONFIGS) {
  test(`VA-1..VA-4, VA-7 runtime perceptual audit (${cfg.name}: ${cfg.width}x${cfg.height} ${cfg.theme})`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      baseURL,
      viewport: { width: cfg.width, height: cfg.height },
      colorScheme: cfg.theme,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.route(/google-analytics|googletagmanager/, (route) => route.abort());

    try {
      for (const route of ROUTES) {
        const response = await page.goto(`${route}?theme=${cfg.theme}`, {
          waitUntil: 'networkidle',
        });
        expect(response, `${cfg.name} ${route}: missing HTTP response`).not.toBeNull();
        expect(response!.status(), `${cfg.name} ${route}: non-200 HTTP status`).toBe(200);
        await page.evaluate(() => document.fonts.ready);
        await expect(
          page.locator('html'),
          `${cfg.name} ${route}: expected data-theme="${cfg.theme}"`,
        ).toHaveAttribute('data-theme', cfg.theme);

        const audit = await page.evaluate((vw: number) => {
          function isHiddenOrOffscreen(el: Element): boolean {
            let cur: Element | null = el;
            while (cur) {
              const cs = getComputedStyle(cur);
              if (
                cs.display === 'none' ||
                cs.visibility === 'hidden' ||
                parseFloat(cs.opacity) === 0
              ) {
                return true;
              }
              if (cur.classList.contains('sr-only') || cur.classList.contains('skip-link')) {
                return true;
              }
              if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') {
                return true;
              }
              const r = cur.getBoundingClientRect();
              if (r.right < -50 || r.bottom < -50) {
                return true;
              }
              cur = cur.parentElement;
            }
            return false;
          }

          function describeEl(el: Element): string {
            const tag = el.tagName.toLowerCase();
            const id = el.id ? `#${el.id}` : '';
            const rawClass = typeof el.className === 'string' ? el.className.trim() : '';
            const cls = rawClass
              ? '.' + rawClass.split(/\s+/).slice(0, 3).join('.')
              : '';
            const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
            return `${tag}${id}${cls}${txt ? `("${txt}")` : ''}`;
          }

          interface InsetRect {
            left: number;
            top: number;
            right: number;
            bottom: number;
            area: number;
          }

          function insetBox(r: DOMRect, inset = 1): InsetRect | null {
            const left = r.left + inset;
            const top = r.top + inset;
            const right = r.right - inset;
            const bottom = r.bottom - inset;
            if (right <= left || bottom <= top) return null;
            return { left, top, right, bottom, area: (right - left) * (bottom - top) };
          }

          function ioMin(a: InsetRect, b: InsetRect): number {
            const x1 = Math.max(a.left, b.left);
            const y1 = Math.max(a.top, b.top);
            const x2 = Math.min(a.right, b.right);
            const y2 = Math.min(a.bottom, b.bottom);
            if (x2 <= x1 || y2 <= y1) return 0;
            const inter = (x2 - x1) * (y2 - y1);
            return inter / Math.min(a.area, b.area);
          }

          function nearestBlockAncestor(el: Element): Element {
            let cur: Element | null = el;
            while (cur) {
              const disp = getComputedStyle(cur).display;
              if (
                disp === 'block' ||
                disp === 'flex' ||
                disp === 'grid' ||
                disp === 'list-item' ||
                disp === 'table-cell'
              ) {
                return cur;
              }
              cur = cur.parentElement;
            }
            return document.body;
          }

          // --- VA-1: label / text / SVG overlap (1px-inset IoMin <= 0.04) ---
          interface VisualBox {
            kind: 'text' | 'svg';
            node: Node;
            el: Element;
            blockAnc: Element;
            label: string;
            ib: InsetRect;
          }

          const visualBoxes: VisualBox[] = [];
          const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let textNode = textWalker.nextNode();
          while (textNode) {
            const raw = textNode.nodeValue || '';
            if (raw.trim()) {
              const parent = textNode.parentElement;
              if (parent && !isHiddenOrOffscreen(parent)) {
                const range = document.createRange();
                range.selectNodeContents(textNode);
                const rects = Array.from(range.getClientRects());
                const blockAnc = nearestBlockAncestor(parent);
                for (const r of rects) {
                  if (r.width < 1 || r.height < 1) continue;
                  const ib = insetBox(r, 1);
                  if (!ib) continue;
                  visualBoxes.push({
                    kind: 'text',
                    node: textNode,
                    el: parent,
                    blockAnc,
                    label: describeEl(parent),
                    ib,
                  });
                }
              }
            }
            textNode = textWalker.nextNode();
          }

          for (const svg of document.querySelectorAll('svg')) {
            if (isHiddenOrOffscreen(svg)) continue;
            const r = svg.getBoundingClientRect();
            if (r.width < 1 || r.height < 1) continue;
            const ib = insetBox(r, 1);
            if (!ib) continue;
            visualBoxes.push({
              kind: 'svg',
              node: svg,
              el: svg,
              blockAnc: nearestBlockAncestor(svg),
              label: describeEl(svg),
              ib,
            });
          }

          const va1Overlaps: Array<{ a: string; b: string; score: number }> = [];
          for (let i = 0; i < visualBoxes.length; i++) {
            for (let j = i + 1; j < visualBoxes.length; j++) {
              const a = visualBoxes[i];
              const b = visualBoxes[j];
              if (a.node === b.node) continue;
              if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
              if (a.kind === 'text' && b.kind === 'text' && a.blockAnc === b.blockAnc) continue;
              const score = ioMin(a.ib, b.ib);
              if (score > 0.04) {
                va1Overlaps.push({
                  a: `${a.kind}:${a.label}`,
                  b: `${b.kind}:${b.label}`,
                  score: Number(score.toFixed(4)),
                });
              }
            }
          }

          // --- VA-2: viewport overflow, clipping-container overrun, SVG viewBox clipping ---
          const docOverflow =
            document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const bodyOverflow = document.body.scrollWidth - document.documentElement.clientWidth;
          const offRight: Array<{ el: string; right: number; vw: number }> = [];
          const clipOverruns: Array<{ axis: 'x' | 'y'; el: string; delta: number }> = [];

          for (const el of document.querySelectorAll('*')) {
            if (isHiddenOrOffscreen(el)) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) continue;
            if (r.right > vw + 1.5) {
              offRight.push({ el: describeEl(el), right: Number(r.right.toFixed(2)), vw });
            }
            if (el === document.documentElement || el === document.body) continue;
            const cs = getComputedStyle(el);
            if (cs.overflowX === 'hidden' || cs.overflowX === 'clip') {
              const dx = el.scrollWidth - el.clientWidth;
              if (dx > 1.5 && cs.textOverflow !== 'ellipsis') {
                clipOverruns.push({ axis: 'x', el: describeEl(el), delta: Number(dx.toFixed(2)) });
              }
            }
            if (cs.overflowY === 'hidden' || cs.overflowY === 'clip') {
              const dy = el.scrollHeight - el.clientHeight;
              if (dy > 1.5) {
                clipOverruns.push({ axis: 'y', el: describeEl(el), delta: Number(dy.toFixed(2)) });
              }
            }
          }

          const svgClips: Array<{ svg: string; viewBox: string }> = [];
          for (const svg of document.querySelectorAll('svg')) {
            if (isHiddenOrOffscreen(svg)) continue;
            const vb = svg.getAttribute('viewBox');
            if (!vb) continue;
            const parts = vb.trim().split(/[\s,]+/).map(Number);
            if (parts.length !== 4 || parts.some(Number.isNaN)) continue;
            const [vx, vy, vbw, vbh] = parts;
            for (const shape of svg.querySelectorAll<SVGGraphicsElement>(
              'path, circle, rect, line, polyline, polygon, ellipse, text',
            )) {
              const bb = shape.getBBox();
              const cs = getComputedStyle(shape);
              const sw =
                cs.stroke && cs.stroke !== 'none' ? parseFloat(cs.strokeWidth) || 0 : 0;
              const pad = sw / 2;
              if (
                bb.x - pad < vx - 1.5 ||
                bb.y - pad < vy - 1.5 ||
                bb.x + bb.width + pad > vx + vbw + 1.5 ||
                bb.y + bb.height + pad > vy + vbh + 1.5
              ) {
                svgClips.push({ svg: describeEl(svg), viewBox: vb });
              }
            }
          }

          // --- VA-3: mobile <= 480px interactive touch targets ---
          const va3Violations: Array<{
            el: string;
            w: number;
            h: number;
            minGap: number | null;
            nearest: string | null;
            reason: string;
          }> = [];
          let va3Checked = 0;

          if (vw <= 480) {
            const interactiveSelector =
              'a[href], button, input:not([type="hidden"]), textarea, select, [role="button"], [role="link"], summary, [tabindex]:not([tabindex="-1"])';
            interface TargetInfo {
              el: Element;
              label: string;
              rect: DOMRect;
              isInlineProse: boolean;
            }
            const targets: TargetInfo[] = [];
            for (const el of document.querySelectorAll(interactiveSelector)) {
              if (isHiddenOrOffscreen(el)) continue;
              if (el.getAttribute('aria-hidden') === 'true') continue;
              if (el.hasAttribute('disabled')) continue;
              const rect = el.getBoundingClientRect();
              if (rect.width === 0 || rect.height === 0) continue;
              const disp = getComputedStyle(el).display;
              const isInlineProse =
                el.tagName === 'A' &&
                disp === 'inline' &&
                Boolean(el.closest('main p, main li, main dd'));
              targets.push({ el, label: describeEl(el), rect, isInlineProse });
            }
            va3Checked = targets.length;

            for (let i = 0; i < targets.length; i++) {
              const t = targets[i];
              const w = t.rect.width;
              const h = t.rect.height;
              const under44 = w < 44 || h < 44;
              const under24 = w < 24 || h < 24;

              let minGap = Infinity;
              let nearest: string | null = null;
              for (let j = 0; j < targets.length; j++) {
                if (i === j) continue;
                const o = targets[j];
                if (t.el.contains(o.el) || o.el.contains(t.el)) continue;
                const dx = Math.max(0, o.rect.left - t.rect.right, t.rect.left - o.rect.right);
                const dy = Math.max(0, o.rect.top - t.rect.bottom, t.rect.top - o.rect.bottom);
                const gap = Math.hypot(dx, dy);
                if (gap < minGap) {
                  minGap = gap;
                  nearest = o.label;
                }
              }

              const gapValue = minGap === Infinity ? null : Number(minGap.toFixed(1));
              if (!under44) continue;
              if (under24 && minGap < 8) {
                va3Violations.push({
                  el: t.label,
                  w: Number(w.toFixed(1)),
                  h: Number(h.toFixed(1)),
                  minGap: gapValue,
                  nearest,
                  reason: 'target < 24px with < 8px gap to adjacent interactive target',
                });
              } else if (t.isInlineProse) {
                // WCAG 2.5.8 inline-in-prose link exemption; still require >= 24px spacing when under 44x44px.
                if (minGap < 24) {
                  va3Violations.push({
                    el: t.label,
                    w: Number(w.toFixed(1)),
                    h: Number(h.toFixed(1)),
                    minGap: gapValue,
                    nearest,
                    reason: 'undersized inline prose link has < 24px spacing to adjacent interactive target',
                  });
                }
              } else if (under24 || minGap < 24) {
                va3Violations.push({
                  el: t.label,
                  w: Number(w.toFixed(1)),
                  h: Number(h.toFixed(1)),
                  minGap: gapValue,
                  nearest,
                  reason: 'interactive control fails >= 44x44px and >= 24px target/spacing floor',
                });
              }
            }
          }

          // --- VA-4: Porter-Duff alpha-composited WCAG 2.1 sRGB contrast ---
          const canvas = document.createElement('canvas');
          canvas.width = 1;
          canvas.height = 1;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });

          function parseColor(str: string): [number, number, number, number] {
            if (!str || str === 'transparent') return [0, 0, 0, 0];
            const rgba = str.match(
              /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)$/,
            );
            if (rgba) {
              return [
                Number(rgba[1]) / 255,
                Number(rgba[2]) / 255,
                Number(rgba[3]) / 255,
                rgba[4] === undefined ? 1 : Number(rgba[4]),
              ];
            }
            const srgb = str.match(
              /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/,
            );
            if (srgb) {
              return [
                Number(srgb[1]),
                Number(srgb[2]),
                Number(srgb[3]),
                srgb[4] === undefined ? 1 : Number(srgb[4]),
              ];
            }
            if (ctx) {
              ctx.clearRect(0, 0, 1, 1);
              ctx.fillStyle = str;
              ctx.fillRect(0, 0, 1, 1);
              const d = ctx.getImageData(0, 0, 1, 1).data;
              return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
            }
            return [0, 0, 0, 1];
          }

          function compositeOver(
            fg: [number, number, number, number],
            bg: [number, number, number, number],
          ): [number, number, number, number] {
            const a = fg[3];
            return [
              fg[0] * a + bg[0] * (1 - a),
              fg[1] * a + bg[1] * (1 - a),
              fg[2] * a + bg[2] * (1 - a),
              1,
            ];
          }

          function relLum(rgb: [number, number, number, number]): number {
            const lin = (c: number) =>
              c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
            return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
          }

          function contrastRatio(
            c1: [number, number, number, number],
            c2: [number, number, number, number],
          ): number {
            const l1 = relLum(c1);
            const l2 = relLum(c2);
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          }

          function computeBackdropAndOpacity(el: Element): {
            bg: [number, number, number, number];
            cumOpacity: number;
          } {
            const chain: Element[] = [];
            let cur: Element | null = el;
            while (cur) {
              chain.push(cur);
              cur = cur.parentElement;
            }
            chain.reverse();

            const darkScheme = document.documentElement.getAttribute('data-theme') === 'dark';
            let bg: [number, number, number, number] = darkScheme ? [0, 0, 0, 1] : [1, 1, 1, 1];
            let cumOpacity = 1;
            for (const anc of chain) {
              const cs = getComputedStyle(anc);
              const op = parseFloat(cs.opacity);
              const effOp = Number.isNaN(op) ? 1 : op;
              const c = parseColor(cs.backgroundColor);
              if (c[3] > 0) {
                bg = compositeOver([c[0], c[1], c[2], c[3] * cumOpacity * effOp], bg);
              }
              cumOpacity *= effOp;
            }
            return { bg, cumOpacity };
          }

          const va4Failures: Array<{
            el: string;
            ratio: number;
            minReq: number;
            fontSize: number;
            fontWeight: number;
          }> = [];
          let va4Checked = 0;

          const seenTextEls = new Set<Element>();
          const contrastWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let cNode = contrastWalker.nextNode();
          while (cNode) {
            if ((cNode.nodeValue || '').trim()) {
              const el = cNode.parentElement;
              if (el && !seenTextEls.has(el) && !isHiddenOrOffscreen(el)) {
                seenTextEls.add(el);
                const { bg, cumOpacity } = computeBackdropAndOpacity(el);
                const cs = getComputedStyle(el);
                const fgRaw = parseColor(cs.color);
                const fg = compositeOver([fgRaw[0], fgRaw[1], fgRaw[2], fgRaw[3] * cumOpacity], bg);
                const ratio = contrastRatio(fg, bg);
                const fontSize = parseFloat(cs.fontSize) || 16;
                const fontWeight = parseInt(cs.fontWeight, 10) || 400;
                const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
                const minReq = isLarge ? 3.0 : 4.5;
                va4Checked++;
                if (ratio < minReq) {
                  va4Failures.push({
                    el: describeEl(el),
                    ratio: Number(ratio.toFixed(2)),
                    minReq,
                    fontSize,
                    fontWeight,
                  });
                }
              }
            }
            cNode = contrastWalker.nextNode();
          }

          for (const input of document.querySelectorAll('input[placeholder], textarea[placeholder]')) {
            if (isHiddenOrOffscreen(input)) continue;
            const { bg, cumOpacity } = computeBackdropAndOpacity(input);
            const ph = getComputedStyle(input, '::placeholder');
            const phOp = parseFloat(ph.opacity);
            const effPhOp = Number.isNaN(phOp) ? 1 : phOp;
            const fgRaw = parseColor(ph.color);
            const fg = compositeOver(
              [fgRaw[0], fgRaw[1], fgRaw[2], fgRaw[3] * cumOpacity * effPhOp],
              bg,
            );
            const ratio = contrastRatio(fg, bg);
            const fontSize = parseFloat(ph.fontSize) || 16;
            const fontWeight = parseInt(ph.fontWeight, 10) || 400;
            const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
            const minReq = isLarge ? 3.0 : 4.5;
            va4Checked++;
            if (ratio < minReq) {
              va4Failures.push({
                el: `${describeEl(input)}::placeholder`,
                ratio: Number(ratio.toFixed(2)),
                minReq,
                fontSize,
                fontWeight,
              });
            }
          }

          // --- VA-7: undefined var(--*) custom properties without non-empty fallback ---
          interface RuntimeVarCall {
            name: string;
            fallback: string | null;
          }

          function parseVarCalls(value: string): RuntimeVarCall[] {
            const calls: RuntimeVarCall[] = [];
            let idx = 0;
            while ((idx = value.indexOf('var(', idx)) !== -1) {
              let depth = 1;
              let pos = idx + 4;
              let commaPos = -1;
              while (pos < value.length && depth > 0) {
                const ch = value[pos];
                if (ch === '(') depth++;
                else if (ch === ')') depth--;
                else if (ch === ',' && depth === 1 && commaPos === -1) commaPos = pos;
                pos++;
              }
              if (depth === 0) {
                if (commaPos !== -1) {
                  calls.push({
                    name: value.slice(idx + 4, commaPos).trim(),
                    fallback: value.slice(commaPos + 1, pos - 1),
                  });
                } else {
                  calls.push({
                    name: value.slice(idx + 4, pos - 1).trim(),
                    fallback: null,
                  });
                }
                idx = pos;
              } else {
                break;
              }
            }
            return calls;
          }

          const registeredProperties = new Set<string>();
          function collectRegisteredProperties(rules: CSSRuleList) {
            for (const rule of Array.from(rules)) {
              const maybeProp = rule as CSSRule & { name?: string };
              if (
                typeof maybeProp.name === 'string' &&
                maybeProp.name.startsWith('--') &&
                rule.cssText.startsWith('@property')
              ) {
                registeredProperties.add(maybeProp.name);
              }
              const grouping = rule as CSSRule & { cssRules?: CSSRuleList };
              if (grouping.cssRules) {
                collectRegisteredProperties(grouping.cssRules);
              }
            }
          }

          for (const sheet of Array.from(document.styleSheets)) {
            try {
              if (sheet.href && new URL(sheet.href).origin !== window.location.origin) continue;
              collectRegisteredProperties(sheet.cssRules);
            } catch {
              // Ignore inaccessible cross-origin stylesheets.
            }
          }

          function isVarResolved(call: RuntimeVarCall, cs: CSSStyleDeclaration): boolean {
            if (cs.getPropertyValue(call.name).trim() !== '') return true;
            // CSS @property-registered space-toggle utilities (e.g., Tailwind v4
            // font-variant-numeric `var(--tw-ordinal, )`) declare the property
            // and provide an intentional whitespace toggle fallback.
            if (call.fallback !== null && registeredProperties.has(call.name)) return true;
            if (call.fallback === null) return false;
            const trimmed = call.fallback.trim();
            if (trimmed === '') return false;
            const nested = parseVarCalls(trimmed);
            if (nested.length === 0) return true;
            return nested.every((n) => isVarResolved(n, cs));
          }

          const va7Undefined = new Map<
            string,
            { varName: string; prop: string; selector: string }
          >();
          const rootStyle = getComputedStyle(document.documentElement);

          function inspectRules(rules: CSSRuleList) {
            for (const rule of Array.from(rules)) {
              if (rule instanceof CSSStyleRule) {
                const style = rule.style;
                let matchedEls: Element[] | null = null;
                for (let i = 0; i < style.length; i++) {
                  const prop = style[i];
                  const val = style.getPropertyValue(prop);
                  if (!val || !val.includes('var(')) continue;
                  const calls = parseVarCalls(val);
                  if (calls.length === 0) continue;
                  if (matchedEls === null) {
                    try {
                      const cleanSel =
                        rule.selectorText
                          .replace(/::?[a-zA-Z-]+(\([^)]*\))?/g, '')
                          .trim() || ':root';
                      matchedEls = Array.from(document.querySelectorAll(cleanSel)).slice(0, 5);
                    } catch {
                      matchedEls = [];
                    }
                  }
                  if (matchedEls.length === 0) continue;
                  for (const el of matchedEls) {
                    const cs = getComputedStyle(el);
                    for (const call of calls) {
                      if (!isVarResolved(call, cs) && !isVarResolved(call, rootStyle)) {
                        const key = `${call.name}|${prop}|${rule.selectorText}`;
                        if (!va7Undefined.has(key)) {
                          va7Undefined.set(key, {
                            varName: call.name,
                            prop,
                            selector: rule.selectorText.slice(0, 80),
                          });
                        }
                      }
                    }
                  }
                }
              } else {
                const grouping = rule as CSSRule & { cssRules?: CSSRuleList };
                if (grouping.cssRules) {
                  inspectRules(grouping.cssRules);
                }
              }
            }
          }

          for (const sheet of Array.from(document.styleSheets)) {
            try {
              if (sheet.href && new URL(sheet.href).origin !== window.location.origin) continue;
              inspectRules(sheet.cssRules);
            } catch {
              // Ignore inaccessible cross-origin stylesheets.
            }
          }

          for (const el of document.querySelectorAll('[style*="var("]')) {
            const styleAttr = el.getAttribute('style') || '';
            const cs = getComputedStyle(el);
            for (const call of parseVarCalls(styleAttr)) {
              if (!isVarResolved(call, cs) && !isVarResolved(call, rootStyle)) {
                const key = `inline|${call.name}|${describeEl(el)}`;
                va7Undefined.set(key, {
                  varName: call.name,
                  prop: 'inline-style',
                  selector: describeEl(el),
                });
              }
            }
          }

          return {
            va1Overlaps,
            va2: { docOverflow, bodyOverflow, offRight, clipOverruns, svgClips },
            va3: { checked: va3Checked, violations: va3Violations },
            va4: { checked: va4Checked, failures: va4Failures },
            va7Undefined: Array.from(va7Undefined.values()),
          };
        }, cfg.width);

        const tag = `[${cfg.name} ${route}]`;
        expect(audit.va1Overlaps, `${tag} VA-1 overlap violations`).toEqual([]);
        expect(audit.va2.docOverflow, `${tag} VA-2 document horizontal overflow`).toBeLessThanOrEqual(1.5);
        expect(audit.va2.bodyOverflow, `${tag} VA-2 body horizontal overflow`).toBeLessThanOrEqual(1.5);
        expect(audit.va2.offRight, `${tag} VA-2 elements overflowing right edge`).toEqual([]);
        expect(audit.va2.clipOverruns, `${tag} VA-2 clipping-container overruns`).toEqual([]);
        expect(audit.va2.svgClips, `${tag} VA-2 SVG viewBox clipping`).toEqual([]);
        if (cfg.width <= 480) {
          expect(audit.va3.checked, `${tag} VA-3 interactive target count`).toBeGreaterThan(0);
          expect(audit.va3.violations, `${tag} VA-3 mobile touch target violations`).toEqual([]);
        }
        expect(audit.va4.checked, `${tag} VA-4 text/placeholder contrast count`).toBeGreaterThan(0);
        expect(audit.va4.failures, `${tag} VA-4 WCAG 2.1 contrast failures`).toEqual([]);
        expect(audit.va7Undefined, `${tag} VA-7 undefined CSS custom properties`).toEqual([]);
      }
    } finally {
      await context.close();
    }
  });
}
