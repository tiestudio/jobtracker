import sharp from 'sharp';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const svg = readFileSync(new URL('../public/icons/source.svg', import.meta.url));
const sizes = [16, 32, 48, 128];

for (const size of sizes) {
  const out = fileURLToPath(new URL(`../public/icons/icon${size}.png`, import.meta.url));
  await sharp(svg, { density: 384 }).resize(size, size).png().toFile(out);
  console.log(`wrote icon${size}.png`);
}
