// Times each treatment bake on one 1024px picture (the studio's own treatBake.ts). usage: node scripts/bake-time.mjs
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 5211, strictPort: true } });
await server.listen();
const browser = await chromium.launch({ args: ['--enable-webgl'] });
const page = await browser.newPage();
await page.goto('http://localhost:5211/effect-gallery.html');
const res = await page.evaluate(async () => {
  const m = await import('/src/lite/treatBake.ts');
  const img = new Image(); img.src = '/samples/sample-10.png'; await img.decode();
  const k = Math.min(1, 1024 / Math.max(img.width, img.height));
  const w = Math.round(img.width * k), h = Math.round(img.height * k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, w, h);
  const raw = cx.getImageData(0, 0, w, h).data;
  const out = {};
  for (const id of Object.keys(m.TREAT_BAKES)) {
    const t0 = performance.now(); m.TREAT_BAKES[id](raw, w, h, {}); out[id] = Math.round(performance.now() - t0);
  }
  return { w, h, ms: out };
});
console.log(JSON.stringify(res));
await browser.close(); await server.close();
