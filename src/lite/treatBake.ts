// src/lite/treatBake.ts
// Six picture treatments, baked into the picture's pixels before the dots are sampled (same hook as FACET).
// A port of tools/treat/treat.py (the reference implementation and the skills under .agents/skills/effects).
// Pure TypeScript, no DOM. Relief comes from the picture's own luminance and silhouette; the subject keeps its
// shape. Bright pixels get particles and black gets none, so every look puts its subject in bright pixels.
// Alpha: cut-out looks keep the picture's alpha. Looks that paint their own field (neon, stipple, glass) are opaque.

/** Slider values (params.treatSet). A missing key falls back to its default, so a bake never sees undefined. */
type Cfg = Record<string, number>;
type Fn = (rgba: Uint8Array | Uint8ClampedArray, w: number, h: number, cfg?: Cfg) => Uint8ClampedArray;
const num = (cfg: Cfg | undefined, key: string): number => (cfg && Number.isFinite(cfg[key]) ? cfg[key] : TREAT_DEFAULTS[key]);

/** Turn an rgb colour around the grey axis by deg degrees. */
function hueRot(rgb: Float32Array, n: number, deg: number): void {
  if (Math.abs(deg) < 0.5) return;
  const a = (deg * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a), k = 1 / 3, q = Math.sqrt(k);
  const m = [
    cs + (1 - cs) * k, k * (1 - cs) - q * sn, k * (1 - cs) + q * sn,
    k * (1 - cs) + q * sn, cs + k * (1 - cs), k * (1 - cs) - q * sn,
    k * (1 - cs) - q * sn, k * (1 - cs) + q * sn, cs + k * (1 - cs),
  ];
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    rgb[i * 3] = r * m[0] + g * m[1] + b * m[2];
    rgb[i * 3 + 1] = r * m[3] + g * m[4] + b * m[5];
    rgb[i * 3 + 2] = r * m[6] + g * m[7] + b * m[8];
  }
}

/** Fully bright colour from a hue in degrees (with a small floor so no channel goes dead). */
function hsv(h: number): number[] {
  const f = (n: number) => { const k = (n + h / 60) % 6; return 0.1 + 0.9 * (1 - Math.max(0, Math.min(k, 4 - k, 1))); };
  return [f(5), f(3), f(1)];
}

import { TREAT_DEFAULTS } from '../core/params';

// ------------------------------------------------------------------ helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a + 1e-9));
  return t * t * (3 - 2 * t);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box blur, running sums, edge clamped. */
function box(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[o + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      tmp[o + x] = acc / n;
      acc += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / n;
      acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** Gaussian blur: three box passes (close to a true gaussian, cost independent of sigma). */
function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (sigma < 0.4) return src;
  const r = Math.max(1, Math.round((Math.sqrt((12 * sigma * sigma) / 3 + 1) - 1) / 2));
  return box(box(box(src, w, h, r), w, h, r), w, h, r);
}

function luma(rgba: ArrayLike<number>, n: number): Float32Array {
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = (0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2]) / 255;
  return L;
}

/** Chamfer distance to the nearest non-mask pixel, in pixels. */
function distance(mask: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const BIG = 1e6;
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? BIG : 0;
  const r2 = Math.SQRT2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + 1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + r2);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + r2);
      }
      d[i] = v;
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!mask[i]) continue;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + r2);
        if (x > 0) v = Math.min(v, d[i + w - 1] + r2);
      }
      d[i] = v;
    }
  // a picture with no empty pixel at all: measure from the frame edge so the form still bulges
  let any = false;
  for (let i = 0; i < mask.length; i++) if (!mask[i]) { any = true; break; }
  if (!any) {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) d[y * w + x] = Math.min(x + 1, y + 1, w - x, h - y);
  }
  return d;
}

/** Local contrast: (L - local mean) / local std inside the mask, so a white and a black subject both give relief. */
function localNorm(L: Float32Array, mask: Uint8Array, w: number, h: number, s: number): Float32Array {
  const m = new Float32Array(L.length), lm = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) { m[i] = mask[i]; lm[i] = L[i] * mask[i]; }
  const mb = blur(m, w, h, s), lb = blur(lm, w, h, s);
  const mu = new Float32Array(L.length), dv = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) { mu[i] = lb[i] / (mb[i] + 1e-4); const d = L[i] - mu[i]; dv[i] = d * d * mask[i]; }
  const vb = blur(dv, w, h, s);
  const out = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) out[i] = (L[i] - mu[i]) / Math.sqrt(vb[i] / (mb[i] + 1e-4) + 1e-3);
  return out;
}

