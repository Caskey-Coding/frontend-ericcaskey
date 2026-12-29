import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const toolDirectory = join(root, 'scripts', 'public-figures');
const installedScript = join(toolDirectory, 'public_figures.py');
const exportedFigures = join(toolDirectory, 'public-figures.json');
const publicCopyFiles = [
  'src/app/page.tsx',
  'src/app/about/page.tsx',
  'src/app/lib/work.ts',
  'public/llms.txt',
  'public/llms-full.txt',
  'scripts/identity-html.mjs',
].map(path => join(root, path));

function runPython(args) {
  const preferred = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const candidates = [...new Set([preferred, 'python'])];
  let result;
  for (const executable of candidates) {
    result = spawnSync(executable, args, {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
      timeout: 30000,
      windowsHide: true,
    });
    if (result.error?.code !== 'ENOENT') return result;
  }
  return result;
}

function checkWithExport(args, script = installedScript, source = exportedFigures) {
  return runPython([script, 'check', '--source', source, ...args]);
}

function currentEntry(exported, metricId) {
  const metric = exported.metrics.find(item => item.id === metricId);
  assert.ok(metric, `missing public metric ${metricId}`);
  const entry = metric.entries.find(item => item.status === 'current');
  assert.ok(entry, `missing current entry for ${metricId}`);
  return { metric, entry };
}

function failureOutput(result) {
  return [result.stdout, result.stderr, result.error?.message].filter(Boolean).join('\n');
}

test('public figure runner and curated public copy pass with real matches', () => {
  const runnerPath = join(root, 'scripts', 'check-public-figures.mjs');
  const runner = spawnSync(process.execPath, [runnerPath], { encoding: 'utf8' });
  assert.equal(runner.status, 0, failureOutput(runner));
  assert.match(runner.stdout, /[1-9]\d* figure\(s\) matched, 0 mismatch\(es\)/);

  const checked = checkWithExport(publicCopyFiles);
  assert.equal(checked.status, 0, failureOutput(checked));
  assert.match(checked.stdout, /[1-9]\d* figure\(s\) matched, 0 mismatch\(es\)/);
});

test('site figure assignments match current structured export entries', () => {
  const exported = JSON.parse(readFileSync(exportedFigures, 'utf8'));
  const workSource = readFileSync(join(root, 'src/app/lib/work.ts'), 'utf8');
  const workFigure = siteLabel => {
    const escaped = siteLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = workSource.match(new RegExp(`label: '${escaped}', value: '([^']+)'`));
    assert.ok(match, `missing ${siteLabel} figure assignment`);
    return match[1];
  };

  const contexts = [
    ['workflow-safety-checks-cumulative', 'guardrails'],
    ['monitors-standardized', 'monitoring'],
    ['application-stages-onboarded', 'monitoring coverage'],
    ['prudential-portal-uses', 'MFA self-service'],
    ['prudential-administrative-actions', 'automation'],
    ['prudential-vpn-users', 'VPN continuity'],
  ];
  for (const [metricId, siteLabel] of contexts) {
    const { entry } = currentEntry(exported, metricId);
    const actual = workFigure(siteLabel);
    assert.ok(
      entry.display.some(display => actual.includes(display)),
      `${siteLabel} does not use an accepted display for ${metricId}`,
    );
    if (entry.as_of_label) {
      assert.ok(actual.includes(`(as of ${entry.as_of_label})`), `${siteLabel} has the wrong measurement date`);
    }
  }

  const safety = currentEntry(exported, 'workflow-safety-checks-cumulative').entry;
  const guardrails = workFigure('guardrails');
  assert.ok(guardrails.includes(safety.value.toLocaleString('en-US')));
  const homeSource = readFileSync(join(root, 'src/app/page.tsx'), 'utf8');
  assert.ok(homeSource.includes(safety.value.toLocaleString('en-US')));

  const activation = currentEntry(exported, 'prudential-activation-codes').entry;
  const aboutSource = readFileSync(join(root, 'src/app/about/page.tsx'), 'utf8');
  assert.ok(activation.display.some(display => aboutSource.includes(display)));
});

test('copy mismatch is rejected and correct public wording passes', () => {
  const exported = JSON.parse(readFileSync(exportedFigures, 'utf8'));
  const { entry } = currentEntry(exported, 'workflow-safety-checks-cumulative');
  const correctValue = entry.value.toLocaleString('en-US');
  const wrongCopy = entry.wording.replace(correctValue, '1,499,999');
  assert.notEqual(wrongCopy, entry.wording);

  const mismatch = checkWithExport(['--text', wrongCopy]);
  assert.equal(mismatch.status, 1, failureOutput(mismatch));
  assert.match(mismatch.stdout, /[1-9]\d* mismatch\(es\)/);

  const positive = checkWithExport(['--text', entry.wording]);
  assert.equal(positive.status, 0, failureOutput(positive));
  assert.match(positive.stdout, /[1-9]\d* figure\(s\) matched, 0 mismatch\(es\)/);
});

test('edited export content and edited installed script are refused', t => {
  const temporaryDirectory = mkdtempSync(join(tmpdir(), 'pf-test-'));
  t.after(() => rmSync(temporaryDirectory, { recursive: true, force: true }));
  const temporaryExport = join(temporaryDirectory, 'public-figures.json');
  const temporaryScript = join(temporaryDirectory, 'public_figures.py');
  const originalExport = readFileSync(exportedFigures, 'utf8');
  copyFileSync(exportedFigures, temporaryExport);
  copyFileSync(installedScript, temporaryScript);

  const exported = JSON.parse(originalExport);
  const { metric, entry } = currentEntry(exported, 'workflow-safety-checks-cumulative');
  const validCopy = entry.wording;
  const tampered = JSON.parse(originalExport);
  const tamperedMetric = tampered.metrics.find(item => item.id === metric.id);
  const tamperedEntry = tamperedMetric.entries.find(item => item.status === 'current');
  tamperedEntry.value -= 1;
  writeFileSync(temporaryExport, `${JSON.stringify(tampered, null, 2)}\n`);

  const contentTamper = checkWithExport(['--text', validCopy], temporaryScript, temporaryExport);
  assert.notEqual(contentTamper.status, 0, failureOutput(contentTamper));
  assert.match(contentTamper.stderr, /content_sha256 does not match/);

  writeFileSync(temporaryExport, originalExport);
  appendFileSync(temporaryScript, '\n# Tampered test copy.\n');
  const scriptTamper = checkWithExport(['--text', validCopy], temporaryScript, temporaryExport);
  assert.notEqual(scriptTamper.status, 0, failureOutput(scriptTamper));
  assert.match(scriptTamper.stderr, /this script is not the one the export was written with/);
});
