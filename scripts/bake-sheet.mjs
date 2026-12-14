// Runs the studio's own treatment bakes (src/lite/treatBake.ts) on every sample and saves a contact sheet per effect.
// usage: node scripts/bake-sheet.mjs <lookId> [outDir] [key=value ...]   e.g. node scripts/bake-sheet.mjs 46 out neGlow=0.8
import { chromium } from 'playwright';
import { createServer } from 'vite';
import fs from 'fs';
import path from 'path';

const look = Number(process.argv[2] || 46);
const outDir = path.resolve(process.argv[3] || 'docs/effect-library/tuning');
const cfg = {};
for (const a of process.argv.slice(4)) { const [k, v] = a.split('='); cfg[k] = Number(v); }
fs.mkdirSync(outDir, { recursive: true });
const samples = ['sample-1.png', 'sample-2.png', 'sample-3.png', 'sample-4.png', 'sample-5.png', 'sample-6.png', 'sample-7.jpg', 'sample-8.png', 'sample-9.png', 'sample-10.png'];
const server = await createServer({ server: { port: 5210, strictPort: true } });
await server.listen();
const browser = await chromium.launch({ args: ['--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 700 } });
page.on('pageerror', (e) => console.error('PAGE ERROR', String(e)));
await page.goto('http://localhost:5210/effect-gallery.html');
const dataUrl = await page.evaluate(async ({ look, samples, cfg }) => {
  const m = await import('/src/lite/treatBake.ts');
  const TW = 200, TH = 300;
  const sheet = document.createElement('canvas');
  sheet.width = TW * 5; sheet.height = TH * 4;
  const sctx = sheet.getContext('2d');
  sctx.fillStyle = '#303030'; sctx.fillRect(0, 0, sheet.width, sheet.height);
  for (let i = 0; i < samples.length; i++) {
    const img = new Image();
    img.src = '/samples/' + samples[i];
    await img.decode();
    const k = Math.min(1, 768 / Math.max(img.width, img.height));
    const w = Math.round(img.width * k), h = Math.round(img.height * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, w, h);
    const raw = cx.getImageData(0, 0, w, h);
    const out = m.TREAT_BAKES[look](raw.data, w, h, cfg);
    const oc = document.createElement('canvas'); oc.width = w; oc.height = h;
    oc.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
    const col = i % 5, row = Math.floor(i / 5) * 2;
    const s = Math.min(TW / w, TH / h);
    sctx.drawImage(img, col * TW, row * TH, w * s, h * s);          // source above
    sctx.drawImage(oc, col * TW, (row + 1) * TH, w * s, h * s);     // treated below
  }
  return sheet.toDataURL('image/png');
}, { look, samples, cfg });
const file = path.join(outDir, `look${look}${Object.keys(cfg).length ? '_' + Object.entries(cfg).map(([k, v]) => k + v).join('_') : ''}.png`);
fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
console.log(file);
await browser.close();
await server.close();
