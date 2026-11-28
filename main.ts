// Flipstone Quarry — hand-in script (Node 22+, no dependencies).
//
// The entry is static: game/ holds the page plus the ES modules it loads, screenshots/ holds the
// three renders. This script stages both into the output directory and then writes out/dossier.json
// with the kit's vendored make.fun library — the same builder the gate re-runs over game/ and
// screenshots/, so a dossier that builds here builds there.
//
// Paths are anchored to this file, never to the process cwd, because the grader runs
//   node /bot/main.ts
// from a foreign directory with MAKEFUN_BOT_DIR=/bot and MAKEFUN_OUTPUT_DIR=/output.
//
// Locally:  MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

/** The repository root: wherever this script sits, no matter where node was started. */
const REPO = dirname(fileURLToPath(import.meta.url));

/** Where the entry is assembled. /output inside the grader's container. */
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Fallback repo root if the grader ships only this file (MAKEFUN_BOT_DIR points at the repo). */
const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? REPO;

/**
 * The gate's caps (gate.json), restated so a dossier the gate would refuse fails here first
 * with the same DossierError instead of being uploaded.
 */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Payload directories, copied under their own names. */
const PAYLOAD = ['game', 'screenshots'];

/** First existing source for a payload directory: beside this script, then the bot dir. */
function sourceOf(name: string): string | null {
  for (const base of [REPO, BOT_DIR]) {
    const candidate = join(base, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function stage(): void {
  mkdirSync(OUT, { recursive: true });
  for (const name of PAYLOAD) {
    const source = sourceOf(name);
    if (!source) continue; // screenshots are optional for the dossier
    cpSync(source, join(OUT, name), { recursive: true, force: true });
  }
}

/**
 * Stage the payload, write the dossier, and report its size.
 * buildDossier walks OUT itself, so it hashes exactly the bytes the gate will inspect and
 * returns canonical JSON — byte-identical for identical contents.
 */
function handIn(): number {
  stage();
  const dossier = buildDossier(OUT, CAPS);
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  return dossier.byteLength;
}

console.log(`dossier.json written to ${OUT}: ${handIn()} bytes`);
