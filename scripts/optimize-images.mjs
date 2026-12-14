// Builds WebP copies of every image in portfolio-media/ at a few widths,
// served by Vercel from public/media/. The site falls back to the original
// raw GitHub URL for any image that has no entry in the manifest yet.
// Run after adding or changing images:  npm run images
import sharp from "sharp";
import { readdir, stat, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const SRC = "portfolio-media";
const OUT = "public/media";
const MANIFEST = "src/media-manifest.json";
const WIDTHS = [640, 1280, 2560];
const EXT = /\.(png|jpe?g|webp)$/i;

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (EXT.test(e.name)) out.push(p);
  }
  return out;
}

const newer = async (a, b) => {
  try { return (await stat(a)).mtimeMs > (await stat(b)).mtimeMs; } catch { return true; }
};

const manifest = {};
const files = await walk(SRC);
let made = 0;
for (const file of files) {
  const rel = path.relative(SRC, file).split(path.sep).join("/");
  const base = rel.replace(EXT, "");
  try {
    const meta = await sharp(file).metadata();
    const widths = WIDTHS.filter((w, i) => i === 0 || w <= meta.width * 1.0001 || WIDTHS[i - 1] < meta.width);
    const done = [];
    for (const w of widths) {
      const target = path.join(OUT, `${base}.w${w}.webp`);
      const rw = Math.min(w, meta.width);
      if (await newer(file, target)) {
        await mkdir(path.dirname(target), { recursive: true });
        await sharp(file).resize({ width: rw, withoutEnlargement: true }).webp({ quality: 82, effort: 5 }).toFile(target);
        made++;
      }
      done.push(rw);
    }
    manifest[rel] = { w: meta.width, h: meta.height, s: widths, a: done };
  } catch (err) {
    console.warn(`skip ${rel}: ${err.message}`);
  }
}
await writeFile(MANIFEST, JSON.stringify(manifest, null, 0) + "\n");
console.log(`${files.length} images, ${made} files written, manifest has ${Object.keys(manifest).length} entries`);