interface Relief { H: Float32Array; mask: Uint8Array; d: Float32Array; dn: Float32Array; Ln: Float32Array; L: Float32Array; sc: number; hasAlpha: boolean }

function relief(rgba: ArrayLike<number>, w: number, h: number, detail: number, inflate: number): Relief {
  const n = w * h, sc = Math.max(w, h) / 1024;
  const mask = new Uint8Array(n);
  let hasAlpha = false;
  for (let i = 0; i < n; i++) { mask[i] = rgba[i * 4 + 3] >= 16 ? 1 : 0; if (!mask[i]) hasAlpha = true; }
  const L = luma(rgba, n);
  if (!hasAlpha) inflate *= 0.25; // a full-frame photo has no silhouette: do not bulge it from the frame
  const Ln = localNorm(L, mask, w, h, 24 * sc);
  const a = blur(Ln, w, h, 2 * sc), b = blur(Ln, w, h, 6 * sc);
  const d = distance(mask, w, h);
  let dmax = 1e-6;
  for (let i = 0; i < n; i++) if (d[i] > dmax) dmax = d[i];
  const dn = new Float32Array(n), H = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    dn[i] = d[i] / dmax;
    H[i] = (detail * (a[i] * 0.55 + b[i] * 0.45) * 0.3 + inflate * Math.sqrt(clamp01(dn[i])) * 2.2) * mask[i];
  }
  return { H, mask, d, dn, Ln, L, sc, hasAlpha };
}

/** Unit normals (x, y, z interleaved) from a height field. */
function normals(H: Float32Array, w: number, h: number, k: number): Float32Array {
  const N = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const gx = (H[y * w + Math.min(w - 1, x + 1)] - H[y * w + Math.max(0, x - 1)]) * 0.5;
      const gy = (H[Math.min(h - 1, y + 1) * w + x] - H[Math.max(0, y - 1) * w + x]) * 0.5;
      let nx = -gx * k, ny = gy * k;
      const l = Math.hypot(nx, ny, 1);
      N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = 1 / l;
    }
  return N;
}

type Stop = [number, number, number, number]; // pos, r, g, b
function ramp(t: number, stops: Stop[], out: number[]): void {
  t = clamp01(t);
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0] || i === stops.length - 1) {
      const a = stops[i - 1], b = stops[i];
      const k = clamp01((t - a[0]) / (b[0] - a[0] + 1e-9));
      out[0] = a[1] + (b[1] - a[1]) * k; out[1] = a[2] + (b[2] - a[2]) * k; out[2] = a[3] + (b[3] - a[3]) * k;
      return;
    }
  }
}

function finish(rgb: Float32Array, rgba: ArrayLike<number>, n: number, opaque: boolean, mask?: Uint8Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const m = mask ? mask[i] : 1;
    out[i * 4] = clamp01(rgb[i * 3] * m) * 255 + 0.5;
    out[i * 4 + 1] = clamp01(rgb[i * 3 + 1] * m) * 255 + 0.5;
    out[i * 4 + 2] = clamp01(rgb[i * 3 + 2] * m) * 255 + 0.5;
    out[i * 4 + 3] = opaque ? 255 : rgba[i * 4 + 3];
  }
  return out;
}

