import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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

function checkFigures(args) {
  const result = runPython([installedScript, 'check', '--source', exportedFigures, ...args]);
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;

  const summary = result.stdout.match(/(\d+) input\(s\), (\d+) figure\(s\) matched, (\d+) mismatch\(es\)/);
  if (!summary) throw new Error('Public figure check did not print its result summary');
  if (result.status !== 0 || summary[3] !== '0') {
    throw new Error(`Public figure check failed with exit code ${result.status}`);
  }
  const matched = Number(summary[2]);
  if (matched < 1) throw new Error('Public figure check matched no figures');
  return matched;
}

const workSource = readFileSync(join(root, 'src/app/lib/work.ts'), 'utf8');
const guardrailsFigure = workSource.match(/\{\s*label: 'guardrails', value: '([^']+)'/);
if (!guardrailsFigure) throw new Error('Unable to read the guardrails figure from src/app/lib/work.ts');

const fileMatchedCount = checkFigures(publicCopyFiles);
const textMatchedCount = checkFigures(['--text', guardrailsFigure[1]]);
console.log(`Public figure checks passed: ${fileMatchedCount} file matches and ${textMatchedCount} text match.`);
