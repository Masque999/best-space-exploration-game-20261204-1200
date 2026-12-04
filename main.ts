// Astra Surveyor — the entry program (Node 22, standard library only).
// It hands the game in: it copies this repository's game/ and screenshots/
// beside this file into /output and writes /output/dossier.json with the
// vendored make.fun library, exactly as the kit's starter does, but the
// layout and the refusal report below are written for this entry.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program writes only to MAKEFUN_OUTPUT_DIR. It never deletes anything
// and never writes to the working directory.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, from the kit's RULES.txt: game/ holds at most 993
// files and directories and 48 MiB, index.html at most 1 MiB, screenshots/
// at most 4 images of 256 KiB each, and the dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const counts = { entries: 0, bytes: 0 };
  walkTree(join(out, 'game'), '', [], counts);
  const shots = readdirSync(join(out, 'screenshots'), { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  console.log(`dossier written to ${join(out, 'dossier.json')} (game/: ${counts.entries} entries, ${counts.bytes} bytes; screenshots/: ${shots.join(', ')})`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// ---- refusal report: every cap the entry breaks, one line each ----

// Walk a directory tree the way buildDossier walks it and list what it
// would refuse, so a local run shows all the problems at once instead of
// stopping at the first.
function walkTree(root: string, rel: string, found: string[], counts: { entries: number; bytes: number }): void {
  let listing;
  try {
    listing = readdirSync(join(root, rel), { withFileTypes: true });
  } catch {
    found.push(`dossier: ${rel || '.'} cannot be read`);
    return;
  }
  for (const entry of listing) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    counts.entries += 1;
    if (Buffer.byteLength(path) > caps.game_path_max_bytes) {
      found.push(`dossier cap: game/${path} is a path of ${Buffer.byteLength(path)} bytes (max ${caps.game_path_max_bytes})`);
    }
    const full = join(root, path);
    if (entry.isDirectory()) {
      walkTree(root, path, found, counts);
    } else if (entry.isFile()) {
      counts.bytes += lstatSync(full).size;
    } else {
      found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  }
}

function refusalReport(dir: string, err: Error): string {
  const found: string[] = [];
  const counts = { entries: 0, bytes: 0 };
  walkTree(join(dir, 'game'), '', found, counts);
  if (counts.entries > caps.game_max_files) {
    found.push(`dossier cap: game/ has ${counts.entries} files and directories (max ${caps.game_max_files})`);
  }
  if (counts.bytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/'s files come to ${counts.bytes} bytes (max ${caps.game_max_bytes})`);
  }
  if (!existsSync(join(dir, 'game', 'index.html'))) {
    found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  }
  const lines = [
    'main.ts: no dossier.json written: buildDossier refuses this entry:',
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ];
  return lines.join('\n');
}