// ------------------------------------------------------------------ LIQUID CHROME (mirror metal)
export const bakeChrome: Fn = (rgba, w, h, cfg) => {
  const n = w * h;
  const liq = num(cfg, 'chLiquid'), bands = num(cfg, 'chBands'), shine = num(cfg, 'chShine'), contrast = num(cfg, 'chContrast');
  const { H, mask, d, dn, Ln, sc } = relief(rgba, w, h, num(cfg, 'chDetail'), 0.55);
  const rip = new Float32Array(n);
  const r = rng(1);
  for (let i = 0; i < n; i++) rip[i] = r() * 2 - 1;
  const nz = blur(rip, w, h, 14 * sc);
  let sd = 0;
  for (let i = 0; i < n; i++) sd += nz[i] * nz[i];
  sd = Math.sqrt(sd / n) + 1e-6;
  for (let i = 0; i < n; i++) H[i] += liq * 0.35 * (nz[i] / sd) * smooth(0, 0.1, dn[i]); // liquid ripple
  const N = normals(H, w, h, 7.0);
  const rgb = new Float32Array(n * 3);
  const c = [0, 0, 0], c2 = [0, 0, 0];
  const SKY: Stop[] = [[0, 0.8, 0.86, 0.95], [0.5, 0.42, 0.52, 0.68], [1, 0.1, 0.16, 0.3]];
  const FLOOR: Stop[] = [[0, 0.02, 0.02, 0.03], [0.7, 0.1, 0.1, 0.12], [1, 0.3, 0.28, 0.27]];
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const nx = N[i * 3], ny = N[i * 3 + 1], nzz = N[i * 3 + 2];
    const rx = 2 * nzz * nx, ry = 2 * nzz * ny;
    const up = ry * 0.9 + rx * 0.25;
    ramp(smooth(-0.1, 1.0, up), SKY, c);
    ramp(smooth(-1.0, 0.0, up), FLOOR, c2);
    const hz = smooth(-0.02, 0.02, up);
    let R = c2[0] * (1 - hz) + c[0] * hz, G = c2[1] * (1 - hz) + c[1] * hz, B = c2[2] * (1 - hz) + c[2] * hz;
    const line = Math.exp(-(((up - 0.02) / 0.035) ** 2)) * 0.9 * shine;
    R += line; G += line * 0.97; B += line * 0.9;
    const box1 = smooth(0.3, 0.34, rx) * (1 - smooth(0.55, 0.6, rx)) * smooth(0.25, 0.3, ry) * (1 - smooth(0.7, 0.75, ry)) * 0.8 * shine;
    R += box1; G += box1 * 0.98; B += box1 * 0.94;
    const Lq = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    const band = 0.65 + 0.35 * Math.cos(Lq * 4 * bands * Math.PI) ** 2;
    const lnv = clamp01(0.5 + 0.25 * Ln[i]);
    const k = band * (0.78 + 0.45 * lnv);
    const rim = Math.exp(-((d[i] / sc / 1.0) ** 2) / (2 * 1.8 * 1.8) * 1) * 0.45;
    const f = (1 - rim) * 1.05;
    const cv = (v: number) => clamp01((Math.pow(Math.max(0, v * k), 0.92) * f - 0.5) * contrast + 0.5);
    rgb[i * 3] = cv(R); rgb[i * 3 + 1] = cv(G); rgb[i * 3 + 2] = cv(B);
  }
  hueRot(rgb, n, num(cfg, 'chHue'));
  return finish(rgb, rgba, n, false, mask);
};

// ------------------------------------------------------------------ HOLO FOIL
export const bakeHolo: Fn = (rgba, w, h, cfg) => {
  const n = w * h;
  const film = num(cfg, 'hoFilm'), sheen = num(cfg, 'hoSheen'), pastel = num(cfg, 'hoPastel'), glintK = num(cfg, 'hoGlint'), phase = num(cfg, 'hoHue') / 360;
  const { H, mask, Ln, L } = relief(rgba, w, h, 1.4, 0.35);
  const N = normals(H, w, h, 5.0);
  const Lb = blur(L, w, h, 3 * (Math.max(w, h) / 1024));
  let hmin = 1e9, hmax = -1e9;
  for (let i = 0; i < n; i++) if (mask[i]) { if (H[i] < hmin) hmin = H[i]; if (H[i] > hmax) hmax = H[i]; }
  const span = hmax - hmin + 1e-6;
  const rgb = new Float32Array(n * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      const lnv = clamp01(0.5 + 0.22 * Ln[i]);
      const nx = N[i * 3], ny = N[i * 3 + 1], nzz = N[i * 3 + 2];
      const thick = 0.9 + (1.1 * (H[i] - hmin)) / span + 0.9 * (1 - nzz);
      const t = thick * 1.6 * film + 0.25 * nx + 0.15 * lnv + phase;
      const lit = 0.46 + 0.54 * Math.min(1, Lb[i] * 1.5);   // dark parts of the picture stay dark foil
      const base = (0.62 + 0.38 * lnv) * lit;
      const u = ((x * 0.8 + y * 1.0) / w) * 0.85;
      const bq = ((((u % 1) + 1) % 1) - 0.5) / 0.07;
      const band = Math.exp(-(bq * bq)) * 0.35 * sheen;
      const ng = Math.max(0, nx * 0.6 + ny * 0.5 + nzz * 0.6);
      const glint = Math.pow(ng, 24) * 0.9 * glintK;
      for (let c = 0; c < 3; c++) {
        const iri = (1 - pastel) + pastel * (0.5 + 0.5 * Math.cos(2 * Math.PI * (t + c / 3)));
        rgb[i * 3 + c] = base * (0.55 + 0.6 * iri) + band + glint;
      }
    }
  return finish(rgb, rgba, n, false, mask);
};

