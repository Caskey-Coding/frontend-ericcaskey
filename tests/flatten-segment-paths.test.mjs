import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { flattenSegmentPaths } from '../scripts/flatten-segment-paths.mjs';

function makeExport(files) {
  const root = mkdtempSync(join(tmpdir(), 'segment-paths-'));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), body);
  }
  return root;
}

function snapshot(root) {
  const walk = dir => readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
  return Object.fromEntries(walk(root).sort().map(path => [relative(root, path).split(sep).join('/'), readFileSync(path, 'utf8')]));
}

// Layout from the Linux build that CI and production use (next 16.5.3).
const FLAT = {
  'index.html': 'home',
  '__next.__PAGE__.txt': 'home page segment',
  '__next._tree.txt': 'tree',
  'work.html': 'work',
  'work.txt': 'work rsc',
  'work/__next._tree.txt': 'work tree',
  'work/__next.work.__PAGE__.txt': 'work page segment',
  '_not-found/__next._not-found.__PAGE__.txt': 'not found segment',
  'blog/post/__next.blog.post.__PAGE__.txt': 'nested route segment',
  '_next/static/chunks/app.js': 'chunk',
};

// The same export as a Windows build writes it.
const NESTED = {
  ...Object.fromEntries(Object.entries(FLAT).filter(([path]) => !/__next\.[^/]*\.__PAGE__\.txt$/.test(path) || path === '__next.__PAGE__.txt')),
  'work/__next.work/__PAGE__.txt': 'work page segment',
  '_not-found/__next._not-found/__PAGE__.txt': 'not found segment',
  'blog/post/__next.blog/post/__PAGE__.txt': 'nested route segment',
};

test('an already flat export is left unchanged', () => {
  const root = makeExport(FLAT);
  try {
    assert.equal(flattenSegmentPaths(root), 0);
    assert.deepEqual(snapshot(root), FLAT);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a Windows nested export is flattened to the Linux layout', () => {
  const root = makeExport(NESTED);
  try {
    assert.equal(flattenSegmentPaths(root), 3);
    assert.deepEqual(snapshot(root), FLAT);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('files under _next are never touched', () => {
  const root = makeExport({ '_next/static/__next.x/y.txt': 'asset' });
  try {
    assert.equal(flattenSegmentPaths(root), 0);
    assert.deepEqual(snapshot(root), { '_next/static/__next.x/y.txt': 'asset' });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
