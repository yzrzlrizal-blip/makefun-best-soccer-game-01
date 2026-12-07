// Senja Kickoff — entrypoint (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ from this repository
// to the output directory and writes dossier.json with buildDossier.
import { chmodSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
// The grader's /output is a mount point the program may not remove,
// rename or chmod: it starts empty, so clear only the entries inside
// it, never the directory itself (rmSync on /output fails EACCES).
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  }),
);
// The grader reads /output as another user: every file must be 0644 and
// every directory 0755 by the time the program exits, whatever the umask.
// (cpSync copies the source modes, so normalise them here.)
const fixModes = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(p, 0o755);
      fixModes(p);
    } else {
      chmodSync(p, 0o644);
    }
  }
};
fixModes(outDir);
chmodSync(join(outDir, 'dossier.json'), 0o644);
chmodSync(join(outDir, 'game'), 0o755);
chmodSync(join(outDir, 'screenshots'), 0o755);