// ------------------------------------------------------------------ NEON TUBE
export const bakeNeon: Fn = (rgba, w, h, cfg) => {
  const n = w * h;
  const glowK = num(cfg, 'neGlow'), det = num(cfg, 'neDetail'), wid = num(cfg, 'neWidth');
  const { mask, L, sc, hasAlpha } = relief(rgba, w, h, 1, 0);
  const Ln = localNorm(L, mask, w, h, 24 * sc);
  const S = blur(Ln, w, h, 1.8 * sc);
  // erode mask 3 px so the cut-out edge does not read as a form edge
  const dist = distance(mask, w, h);
  const e = new Float32Array(n);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -S[i - w - 1] - 2 * S[i - 1] - S[i + w - 1] + S[i - w + 1] + 2 * S[i + 1] + S[i + w + 1];
      const gy = -S[i - w - 1] - 2 * S[i - w] - S[i - w + 1] + S[i + w - 1] + 2 * S[i + w] + S[i + w + 1];
      e[i] = dist[i] > (hasAlpha ? 3 : 6) * sc ? Math.hypot(gx, gy) : 0;
    }
  const sorted = Array.from(e).filter((v, i) => mask[i] && v > 0).sort((a, b) => a - b);
  const p99 = sorted.length ? sorted[Math.floor(sorted.length * 0.99)] : 1;
  const form = new Float32Array(n);
  for (let i = 0; i < n; i++) form[i] = smooth(0.28 / det, 0.75 / det, e[i] / (p99 + 1e-6));
  const f08 = blur(form, w, h, 0.8 * sc), f3 = blur(form, w, h, 3 * sc);
  const line = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const thin = smooth(0.06, 0.28, clamp01(f08[i] - 0.55 * f3[i]));
    const sil = hasAlpha && mask[i] ? Math.exp(-(((dist[i] - 1.5 * sc) / (1.6 * sc)) ** 2)) : 0;
    line[i] = clamp01(thin * 0.85 + sil);
  }
  const core = blur(line, w, h, 0.9 * sc * wid), halo = blur(line, w, h, 3.5 * sc * wid), bloom = blur(line, w, h, 14 * sc), haze = blur(line, w, h, 40 * sc);
  const A = hsv(num(cfg, 'neHueA')), B = hsv(num(cfg, 'neHueB'));
  const rgb = new Float32Array(n * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const m = clamp01(0.8 * (y / h) + 0.2 * (x / w));
      const glow = halo[i] * 2.2 + (bloom[i] * 6 * 0.9 + haze[i] * 5 * 0.5) * glowK;
      for (let c = 0; c < 3; c++) {
        const col = A[c] * (1 - m) + B[c] * m;
        const v = col * glow + core[i] * 1.15 + core[i] * core[i] * 0.5;
        rgb[i * 3 + c] = 1 - Math.exp(-v * 1.5);
      }
    }
  return finish(rgb, rgba, n, true);
};

