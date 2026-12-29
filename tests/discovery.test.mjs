import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cardPaths = [
  'public/.well-known/mcp.json',
  'public/.well-known/mcp/server-card.json',
];

test('MCP discovery cards are identical and advertise the live server contract', () => {
  const rawCards = cardPaths.map(path => readFileSync(join(root, path), 'utf8'));
  assert.equal(rawCards[0], rawCards[1], 'both well-known paths must serve identical JSON');

  const card = JSON.parse(rawCards[0]);
  assert.equal(card.$schema, 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json');
  assert.equal(card.name, 'com.caskeycoding/public-mcp');
  assert.equal(card.title, 'Caskey Coding Public MCP');
  assert.equal(card.description, "Eric Caskey's posts, public labs, art, math calculators, and contact tools on caskeycoding.com.");
  assert.equal(card.version, '1.5.0');
  assert.equal(card.websiteUrl, 'https://caskeycoding.com/mcp');
  assert.deepEqual(card.repository, {
    url: 'https://github.com/CaskeyCoding/caskeycoding-public-mcp',
    source: 'github',
  });
  assert.deepEqual(card.icons, [{
    src: 'https://caskeycoding.com/apple-touch-icon.png',
    mimeType: 'image/png',
    sizes: ['180x180'],
  }]);
  assert.deepEqual(card.remotes, [{
    type: 'streamable-http',
    url: 'https://mcp.caskeycoding.com/mcp',
  }]);
  assert.deepEqual(card.capabilities, { tools: true, resources: true, prompts: true });
});

test('llms.txt advertises discovery and OpenAPI endpoints without campaign parameters', () => {
  const llms = readFileSync(join(root, 'public/llms.txt'), 'utf8');
  for (const url of [
    'https://mcp.caskeycoding.com/mcp',
    'https://mcp.caskeycoding.com/openapi.json',
    'https://mcp.caskeycoding.com/server.json',
    'https://mcp.caskeycoding.com/.well-known/mcp.json',
    'https://caskeycoding.com/mcp',
    'https://ericcaskey.com/work#interactive-proofs',
    'https://ericcaskey.com/feed.xml',
    'https://caskeycoding.com/art',
    'https://caskeycoding.com/llms.txt',
  ]) {
    assert.ok(llms.includes(url), `llms.txt is missing ${url}`);
  }
  assert.match(llms, /Read-only HTTP access for non-MCP OpenAPI agents/);
  const datedSafetyFigures = llms.match(/1,500,000 cumulative safety checks[^\n]*\(as of December 2026\)/g) ?? [];
  assert.equal(datedSafetyFigures.length, 2, 'both llms.txt safety-check references carry the December measurement date');
  assert.doesNotMatch(llms, /[?&]utm_/i);
});
