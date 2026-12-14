// Emit the web studio's GLSL and cell-look numbers as files for the Android app.
// One source of truth: the web studio's TypeScript. Run: node scripts/export-shaders.mjs
// Output: android/app/src/main/assets/shaders/*.glsl, styles.json and manifest.json (hashes, so drift is visible in review).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'android', 'app', 'src', 'main', 'assets', 'shaders');
const tmp = join(tmpdir(), `pds-shaders-${process.pid}.mjs`);

// Exported name -> asset file.
const FILES = {
  POINT_VERT: 'point.vert.glsl',
  TRAIL_VERT: 'trail.vert.glsl',
  FRAG_SRC: 'point.frag.glsl', // shared by the point and trail vertex shaders
  CELL_VERT: 'cell.vert.glsl',
  CELL_FRAG_SRC: 'cell.frag.glsl',
  EQ_VERT: 'eq.vert.glsl',
  // the post chain (src/lite/Post.ts)
  POST_VERT: 'post.vert.glsl',
  FRAG_PREFILTER: 'post.prefilter.glsl',
  FRAG_DOWN: 'post.down.glsl',
  FRAG_UP: 'post.up.glsl',
  FRAG_STREAK: 'post.streak.glsl',
  FRAG_BLUR: 'post.blur.glsl',
  FRAG_COMPOSE: 'post.compose.glsl',
  FRAG_DOF: 'post.dof.glsl',
  DEPTH_VERT: 'depth.vert.glsl', // depth of field: the point shader writing depth (src/lite/depthPass.ts)
};

// Post.ts keeps its shaders private. Add the exports at bundle time, so the web file stays unchanged.
const exportPost = {
  name: 'export-post',
  setup(b) {
    b.onLoad({ filter: /lite[\\/]Post\.ts$/ }, async (a) => ({
      loader: 'ts',
      contents: (await readFile(a.path, 'utf8')) +
        '\nexport { VERT as POST_VERT, FRAG_PREFILTER, FRAG_DOWN, FRAG_UP, FRAG_STREAK, FRAG_BLUR, FRAG_COMPOSE, FRAG_DOF };\n',
    }));
  },
};

// The cell looks' fixed numbers (src/core/styles.ts packStyle), so Kotlin does not copy them by hand.
// A recipe look (Panel TEST_LOOKS) changes some settings. List the changes here.
const CELL_STYLES = [1, 2, 3, 4, 7, 8, 9, 10, 11, 13, 17, 18, 19, 20, 21, 22, 27, 52, 53, 54, 55, 56];
const RECIPE_SS = {
  8: { yBevel: 0.22, yGloss: 0.5, yShine: 0.7, yGap: 0.04, yLevels: 32, yPalette: 0, yCells: 70 },
  52: { tWidth: 0.6, tLevels: 8, tVariety: 1, tBg: 0.06 },
  53: { gWeave: 1, gSat: 1.3, gGloss: 0.4, gShine: 0.3, gGap: 0.05 },
};

await build({
  stdin: {
    contents: `export * from './src/lite/shaders';
export * from './src/lite/Post';
export * from './src/lite/depthPass';
export { packStyle, defaultStyleValues, LOOK_TONE_DEFAULTS, beadPaletteData, brickPaletteData, hexToRgb, BEAD_PALETTES, BRICK_PALETTES } from './src/core/styles';`,
    resolveDir: root,
    loader: 'ts',
  },
  plugins: [exportPost],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: tmp,
  logLevel: 'error',
});
const mod = await import(pathToFileURL(tmp).href);
rmSync(tmp, { force: true });

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const manifest = {};
for (const [name, file] of Object.entries(FILES)) {
  const src = mod[name];
  if (typeof src !== 'string' || !src.startsWith('#version 300 es')) {
    throw new Error(`${name} is missing or is not a GLSL ES 3.00 string`);
  }
  writeFileSync(join(outDir, file), src);
  manifest[file] = { export: name, bytes: Buffer.byteLength(src), sha256: createHash('sha256').update(src).digest('hex').slice(0, 16) };
}

const styles = {};
for (const st of CELL_STYLES) {
  const pk = mod.packStyle(st, { ...mod.defaultStyleValues(), ...RECIPE_SS[st] });
  const t = mod.LOOK_TONE_DEFAULTS[st] ?? mod.LOOK_TONE_DEFAULTS[0];
  const pal = st === 54 && pk.pal >= 2 ? mod.brickPaletteData(pk.pal - 2)
    : (st === 8 || st === 53) && pk.pal >= 2 ? mod.beadPaletteData(pk.pal - 2) : null;
  styles[st] = { ...pk, ink: mod.hexToRgb(t.ink), paper: mod.hexToRgb(t.paper), palette: pal ? [...pal] : null };
}
// the fixed palettes of BEAD TILES, GLOW BEADS and BRICKS, in palette order (setting value 2 is the first)
styles.palettes = { bead: mod.BEAD_PALETTES.map((_, i) => [...mod.beadPaletteData(i)]), brick: mod.BRICK_PALETTES.map((_, i) => [...mod.brickPaletteData(i)]) };
writeFileSync(join(outDir, 'styles.json'), JSON.stringify(styles) + '\n');
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

for (const [file, m] of Object.entries(manifest)) console.log(`${file}  ${m.bytes} bytes  ${m.sha256}`);
console.log(`wrote ${Object.keys(manifest).length} shaders to ${outDir}`);
