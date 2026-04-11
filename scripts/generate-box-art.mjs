/**
 * Sinh toàn bộ SVG tĩnh: 5 × 4 × 10 × 4 = 800 file trong src/frontend/box-art/
 * Chạy: node scripts/generate-box-art.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ELEMENT_IDS, FORCE_IDS, EMOTION_IDS } from '../src/frontend/boxVisual.js';
import { buildLootBoxSvgWithPrefix } from '../src/frontend/boxSvg.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '../src/frontend/box-art');

fs.mkdirSync(outDir, { recursive: true });

let n = 0;
for (const element of ELEMENT_IDS) {
  for (const force of FORCE_IDS) {
    for (const emotion of EMOTION_IDS) {
      for (let rarity = 1; rarity <= 4; rarity += 1) {
        const artId = `${element}_${force}_${emotion}_r${rarity}`;
        const svg = buildLootBoxSvgWithPrefix(artId, { element, force, emotion, rarity });
        fs.writeFileSync(path.join(outDir, `${artId}.svg`), svg, 'utf8');
        n += 1;
      }
    }
  }
}

console.log(`Wrote ${n} files to ${outDir}`);
