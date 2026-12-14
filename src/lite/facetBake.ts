// src/lite/facetBake.ts
// FACET, baked into the picture before it becomes dots: a faceted diamond grid. Each cell is a diamond lit
// as a little pyramid (four facets), coloured by the learned band palette (FACET_BANDS): height picks the band,
// brightness picks the tone. Gaps between diamonds show paper. Runs on the picture's own pixels, so the facets
// are drawn at picture resolution. Alpha (the depth) is left alone.
import { FACET_BANDS } from './facetPalette';

const PAPER: [number, number, number] = [0.96, 0.95, 0.94];
/** Cells across the picture. */
const CELLS = 40;
/** Light direction, from the top-left and in front. */
const LX = -0.5, LY = -0.6, LZ = 0.62;
const LN = Math.hypot(LX, LY, LZ);

/** Returns a new RGBA buffer, w x h, with the facets in rgb and the original alpha. */
export function bakeFacet(rgba: Uint8Array | Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba.length);
  out.set(rgba);
  let top = h, bottom = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] >= 8) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        break;
      }
    }
  }
  const span = Math.max(1, bottom - top);
  const nb = FACET_BANDS.length;
  const cs = w / CELLS; // cell size in picture pixels
  for (let y = 0; y < h; y++) {
    const bf = Math.min(nb - 1, Math.max(0, ((y - top) / span) * (nb - 1)));
    const b0 = Math.floor(bf), b1 = Math.min(nb - 1, b0 + 1), bt = bf - b0;
    const band0 = FACET_BANDS[b0], band1 = FACET_BANDS[b1];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (rgba[i + 3] < 8) continue; // no subject here
      const r = rgba[i] / 255, g = rgba[i + 1] / 255, b = rgba[i + 2] / 255;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // ink: the band's shadow-to-highlight tones, picked by brightness, then lerped between the two bands
      const tone = (band: number[][]): [number, number, number] => {
        const a = lum < 0.5 ? band[0] : band[1];
        const z = lum < 0.5 ? band[1] : band[2];
        const k = lum < 0.5 ? lum * 2 : (lum - 0.5) * 2;
        return [0, 1, 2].map((c) => a[c] + (z[c] - a[c]) * k) as [number, number, number];
      };
      const t0 = tone(band0), t1 = tone(band1);
      const ink = [0, 1, 2].map((c) => t0[c] + (t1[c] - t0[c]) * bt);
      // diamond cell: q runs -0.5..0.5 across the cell; |qx| + |qy| <= 0.5 is the diamond
      const px = x / cs, py = y / cs;
      const qx = px - Math.floor(px) - 0.5, qy = py - Math.floor(py) - 0.5;
      const inside = Math.abs(qx) + Math.abs(qy) <= 0.5;
      let col: number[];
      if (!inside) {
        col = PAPER;
      } else {
        // pyramid normal: the facets tilt away from the diamond's centre
        const nz = 0.5 - (Math.abs(qx) + Math.abs(qy));
        const nx = qx * 2, ny = qy * 2;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const dot = (nx * LX + ny * LY + nz * LZ) / (nl * LN);
        const shade = 0.45 + 0.8 * Math.max(0, dot);
        col = ink.map((v) => Math.min(1, v * shade));
      }
      for (let c = 0; c < 3; c++) out[i + c] = Math.round(Math.min(1, Math.max(0, col[c])) * 255);
    }
  }
  return out;
}
