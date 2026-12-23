// Guards .github/workflows/claude-review.yml against triggers that can never
// run the job. A trigger listed under `on:` that the job `if` does not accept
// is a silent no-op: the run starts, the job skips, and nobody gets a review.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const workflow = readFileSync(join(root, '.github/workflows/claude-review.yml'), 'utf8').replace(/\r\n/g, '\n');

function triggers(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => /^on:\s*$/.test(l));
  assert.ok(start >= 0, 'claude-review.yml has no block-style `on:` section');
  const events = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\S/.test(line)) break; // next top-level key
    const m = line.match(/^ {2}([a-z_]+):/);
    if (m) events.push(m[1]);
  }
  return events;
}

function jobIf(text) {
  const m = text.match(/\n {4}if: \|\n((?: {6}.*\n)+)/);
  assert.ok(m, 'claude-review job has no block-style `if: |` condition');
  return m[1];
}

test('every claude-review trigger is accepted by the job if', () => {
  const events = triggers(workflow);
  assert.ok(events.length > 0, 'no triggers parsed from claude-review.yml');
  const cond = jobIf(workflow);
  for (const event of events) {
    assert.match(
      cond,
      new RegExp(`github\\.event_name == '${event}'`),
      `trigger "${event}" is listed under on: but the job if never accepts it, so it always skips`,
    );
  }
});

test('the job if accepts no event that is not a trigger', () => {
  const events = new Set(triggers(workflow));
  for (const [, event] of jobIf(workflow).matchAll(/github\.event_name == '([a-z_]+)'/g)) {
    assert.ok(events.has(event), `job if accepts "${event}", which is not under on: (dead clause)`);
  }
});

// claude-code-action v1 restores Claude config from base only for PR entity
// events, never on workflow_dispatch, so a manual run that checked out the PR
// tree would load hooks and MCP servers the PR planted. The PR head may only be
// fetched as a ref and diffed; the working tree stays on the default branch.
function steps(text) {
  const m = text.match(/\n {4}steps:\n((?:(?: {6}.*)?\n)+)/);
  assert.ok(m, 'claude-review job has no steps list');
  return m[1].split(/\n(?= {6}- )/).filter((s) => /^ {6}- /m.test(s));
}

test('manual dispatch takes a PR number and fetches its head without checking it out', () => {
  if (!triggers(workflow).includes('workflow_dispatch')) return;
  assert.match(workflow, /workflow_dispatch:\n\s+inputs:\n\s+pr_number:/, 'workflow_dispatch needs a pr_number input');
  assert.match(workflow, /PR NUMBER: \$\{\{[^}]*inputs\.pr_number[^}]*\}\}/, 'prompt PR NUMBER ignores inputs.pr_number');

  const list = steps(workflow);
  const checkout = list.findIndex((s) => s.includes('actions/checkout@'));
  assert.ok(checkout >= 0, 'no actions/checkout step');
  assert.doesNotMatch(list[checkout], /\n\s+ref:/, 'checkout must not override ref (that checks out the PR tree)');
  assert.doesNotMatch(workflow, /git (checkout|switch)\b[^\n]*pr\//, 'no step may check out the fetched PR head');
  assert.match(list[checkout], /\n\s+persist-credentials: false\n/, 'checkout must set persist-credentials: false');

  const fetch = list.findIndex((s) => /git fetch\b[^\n]*refs\/pull\/\$\{PR\}\/head:refs\/remotes\/pr\/head/.test(s));
  assert.ok(fetch > checkout, 'a step after checkout must fetch refs/pull/${PR}/head into refs/remotes/pr/head');
  assert.match(list[fetch], /\n\s+if: github\.event_name == 'workflow_dispatch'\n/, 'PR head fetch must be conditioned on workflow_dispatch');
  assert.match(list[fetch], /\n\s+PR: \$\{\{ inputs\.pr_number \}\}\n/, 'PR number must reach the fetch through env');
  assert.doesNotMatch(list[fetch], /run:[^\n]*\$\{\{/, 'fetch run line must not interpolate expressions');
  assert.match(workflow, /git diff origin\/main\.\.\.pr\/head/, 'prompt must point the review at git diff origin/main...pr/head');
});