// ------------------------------------------------------------------ STIPPLE INK (bright dots on black)
export const bakeStipple: Fn = (rgba, w, h, cfg) => {
  const n = w * h;
  const dens0 = num(cfg, 'stDensity'), size = num(cfg, 'stSize'), con = num(cfg, 'stContrast'), warm = num(cfg, 'stWarmth');
  const { mask, L, sc } = relief(rgba, w, h, 1, 0);
  const Ln = localNorm(L, mask, w, h, 30 * sc);
  let mean = 0, cnt = 0;
  for (let i = 0; i < n; i++) if (mask[i]) { mean += L[i]; cnt++; }
  mean /= Math.max(1, cnt);
  const dens = new Float32Array(n);
  for (let i = 0; i < n; i++) dens[i] = mask[i] ? Math.pow(clamp01(0.5 + (0.28 * Ln[i] + 0.35 * (L[i] - mean)) * con), 1.25) : 0;
  const dd = blur(dens, w, h, 0.8 * sc);
  const rs = rng(7);
  const rmin = (2.4 * sc * 1.3) / Math.sqrt(dens0), rmax = (7.0 * sc * 1.3) / Math.sqrt(dens0), cell = rmax;
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
  const grid: number[][] = Array.from({ length: gw * gh }, () => []);
  const px: number[] = [], py: number[] = [], pr: number[] = [];
  const target = Math.round(42000 * sc * sc * 1.4 * dens0);
  const tries = target * 14;
  for (let t = 0; t < tries && px.length < target; t++) {
    const x = Math.floor(rs() * w), y = Math.floor(rs() * h);
    const dv = dd[y * w + x];
    if (rs() >= Math.pow(dv, 1.1)) continue;
    const r = rmax - (rmax - rmin) * dv;
    const cx = Math.floor(x / cell) + 1, cy = Math.floor(y / cell) + 1;
    let ok = true;
    for (let ax = -1; ax <= 1 && ok; ax++)
      for (let ay = -1; ay <= 1 && ok; ay++)
        for (const j of grid[(cy + ay) * gw + cx + ax]) {
          const rr = 0.5 * (r + pr[j]);
          if ((px[j] - x) ** 2 + (py[j] - y) ** 2 < rr * rr) { ok = false; break; }
        }
    if (ok) { grid[cy * gw + cx].push(px.length); px.push(x); py.push(y); pr.push(r); }
  }
  const ink = new Float32Array(n);
  const rad = 1.05 * Math.max(0.9, sc * 1.3) * size;
  const ri = Math.ceil(rad + 1);
  for (let j = 0; j < px.length; j++)
    for (let dy = -ri; dy <= ri; dy++)
      for (let dx = -ri; dx <= ri; dx++) {
        const x = px[j] + dx, y = py[j] + dy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const v = clamp01(rad + 0.5 - Math.hypot(dx, dy));
        const i = y * w + x;
        if (v > ink[i]) ink[i] = v;
      }
  const rgb = new Float32Array(n * 3);
  const PAPER = [0.9 + 0.05 * warm, 0.95 - 0.07 * warm, 1.0 - 0.12 * warm];
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = PAPER[c] * ink[i];
  return finish(rgb, rgba, n, true);
};

// ------------------------------------------------------------------ REFRACT GLASS (black field, glass body)
export const bakeGlass: Fn = (rgba, w, h, cfg) => {
  const n = w * h;
  const gStr = num(cfg, 'glStrength'), frost = num(cfg, 'glFrost'), rimK = num(cfg, 'glRim');
  const { H, mask, d, dn, Ln, sc } = relief(rgba, w, h, 1.0, 0.7);
  const N = normals(H, w, h, 6.0);
  const Hbig = blur(H, w, h, 5 * sc);
  const lens = new Float32Array(n);
  for (let i = 0; i < n; i++) lens[i] = Hbig[i] * 0.6 + 1.6 * Math.sqrt(clamp01(dn[i]));
  const NB = normals(lens, w, h, 14.0);
  // lit studio backdrop: gradient, two light strips, a floor line
  const bgAt = (x: number, y: number) => {
    const u = x / w, v = y / h;
    let b = 0.42 + 0.28 * (1 - v) + 0.12 * u;
    for (const [cx, wd, amp] of [[0.12, 0.05, 0.55], [0.88, 0.05, 0.55]]) b += amp * Math.exp(-(((u - cx) / wd) ** 2));
    b -= 0.3 * Math.exp(-(((v - 0.55) / 0.22) ** 2)) * (Math.sin(u * 14) * 0.5 + 0.5) * 0.5;
    b += 0.3 * Math.exp(-(((v - 0.88) / 0.035) ** 2));
    return b + (0.55 - b) * frost * 0.7;
  };
  const rgb = new Float32Array(n * 3);
  const disp = [1.0, 1.1, 1.22], gain = [0.93, 1.0, 1.1], tint = [0.88, 1.0, 0.97];
  const hv = [0.35, 0.55, 0.75]; const hl = Math.hypot(hv[0], hv[1], hv[2]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      const nx = N[i * 3], ny = N[i * 3 + 1], nzz = N[i * 3 + 2];
      const shade = 0.88 + 0.3 * clamp01(0.5 + 0.3 * Ln[i]);
      const fres = Math.pow(1 - nzz, 2.0);
      const spec = Math.pow(Math.max(0, (nx * hv[0] + ny * hv[1] + nzz * hv[2]) / hl), 70) * (1 - frost * 0.6);
      const inner = Math.exp(-(((d[i] / sc - 4.5) / 1.3) ** 2));
      const edge = Math.exp(-(((d[i] / sc - 0.6) / 1.1) ** 2)) * 0.55;
      for (let c = 0; c < 3; c++) {
        const off = gStr * 150 * sc * disp[c];
        const sx = Math.min(w - 1, Math.max(0, x - NB[i * 3] * off));
        const sy = Math.min(h - 1, Math.max(0, y - NB[i * 3 + 1] * off));
        let body = bgAt(sx, sy) * gain[c] * tint[c] * shade * (0.85 + 0.35 * (1 - nzz));
        body += (fres * [0.7, 0.88, 0.95][c] + inner * 0.25 * [0.8, 1, 1][c]) * rimK + spec * 1.2;
        rgb[i * 3 + c] = body * (1 - edge * 0.6);
      }
    }
  hueRot(rgb, n, num(cfg, 'glHue'));
  return finish(rgb, rgba, n, true, mask);
};

