// Appends the project's own extra grades to public/luts/grades.png (rows 9..15). Run once, after tools/luts/build_atlas.py.
import { chromium } from 'playwright';
import fs from 'node:fs';
const file = 'public/luts/grades.png';
const br = await chromium.launch({ channel: 'chrome' });
const p = await br.newPage();
const out = await p.evaluate(async (src) => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const N = 33;
  const sig = (x, k) => { const f = (v) => 1 / (1 + Math.exp(-k * (v - 0.5))); return (f(x) - f(0)) / (f(1) - f(0)); };
  const mix = (a, b, t) => a + (b - a) * t;
  const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // TEAL, SEPIA, COOL, ROSE, EMERALD, BLEACH, VIOLET. Black stays black.
  const duo = (dark, light, amt) => (r, g, b) => { const y = luma(r, g, b), s = sig(y, 5); return [r, g, b].map((c, i) => mix(c, mix(dark[i] * y * 2, mix(y, light[i], y), s), amt)); };
  const grades = [
    duo([0.0, 0.55, 0.6], [1.0, 0.62, 0.3], 0.75),
    (r, g, b) => { const y = sig(luma(r, g, b), 4); return [Math.min(1, y * 1.12), y * 0.92, y * 0.68]; },
    (r, g, b) => [sig(r, 4) * 0.82, sig(g, 4) * 0.97, Math.min(1, sig(b, 4) * 1.18)],
    duo([0.55, 0.12, 0.35], [1.0, 0.72, 0.76], 0.7),
    duo([0.02, 0.45, 0.25], [0.8, 1.0, 0.72], 0.75),
    (r, g, b) => { const y = luma(r, g, b); return [r, g, b].map((c) => sig(mix(c, y, 0.6), 8)); },
    duo([0.3, 0.1, 0.7], [0.85, 0.75, 1.0], 0.75),
  ];
  const cv = document.createElement('canvas');
  cv.width = N * N;
  cv.height = N * (9 + grades.length);
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0, img.width, N * 9, 0, 0, img.width, N * 9);
  grades.forEach((fn, k) => {
    const d = ctx.createImageData(N * N, N);
    for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
      const i = (g * N * N + b * N + r) * 4;
      fn(r / 32, g / 32, b / 32).forEach((c, j) => (d.data[i + j] = Math.round(Math.max(0, Math.min(1, c)) * 255)));
      d.data[i + 3] = 255;
    }
    ctx.putImageData(d, 0, N * (9 + k));
  });
  return cv.toDataURL('image/png').split(',')[1];
}, 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'));
fs.writeFileSync(file, Buffer.from(out, 'base64'));
await br.close();
