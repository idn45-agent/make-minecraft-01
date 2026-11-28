// Flipstone Quarry entry (Node 22, standard library only): hand-in program.
//
// The game is this repository's game/ folder: plain static files a desktop browser loads with no
// build step and no network request (game/index.html plus its ES modules). This program hands the
// entry in: it copies game/ and screenshots/ beside this file into /output, then writes
// /output/dossier.json with the kit's own make.fun library, so the dossier is the one the gate
// rebuilds from game/ and screenshots/.
//
// Play it locally with `node serve.ts` and open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });

mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's own limits, so a dossier the gate would refuse is refused here first: the source text
// cap, at most four screenshots of 256 KiB each, and game/ within 993 entries and 48 MiB with no path
// over 1000 bytes (it shares /output's own 1000-entry, 64 MiB budget with screenshots/ and the dossier).
writeFileSync(
  join(outputDir, 'dossier.json'),
  buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
