// STREET CUP — make.fun entry point (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library, no network).
// This program copies game/ and screenshots/ beside this file to /output and
// writes /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, closeSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files, in all, or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('street-cup: dossier.json written to ' + out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every concrete problem so a
  // local run shows all of them at once instead of one at a time.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of dossierRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// Every refusal buildDossier would make of the copied tree, one line each:
// a missing game/ or index.html, a missing or oversized screenshot, a bad
// screenshot name or file type. Reads only directory listings and each
// screenshot's first bytes, so it never fails on a file it is checking.
function dossierRefusals(dir) {
  const found = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const n = (v) => v.toLocaleString('en-US');
  if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  let shots = [];
  try {
    shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max 4)`);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    let size = 0;
    try { size = lstatSync(path).size; } catch { found.push(`dossier: screenshots/${name} cannot be read`); continue; }
    if (size > 262144) found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max 262,144)`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}
