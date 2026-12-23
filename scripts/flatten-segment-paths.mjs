// Postbuild: make a Windows static export match the Linux (CI, production) layout.
//
// The client router prefetches each page segment from a flat file such as
// /work/__next.work.__PAGE__.txt. Next's export builds that name from
// path.relative(), which uses a backslash on Windows, so a Windows build writes
// out/work/__next.work/__PAGE__.txt instead. The flat URL then 404s, and a
// client navigation that lands while that prefetch is in flight can leave
// <main> empty. Linux builds contain no __next.* directories, so this script
// changes nothing there.
import { existsSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

function flatten(dir, isRoot) {
  let moved = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || (isRoot && entry.name === '_next')) continue;
    const path = join(dir, entry.name);
    if (!entry.name.startsWith('__next.')) {
      moved += flatten(path, false);
      continue;
    }
    for (const file of filesUnder(path)) {
      const target = join(dir, `${entry.name}.${relative(path, file).split(sep).join('.')}`);
      if (existsSync(target)) throw Error(`flatten-segment-paths: ${target} already exists`);
      renameSync(file, target);
      moved += 1;
    }
    rmSync(path, { recursive: true });
  }
  return moved;
}

// Returns the number of files moved; 0 means the export was already flat.
export function flattenSegmentPaths(outDir) {
  if (!existsSync(outDir)) throw Error(`flatten-segment-paths: ${outDir} is missing`);
  return flatten(outDir, true);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const outDir = process.argv[2] ?? 'out';
  const moved = flattenSegmentPaths(outDir);
  if (moved) console.log(`flatten-segment-paths: flattened ${moved} segment file(s) in ${outDir}`);
}