// ------------------------------------------------------------------ CRYSTAL FACET
export const bakeCrystal: Fn = (rgba, w, h, cfg) => {
  const n = w * h;
  const facets = num(cfg, 'crFacets'), bevelK = num(cfg, 'crBevel'), conK = num(cfg, 'crContrast');
  const { H, mask, L, Ln, sc } = relief(rgba, w, h, 1.0, 0.6);
  const cells = Math.round(1100 * sc * sc * 1.3 * facets);
  const Ls = blur(L, w, h, 2 * sc);
  const wgt = new Float32Array(n);
  let wmax = 1e-6;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const e = Math.hypot(Ls[i + 1] - Ls[i - 1], Ls[i + w] - Ls[i - w]);
      wgt[i] = e;
    }
  const sorted = Array.from(wgt).filter((v, i) => mask[i]).sort((a, b) => a - b);
  const p99 = sorted.length ? sorted[Math.floor(sorted.length * 0.99)] + 1e-6 : 1;
  for (let i = 0; i < n; i++) { wgt[i] = mask[i] ? 0.35 + Math.min(1, wgt[i] / p99) * 1.2 : 0; if (wgt[i] > wmax) wmax = wgt[i]; }
  const rs = rng(11);
  const sx: number[] = [], sy: number[] = [];
  for (let t = 0; t < cells * 80 && sx.length < cells; t++) {
    const x = Math.floor(rs() * w), y = Math.floor(rs() * h);
    if (rs() < wgt[y * w + x] / wmax) { sx.push(x); sy.push(y); }
  }
  if (sx.length < 4) return new Uint8ClampedArray(rgba as ArrayLike<number> as Uint8ClampedArray);
  const m = sx.length;
  // grid lookup for nearest two seeds
  const cs = Math.max(4, Math.sqrt((w * h) / m) * 1.2);
  const gw = Math.ceil(w / cs), gh = Math.ceil(h / cs);
  const buckets: number[][] = Array.from({ length: gw * gh }, () => []);
  const nearest = (x: number, y: number, out: { a: number; da: number; db: number }) => {
    const cx = Math.floor(x / cs), cy = Math.floor(y / cs);
    let da = 1e18, db = 1e18, a = -1;
    for (let ring = 0; ring < 6; ring++) {
      for (let gy = cy - ring; gy <= cy + ring; gy++)
        for (let gx = cx - ring; gx <= cx + ring; gx++) {
          if (Math.max(Math.abs(gx - cx), Math.abs(gy - cy)) !== ring) continue;
          if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue;
          for (const j of buckets[gy * gw + gx]) {
            const dd = (sx[j] - x) ** 2 + (sy[j] - y) ** 2;
            if (dd < da) { db = da; da = dd; a = j; } else if (dd < db) db = dd;
          }
        }
      if (ring >= 1 && db < ((ring) * cs) ** 2) break;
    }
    out.a = a; out.da = Math.sqrt(da); out.db = Math.sqrt(db);
  };
  const fill = () => { for (const b of buckets) b.length = 0; for (let j = 0; j < m; j++) buckets[Math.floor(sy[j] / cs) * gw + Math.floor(sx[j] / cs)].push(j); };
  fill();
  const o = { a: 0, da: 0, db: 0 };
  // two relaxation passes toward the weighted centroid (removes slivers)
  for (let pass = 0; pass < 2; pass++) {
    const ax = new Float64Array(m), ay = new Float64Array(m), aw = new Float64Array(m);
    for (let y = 0; y < h; y += 3)
      for (let x = 0; x < w; x += 3) {
        nearest(x, y, o);
        const ww = wgt[y * w + x] + 1e-3;
        ax[o.a] += ww * x; ay[o.a] += ww * y; aw[o.a] += ww;
      }
    for (let j = 0; j < m; j++) if (aw[j] > 0) { sx[j] = Math.round(0.5 * sx[j] + 0.5 * (ax[j] / aw[j])); sy[j] = Math.round(0.5 * sy[j] + 0.5 * (ay[j] / aw[j])); }
    fill();
  }
  const lab = new Int32Array(n), edge = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) { nearest(x, y, o); lab[y * w + x] = o.a; edge[y * w + x] = o.db - o.da; }
  const Lsm = blur(Ln, w, h, 3 * sc);
  const sum = new Float64Array(m), cnt = new Float64Array(m);
  for (let i = 0; i < n; i++) if (mask[i]) { sum[lab[i]] += Lsm[i]; cnt[lab[i]]++; }
  const N = normals(H, w, h, 6.0);
  const lv = [-0.5, -0.55, 0.67]; const ll = Math.hypot(lv[0], lv[1], lv[2]);
  const shade = new Float32Array(m), tone = new Float32Array(m);
  for (let j = 0; j < m; j++) {
    const i = Math.min(n - 1, Math.max(0, sy[j])) * w + Math.min(w - 1, Math.max(0, sx[j]));
    let fx = N[i * 3] + (rs() * 2 - 1) * 0.22, fy = N[i * 3 + 1] + (rs() * 2 - 1) * 0.22, fz = N[i * 3 + 2] + (rs() * 2 - 1) * 0.05;
    const fl = Math.hypot(fx, fy, fz);
    shade[j] = (fx * lv[0] + fy * lv[1] + fz * lv[2]) / (fl * ll);
    tone[j] = (sum[j] / (cnt[j] + 1e-6)) * (1 + 0.5 * (shade[j] - 0.6));
  }
  const ICE: Stop[] = [[0, 0.02, 0.05, 0.14], [0.35, 0.16, 0.34, 0.62], [0.7, 0.62, 0.82, 0.97], [1, 1, 1, 1]];
  const rgb = new Float32Array(n * 3), c = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const j = lab[i];
    ramp(clamp01(0.5 + 0.34 * tone[j] * conK), ICE, c);
    const line = Math.exp(-((edge[i] / sc / 0.9) ** 2));
    const tip = clamp01(shade[j] * 1.2);
    const add = line * (0.05 + 0.4 * tip) * bevelK + (shade[j] > 0.97 ? 0.18 : 0);
    rgb[i * 3] = c[0] + add; rgb[i * 3 + 1] = c[1] + add; rgb[i * 3 + 2] = c[2] + add;
  }
  hueRot(rgb, n, num(cfg, 'crHue'));
  return finish(rgb, rgba, n, false, mask);
};

