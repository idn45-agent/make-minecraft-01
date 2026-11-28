// Flipstone Quarry — submission hand-in script (Node 22+, no dependencies).
//
// The deliverable is static: game/ holds index.html and the ES modules a desktop browser loads
// offline, screenshots/ holds the renders. This script mirrors both next to the output directory
// and then produces out/dossier.json with the kit's vendored make.fun library, which is the same
// builder the gate re-runs against game/ and screenshots/.
//
// Run it from anywhere; paths are anchored to this file, never to the process cwd:
//   MAKEFUN_OUTPUT_DIR=out node main.ts      # locally
//   node /bot/main.ts                        # in the grader (MAKEFUN_OUTPUT_DIR=/output)
// To play the game yourself, `node serve.ts` and browse http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier } from './vendor/makefun-game.ts';

/** Directory this script lives in: the repository root, regardless of where node was invoked. */
const ROOT = dirname(fileURLToPath(import.meta.url));

/** Where the entry is assembled; /output inside the grader's container. */
const DEST = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The gate's own caps (gate.json), repeated here from the scorer's configuration so that a
 * dossier the gate would reject fails here with the same DossierError instead of later:
 * text bytes, up to four images of 256 KiB, 993 game entries under 48 MiB and 1000-byte paths.
 */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Entries that travel with the entry: the playable page and the renders the dossier lists. */
const PAYLOAD = ['game', 'screenshots'] as const;

/** Copy one payload directory into DEST, keeping its name; a missing optional one is skipped. */
function install(name: string): void {
  const source = join(ROOT, name);
  if (!existsSync(source)) return;
  cpSync(source, join(DEST, name), { recursive: true, force: true });
}

/** Assemble the entry directory and write its dossier; returns the dossier's size in bytes. */
function handIn(): number {
  mkdirSync(DEST, { recursive: true });
  for (const name of PAYLOAD) install(name);

  // buildDossier walks DEST itself, so it hashes exactly what the gate will inspect, and returns
  // canonical JSON bytes: deterministic for the same directory contents.
  const dossier = buildDossier(DEST, CAPS);
  writeFileSync(join(DEST, 'dossier.json'), dossier);
  return dossier.byteLength;
}

console.log(`dossier.json written to ${DEST}: ${handIn()} bytes`);