/** Look id -> bake. The ids are the slots added in src/core/styles.ts. */
// ------------------------------------------------------------------ CROSS HALO (horizontal laser trails, rainbow bloom)
// What the reference shows, read from the picture:
//  - a dark, cool-black backdrop; a near-black silhouette of the figure;
//  - white-hot light on the figure's head and rim, which streams out to the RIGHT as long horizontal trails;
//  - three stacked trail bands: a rainbow band across the top (red, orange, yellow, green, cyan, blue, one line each),
//    thin orange-red laser lines in the middle, faint cyan-blue lines near the floor;
//  - a bright cyan-white pool of light on the floor under the feet, with an orange reflection;
//  - RGB fringing: red leaks right, blue leaks left, on every edge.
// Trails are per-row, exponential, one decay per channel. Each band has its own hue; lines are thin rows, not blobs.
export const bakeCrossHalo: Fn = (rgba, w, h, cfg) => {
  const n = w * h;
  const sc = Math.max(w, h) / 1024;
  const len = num(cfg, 'cxLength'), lines = num(cfg, 'cxLines'), bloomK = num(cfg, 'cxBloom');
  const glowK = num(cfg, 'cxGlow'), aber = num(cfg, 'cxAber'), dark = num(cfg, 'cxDark'), hueShift = num(cfg, 'cxHue');
  const L = luma(rgba, n);

  // 1. light sources: highlights on the figure (head, rim, arm) and the bright floor pool
  const Lloc = blur(L, w, h, 8 * sc);
  const src = new Float32Array(n);
  for (let i = 0; i < n; i++) src[i] = smooth(0.6, 0.95, L[i]) * clamp01((L[i] - Lloc[i]) * 5);   // only true highlights start a trail

  // 2. band colour and line weight for each row
  const rowCol: number[][] = [], rowW = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    const t = y / h;
    let hue: number, wgt: number;
    if (t < 0.42) { hue = 8 + 230 * (t / 0.42); wgt = 1.0; }          // rainbow band, red at the top to blue
    else if (t < 0.72) { hue = 14 + 18 * ((t - 0.42) / 0.3); wgt = 0.8; } // orange-red laser lines
    else if (t < 0.9) { hue = 185 + 15 * ((t - 0.72) / 0.18); wgt = 0.5; } // cyan lines near the floor
    else { hue = 195; wgt = 0.0; }
    // thin lines: a row mask with a period of about 6 px, so each trail is a line not a smear
    const period = 6 * sc;
    const lineMask = Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * y) / period), 5);
    rowW[y] = wgt * (0.35 + 0.65 * lineMask);
    rowCol[y] = hsv(hue + hueShift);
  }

  // 3. per-channel trails to the right: red reaches furthest, blue shortest (the RGB fringe in the streaks)
  const base = 0.9965 + 0.0025 * len;
  const dec = [base + 0.0006, base, base - 0.0008];
  const trail = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let y = 0; y < h; y++) {
    const yy = y * w;
    for (let c = 0; c < 3; c++) {
      let acc = 0;
      const k = rowCol[y][c] * rowW[y];
      for (let x = 0; x < w; x++) {
        acc = acc * dec[c] + src[yy + x] * k;
        trail[c][yy + x] = acc;
      }
    }
  }
  // normalise to the 99th percentile of the trail energy, so every picture gets the same gain
  const tv = new Float32Array(n);
  for (let i = 0; i < n; i++) tv[i] = (trail[0][i] + trail[1][i] + trail[2][i]) / 3;
  const sorted = Array.from(tv).sort((a, b) => a - b);
  const tnorm = (sorted[Math.floor(n * 0.99)] || 1) + 1e-6;
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) trail[c][i] /= tnorm;

  // 4. bloom and haze of the light, floor pool, and rim edges of the figure
  const warmSrc = new Float32Array(n);
  for (let i = 0; i < n; i++) warmSrc[i] = (trail[0][i] + trail[1][i] + trail[2][i]) / 3;
  const bloom = blur(warmSrc, w, h, 16 * sc);
  const haze = blur(L, w, h, 50 * sc);
  const floor = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const pool = smooth(0.78, 1.0, y / h);
    for (let x = 0; x < w; x++) floor[y * w + x] = pool * smooth(0.25, 0.9, haze[y * w + x] * 2);
  }
  const gx = new Float32Array(n), gy = new Float32Array(n);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx[i] = L[i + 1] - L[i - 1];
      gy[i] = L[i + w] - L[i - w];
    }
  const edge = blur(Float32Array.from(gx, (v, i) => Math.hypot(v, gy[i])), w, h, 1.2 * sc);
  let emax = 1e-6;
  for (let i = 0; i < n; i++) if (edge[i] > emax) emax = edge[i];

  // 5. compose: near-black figure, RGB fringe on its edges, streaks on top, bloom, floor pool, soft roll-off
  const rgb = new Float32Array(n * 3);
  const floorCol = [0.55, 0.9, 1.0];
  const shift = aber * 2.5 * sc;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const edgeK = clamp01((edge[i] / emax) * 2.5);
      for (let c = 0; c < 3; c++) {
        // fringe: red samples from the right, blue from the left, only on edges
        const sx = Math.min(w - 1, Math.max(0, Math.round(x + (c === 0 ? shift : c === 2 ? -shift : 0) * edgeK)));
        const body = (rgba[(y * w + sx) * 4 + c] / 255) * 0.12 * dark;
        let v = body;
        v += trail[c][i] * lines * 0.8;                       // laser lines
        v += bloom[i] * bloomK * 0.35 * rowCol[y][c] * 0.9;   // bloom in the band colour
        v += haze[i] * glowK * 0.12 * [0.9, 0.7, 0.6][c];     // soft atmosphere
        v += floor[i] * floorCol[c] * 0.9;                    // cyan-white floor pool
        v += edgeK * src[i] * [1.0, 0.95, 0.9][c] * 0.6;      // white-hot rim on the figure
        rgb[i * 3 + c] = 1 - Math.exp(-v * 1.3);
      }
    }
  return finish(rgb, rgba, n, true);
};

export const TREAT_BAKES: Record<number, Fn> = {
  44: bakeChrome,
  45: bakeHolo,
  46: bakeNeon,
  47: bakeStipple,
  48: bakeGlass,
  49: bakeCrystal,
  50: bakeCrossHalo,
};
