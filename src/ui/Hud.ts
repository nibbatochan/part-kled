// src/ui/Hud.ts
// NODE MAP: a 2D drawing over the picture on the studio canvas. Thin boxes with file-name labels, little tinted
// chips, number readouts, hollow nodes and straight links between them. Everything stays inside the picture.
// The particle engine draws none of it. Boxes and chips show the original colours of the picture, so a treated
// picture (an X-ray look, say) shows its real colours inside them.
// Layout is deterministic: the same picture and seed give the same map. It is alive: boxes drift a little, links
// let go and join another box, numbers and words change.
import type { Params } from '../core/params';
import { fullnessOf, meltFrontAt, meltTonesFor } from '../core/melt';

export interface HudRect { x: number; y: number; w: number; h: number }
export interface HudInput {
  params: Params;
  rect: HudRect | null;                 // the picture on the stage, css px
  source: CanvasImageSource | null;     // the original picture (colours inside the boxes)
  sourceSize: [number, number];
  grid: { w: number; h: number; rgba: Uint8Array } | null; // working picture, for finding the busy places
  points?: { buffer: ArrayBuffer; count: number; aspect: number } | null; // the particles, for the outline
  key: string;                          // picture id
  subjectFraction?: number;             // share of the picture that is subject (0..1)
  morph?: number;                       // 0, or how far a picture change has got: the layers wait, so two pictures are never drawn together
}

const WORDS = ['source.png', 'layer.xray', 'object.main', 'mask.edge', 'depth.map', 'not.found', 'scan.effect', '.stem', '.png', '.xray', '.raw', '.crop', '.hdr', '.mask', 'node.01', 'edge.fine', 'tone.map', 'light.pass', 'detail.hi', 'noise.lo'];
const FONT = '"Martian Mono", ui-monospace, monospace';
const WEIGHT = 100; // the thinnest cut of the variable font

type Kind = 'window' | 'thumb' | 'num' | 'tag';
interface Item { kind: Kind; u: number; v: number; w: number; h: number; tint: number; hub: boolean }
interface Edge { src: number; cands: number[]; period: number; phase: number }
interface Free { u: number; v: number; toward: number }
interface Layout { items: Item[]; edges: Edge[]; free: Free[]; salt: number }

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function h3(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x27d4eb2f, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return h >>> 0;
}

/** A number in the style of the reference: 6398.349, -16.18, 28.7896.543 */
function numberText(r: () => number): string {
  const a = Math.floor(r() * 9000 + 10);
  const b = Math.floor(r() * 900 + 10);
  const form = Math.floor(r() * 4);
  if (form === 0) return `${a}.${b}`;
  if (form === 1) return `-${Math.floor(r() * 90 + 1)}.${Math.floor(r() * 90 + 10)}`;
  if (form === 2) return `${Math.floor(r() * 90 + 10)}.${a}.${b}`;
  return `${a}.${b},${Math.floor(r() * 90 + 10)}`;
}

export class Hud {
  private ctx: CanvasRenderingContext2D | null;
  private layout: Layout | null = null;
  private layoutKey = '';
  private lastDraw = 0;
  private shown = false;
  private fade = 1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
    void document.fonts?.load(`${WEIGHT} 11px ${FONT}`);
  }

  /** Clears and hides the layer. */
  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    const c = this.ctx;
    if (c) c.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  draw(inp: HudInput, now: number): void {
    const ctx = this.ctx;
    const p = inp.params;
    if (!ctx) return;
    if (!(p.hudOn || p.outlineOn) || !inp.rect || !inp.sourceSize[0]) { this.hide(); return; }
    // while the particles change from one picture to the next the layers fade away; they come back once the new picture is whole
    const dtMs = Math.min(200, now - this.lastDraw);
    const target = (inp.morph ?? 0) > 0 ? 0 : 1;
    this.fade += (target - this.fade) * Math.min(1, dtMs / (target ? 500 : 120));
    this.canvas.style.opacity = String(Math.max(0, Math.min(1, this.fade)));
    if (now - this.lastDraw < 15) return; // up to about 60 frames a second, so the movement is smooth
    this.lastDraw = now;
    this.shown = true;
    if (this.fade < 0.02) { this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height); return; }
    const h = p.hud;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) {
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (p.hudOn) {
      const lk = `${inp.key}|${h.boxes}|${h.windows}|${h.links}|${h.seed}|${(inp.rect.w / inp.rect.h).toFixed(2)}`;
      if (!this.layout || lk !== this.layoutKey) {
        this.layout = this.build(inp);
        this.layoutKey = lk;
      }
      this.paint(ctx, inp, this.layout, now);
    }
    if (p.outlineOn) this.paintOutline(ctx, inp, now);
  }

  /** The outlines of the picture shapes as closed loops, in picture coordinates 0..1. A light field means the shapes are the dark parts. */
  private contours(g: NonNullable<HudInput['grid']>): [number, number][][] {
    const step = Math.max(1, Math.ceil(Math.max(g.w, g.h) / 200));
    const mw = Math.floor(g.w / step), mh = Math.floor(g.h / step);
    const lum = new Float32Array(mw * mh);
    const hist = new Float32Array(64);
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const i = ((y * step) * g.w + x * step) * 4;
        const l = (g.rgba[i] * 0.299 + g.rgba[i + 1] * 0.587 + g.rgba[i + 2] * 0.114) / 255;
        lum[y * mw + x] = l;
        hist[Math.min(63, Math.floor(l * 64))]++;
      }
    }
    // Otsu threshold
    let tot = 0, sumAll = 0;
    for (let i = 0; i < 64; i++) { tot += hist[i]; sumAll += i * hist[i]; }
    let wB = 0, sumB = 0, best = 0, thr = 32;
    for (let i = 0; i < 64; i++) {
      wB += hist[i];
      if (!wB) continue;
      const wF = tot - wB;
      if (!wF) break;
      sumB += i * hist[i];
      const mB = sumB / wB, mF = (sumAll - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; thr = i; }
    }
    const t = (thr + 1) / 64;
    let border = 0, bn = 0;
    for (let x = 0; x < mw; x++) { border += lum[x] + lum[(mh - 1) * mw + x]; bn += 2; }
    for (let y = 0; y < mh; y++) { border += lum[y * mw] + lum[y * mw + mw - 1]; bn += 2; }
    const lightField = border / bn > 0.5;
    const W2 = mw + 2, H2 = mh + 2;
    const M = new Uint8Array(W2 * H2);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) M[(y + 1) * W2 + x + 1] = (lightField ? lum[y * mw + x] < t : lum[y * mw + x] > t) ? 1 : 0;
    return this.traceMask(M, mw, mh);
  }

  /** Boundary loops of a mask (padded by one empty cell), in picture coordinates 0..1. */
  private traceMask(M: Uint8Array, mw: number, mh: number): [number, number][][] {
    const W2 = mw + 2;
    const at = (x: number, y: number) => M[y * W2 + x];
    // directed boundary edges with the shape on the right
    const from: number[] = [], to: number[] = [];
    const key = (x: number, y: number) => y * (W2 + 1) + x;
    for (let y = 1; y <= mh; y++) {
      for (let x = 1; x <= mw; x++) {
        if (!at(x, y)) continue;
        if (!at(x, y - 1)) { from.push(key(x, y)); to.push(key(x + 1, y)); }
        if (!at(x + 1, y)) { from.push(key(x + 1, y)); to.push(key(x + 1, y + 1)); }
        if (!at(x, y + 1)) { from.push(key(x + 1, y + 1)); to.push(key(x, y + 1)); }
        if (!at(x - 1, y)) { from.push(key(x, y + 1)); to.push(key(x, y)); }
      }
    }
    const out = new Map<number, number[]>();
    from.forEach((f, i) => { const a = out.get(f); if (a) a.push(i); else out.set(f, [i]); });
    const used = new Uint8Array(from.length);
    const loops: [number, number][][] = [];
    for (let i = 0; i < from.length; i++) {
      if (used[i]) continue;
      const loop: [number, number][] = [];
      let e = i;
      for (let guard = 0; guard < 200000; guard++) {
        used[e] = 1;
        const v = from[e];
        loop.push([((v % (W2 + 1)) - 1) / mw, (Math.floor(v / (W2 + 1)) - 1) / mh]);
        const nxt = (out.get(to[e]) ?? []).find((k) => !used[k]);
        if (nxt === undefined) break;
        e = nxt;
      }
      if (loop.length < 14) continue;
      // a little smoothing, so the dots follow the curve and not the pixel steps
      const n = loop.length;
      const sm: [number, number][] = loop.map((_, k) => {
        let sx = 0, sy = 0;
        for (let d = -2; d <= 2; d++) { const q = loop[(k + d + n) % n]; sx += q[0]; sy += q[1]; }
        return [sx / 5, sy / 5];
      });
      loops.push(sm);
    }
    return loops;
  }

  /** The shapes as the particles draw them: where the dots are, not where the source picture is bright. Sits exactly on what is on screen. */
  private contoursOfPoints(pts: NonNullable<HudInput['points']>): [number, number][][] {
    const side = 220;
    const mw = pts.aspect >= 1 ? side : Math.max(8, Math.round(side * pts.aspect));
    const mh = pts.aspect >= 1 ? Math.max(8, Math.round(side / pts.aspect)) : side;
    const dens = new Float32Array(mw * mh);
    const f32 = new Float32Array(pts.buffer);
    for (let i = 0; i < pts.count; i++) {
      const u = f32[i * 4] / pts.aspect + 0.5, v = 0.5 - f32[i * 4 + 1];
      const x = Math.floor(u * mw), y = Math.floor(v * mh);
      if (x >= 0 && x < mw && y >= 0 && y < mh) dens[y * mw + x]++;
    }
    // a little blur, then a threshold well above the stray dots
    const sm = new Float32Array(mw * mh);
    let top = 0;
    for (let y = 1; y < mh - 1; y++) {
      for (let x = 1; x < mw - 1; x++) {
        let a = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) a += dens[(y + dy) * mw + x + dx];
        sm[y * mw + x] = a / 9;
        top = Math.max(top, a / 9);
      }
    }
    const thr = Math.max(1.2, top * 0.08);
    const W2 = mw + 2, H2 = mh + 2;
    const M = new Uint8Array(W2 * H2);
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) M[(y + 1) * W2 + x + 1] = sm[y * mw + x] >= thr ? 1 : 0;
    return this.traceMask(M, mw, mh);
  }

  private oKey = '';
  private oLoops: [number, number][][] = [];
  private lineLayer: HTMLCanvasElement | null = null;
  private oPts: { u: number; v: number; r: number; ring: boolean; corner: boolean; hu: number; hv: number }[] = [];

  /** POINT MELT dots: filled dots along each outline, closer and bigger on curves and corners, some with a ring, a few with a short handle. */
  private paintOutline(ctx: CanvasRenderingContext2D, inp: HudInput, now: number): void {
    const o = inp.params.outline;
    const rect = inp.rect as HudRect;
    const g = inp.grid;
    if (!g && !inp.points) return;
    const key = `${inp.key}|${o.gap}|${o.size}|${o.rings}|${o.handles}|${rect.w.toFixed(0)}x${rect.h.toFixed(0)}`;
    if (key !== this.oKey) {
      this.oKey = key;
      this.oPts = [];
      this.oLoops = [];
      const unit = rect.h / 600;
      const base = (9 + 26 * o.gap) * unit;
      const r0 = rng(hashStr(inp.key) ^ 0x51ed);
      for (const loop of (inp.points ? this.contoursOfPoints(inp.points) : this.contours(g as NonNullable<typeof g>))) {
        const n = loop.length;
        this.oLoops.push(loop);
        const px = loop.map((q) => q[0] * rect.w), py = loop.map((q) => q[1] * rect.h);
        const cum = new Float32Array(n + 1);
        for (let k = 0; k < n; k++) cum[k + 1] = cum[k] + Math.hypot(px[(k + 1) % n] - px[k], py[(k + 1) % n] - py[k]);
        const L = cum[n];
        if (L < base * 3) continue;
        const pointAt = (d: number): [number, number, number, number] => {
          const dd = ((d % L) + L) % L;
          let lo = 0, hi = n;
          while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= dd) lo = mid; else hi = mid; }
          const a = lo, b = (lo + 1) % n, f = (dd - cum[a]) / Math.max(1e-6, cum[a + 1] - cum[a]);
          const x = px[a] + (px[b] - px[a]) * f, y = py[a] + (py[b] - py[a]) * f;
          const tl = Math.hypot(px[b] - px[a], py[b] - py[a]) || 1;
          return [x, y, (px[b] - px[a]) / tl, (py[b] - py[a]) / tl];
        };
        let d = r0() * base;
        const d0 = d;
        let guard = 0;
        while (d < d0 + L && guard++ < 4000) {
          const [x, y, tx, ty] = pointAt(d);
          const [, , ax, ay] = pointAt(d - base * 1.4);
          const [, , bx, by] = pointAt(d + base * 1.4);
          const turn = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by)));   // 0 straight, larger on curves and corners
          const k = Math.min(1, turn / 0.9);
          const jit = 0.8 + 0.4 * r0();
          const r = o.size * (1.6 + 3.6 * k) * jit * unit * 1.5;
          const corner = turn > 0.7;
          const ring = corner || r0() < o.rings * (0.25 + 0.5 * k);
          let hu = 0, hv = 0;
          if (r0() < o.handles * 0.05) {
            const len = (14 + 22 * r0()) * unit;
            hu = (-ty * len) / rect.w; hv = (tx * len) / rect.h;   // inward: the shape is on the right of the direction
          }
          // a dot sits just outside the edge (the shape is on the right of the direction, so outside is on the left); corners stay on it
          const off = corner ? 0 : r * 0.9 + 1.5 * unit;
          this.oPts.push({ u: (x + ty * off) / rect.w, v: (y - tx * off) / rect.h, r, ring, corner, hu, hv });
          d += base * (1.35 - 0.95 * k);
        }
      }
    }
    const f = inp.params.finish;
    const front = f.meltAmount > 0 ? meltFrontAt(f.meltFront, f.meltSweep, now) : 9;
    const natural = meltTonesFor(f.meltTones ?? 0.5, fullnessOf(inp.subjectFraction ?? 0)) > 0.5;
    const col = natural ? '#e6f0f4' : o.colour;   // dark shapes on paper get a dark line; whites on a dark field get a pale one
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
    // the outline itself, a thin continuous line, drawn up to the melt front
    if (o.line > 0.02) {
      // drawn on a spare layer, then faded out towards the front, so it does not end in a hard cut
      const lc = this.lineLayer ?? (this.lineLayer = document.createElement('canvas'));
      if (lc.width !== ctx.canvas.width || lc.height !== ctx.canvas.height) { lc.width = ctx.canvas.width; lc.height = ctx.canvas.height; }
      const lx = lc.getContext('2d');
      if (lx) {
        lx.setTransform(1, 0, 0, 1, 0, 0);
        lx.clearRect(0, 0, lc.width, lc.height);
        const sc = ctx.canvas.width / Math.max(1, ctx.canvas.clientWidth);
        lx.setTransform(sc, 0, 0, sc, 0, 0);
        lx.strokeStyle = col;
        lx.lineWidth = (1.5 + 5.0 * o.line) * (rect.h / 600);
        lx.lineJoin = 'round';
        for (const loop of this.oLoops) {
          lx.beginPath();
          loop.forEach((q, i) => { const x = rect.x + q[0] * rect.w, y = rect.y + q[1] * rect.h; if (i) lx.lineTo(x, y); else lx.moveTo(x, y); });
          lx.closePath();
          lx.stroke();
        }
        lx.globalCompositeOperation = 'destination-in';
        const x0 = rect.x + Math.max(0, front - 0.08) * rect.w, x1 = rect.x + Math.max(0.001, front + 0.04) * rect.w;
        const gr = lx.createLinearGradient(x0, 0, Math.max(x1, x0 + 1), 0);
        gr.addColorStop(0, 'rgba(0,0,0,1)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        lx.fillStyle = gr;
        lx.fillRect(0, 0, ctx.canvas.clientWidth + 1, ctx.canvas.clientHeight + 1);
        lx.globalCompositeOperation = 'source-over';
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(lc, 0, 0);
        ctx.restore();
      }
    }
    for (const p of this.oPts) {
      const vis = ease((front - p.u) / 0.12 + 0.15);   // dots pop in as the front passes, and thin out where the picture melts
      if (vis <= 0.02) continue;
      const x = rect.x + p.u * rect.w, y = rect.y + p.v * rect.h;
      const r = p.r * vis;
      if (p.hu || p.hv) {
        ctx.strokeStyle = 'rgba(13,15,12,0.8)';
        ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + p.hu * rect.w * vis, y + p.hv * rect.h * vis); ctx.stroke();
        ctx.fillStyle = '#dbf2f9';
        ctx.beginPath(); ctx.arc(x + p.hu * rect.w * vis, y + p.hv * rect.h * vis, r * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (p.ring) {
        ctx.strokeStyle = 'rgba(214,224,230,0.85)';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(x, y, r + (p.corner ? 1.6 : 0.9), 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Busy places of the picture (edges and light) picked well apart, then boxes, chips, readouts and links placed on them. */
  private build(inp: HudInput): Layout {
    const h = inp.params.hud;
    const salt = hashStr(inp.key) ^ Math.imul(h.seed + 1, 2654435761);
    const r = rng(salt);
    const rect = inp.rect as HudRect;
    const asp = rect.w / rect.h;
    const g = inp.grid;
    // saliency on a coarse grid: edge strength plus brightness
    const gw = 48, gh = Math.max(8, Math.round(gw / asp));
    const sal = new Float32Array(gw * gh);
    if (g) {
      const lum = (x: number, y: number) => {
        const i = (Math.min(g.h - 1, Math.max(0, Math.round(y * (g.h - 1)))) * g.w + Math.min(g.w - 1, Math.max(0, Math.round(x * (g.w - 1))))) * 4;
        return (g.rgba[i] * 0.299 + g.rgba[i + 1] * 0.587 + g.rgba[i + 2] * 0.114) / 255;
      };
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          const u = (x + 0.5) / gw, v = (y + 0.5) / gh;
          const d = 1 / gw;
          const gx = lum(u + d, v) - lum(u - d, v);
          const gy = lum(u, v + d * asp) - lum(u, v - d * asp);
          sal[y * gw + x] = Math.hypot(gx, gy) * 3 + lum(u, v) * 0.6 + 0.05;
        }
      }
    } else sal.fill(1);

    const nWin = Math.max(0, Math.round(h.windows));
    const count = nWin + Math.max(0, Math.round(h.boxes));
    const pts: [number, number][] = [];
    const minD = 0.16;
    for (let tries = 0; tries < 900 && pts.length < count + 3; tries++) {
      const x = Math.floor(r() * gw), y = Math.floor(r() * gh);
      if (r() > Math.min(1, sal[y * gw + x] * 1.4) ** 1.6) continue;
      const u = (x + r()) / gw, v = (y + r()) / gh;
      if (pts.some((q) => Math.hypot((q[0] - u) * asp, q[1] - v) < minD)) continue;
      pts.push([u, v]);
    }
    while (pts.length < count + 3) pts.push([r(), r()]);

    const clampIn = (val: number, half: number) => Math.min(0.97 - half, Math.max(0.03 + half, val));
    const items: Item[] = [];
    pts.slice(0, count).forEach(([u, v], i) => {
      let it: Item;
      if (i < nWin) {
        const s = 0.24 + r() * 0.12;
        it = { kind: 'window', u, v, w: s, h: s * asp * (0.75 + r() * 0.35), tint: 0, hub: false };
      } else {
        const t = r();
        if (t < 0.5) {
          const s = 0.05 + r() * 0.03;
          it = { kind: 'thumb', u, v, w: s, h: s * asp * (0.9 + r() * 0.3), tint: r() < 0.5 ? 0 : 1, hub: false };
        } else if (t < 0.82) {
          it = { kind: 'num', u, v, w: 0.17, h: 0.03 * asp * 0.9, tint: 0, hub: r() < 0.4 };
        } else {
          it = { kind: 'tag', u, v, w: 0.1, h: 0.026 * asp * 0.9, tint: 1, hub: false };
        }
      }
      it.u = clampIn(it.u, it.w / 2 + 0.01);
      it.v = clampIn(it.v, it.h / 2 + 0.01);
      // snapped to a square grid, so boxes and links line up
      it.u = Math.round(it.u / 0.02) * 0.02;
      it.v = Math.round(it.v / (0.02 / asp)) * (0.02 / asp);
      items.push(it);
    });

    // links: each box reaches for one of its nearest neighbours (and, by density, a second one). They change over time.
    const dist = (a: Item, b: Item) => Math.hypot((a.u - b.u) * asp, a.v - b.v);
    const edges: Edge[] = [];
    items.forEach((a, i) => {
      const cands = items.map((_, j) => j).filter((j) => j !== i).sort((x, y) => dist(a, items[x]) - dist(a, items[y])).slice(0, 5);
      if (!cands.length) return;
      edges.push({ src: i, cands, period: 2600 + Math.floor(r() * 3600), phase: Math.floor(r() * 6000) });
      if (r() < h.links * (a.hub ? 1 : 0.55)) edges.push({ src: i, cands, period: 3200 + Math.floor(r() * 4200), phase: Math.floor(r() * 6000) });
    });

    // free numbers on a short leader with a filled node
    const free: Free[] = [];
    const nFree = Math.ceil(items.length * 0.5);
    for (let k = 0; k < nFree && items.length; k++) {
      const to = Math.floor(r() * items.length);
      const t = items[to];
      const side = r() < 0.5 ? -1 : 1;
      free.push({ u: Math.min(0.95, Math.max(0.05, t.u + side * (0.1 + r() * 0.1))), v: Math.min(0.95, Math.max(0.05, t.v + (r() - 0.5) * 0.12)), toward: to });
    }
    return { items, edges, free, salt };
  }

  private paint(ctx: CanvasRenderingContext2D, inp: HudInput, L: Layout, now: number): void {
    const p = inp.params.hud;
    const rect = inp.rect as HudRect;
    const col = p.colour;
    const lw = Math.max(0.25, p.line);
    const fs = Math.max(7, Math.min(10, rect.h / 90));
    const font = `${WEIGHT} ${fs}px ${FONT}`;
    const X = (u: number) => rect.x + u * rect.w;
    const Y = (v: number) => rect.y + v * rect.h;
    const salt = L.salt;

    // everything stays inside the picture
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.lineJoin = 'miter';
    ctx.textBaseline = 'alphabetic';
    ctx.font = font;

    // text with a hairline dark halo, so words stay readable over lines and the picture
    const put = (t: string, x: number, y: number) => {
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = 'rgba(10,10,12,0.3)';
      ctx.strokeText(t, x, y);
      ctx.fillText(t, x, y);
    };
    const numAt = (i: number, speed: number) => numberText(rng(h3(salt, i, Math.floor(now / (700 + ((i * 173) % 900) * speed)))));
    const wordAt = (i: number) => WORDS[h3(salt, i + 77, Math.floor(now / (3500 + (i * 311) % 4000))) % WORDS.length];

    const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
    const ease = (t: number) => { const c = clamp01(t); return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2; }; // quartic in and out: quick in the middle
    const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 4);
    const wave = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));

    // where each box sits, and how visible it is: glass boxes fade away and come back, slowly
    const geo = L.items.map((it, i) => {
      let w = it.w * rect.w;
      const h = it.h * rect.h;
      if (it.kind === 'tag') w = ctx.measureText(wordAt(i)).width + 12;
      let alpha = 1;
      if (it.kind === 'window' || it.kind === 'thumb') {
        const per = 7000 + ((i * 937) % 5000);
        const u = ((((now + i * 2311) % per) + per) % per) / per;
        alpha = u < 0.62 ? 1 : u < 0.72 ? 1 - wave((u - 0.62) / 0.1) : u < 0.84 ? 0 : wave((u - 0.84) / 0.12);
      }
      return { cx: X(it.u), cy: Y(it.v), w, h, alpha };
    });
    // a link leaves a box by one of its eight anchors (corners and edge middles), the one facing the other end
    const anchor = (i: number, tx: number, ty: number): [number, number] => {
      const g = geo[i];
      let best: [number, number] = [g.cx, g.cy];
      let bd = Infinity;
      for (let ax = -1; ax <= 1; ax++) {
        for (let ay = -1; ay <= 1; ay++) {
          if (!ax && !ay) continue;
          const x = g.cx + (ax * g.w) / 2, y = g.cy + (ay * g.h) / 2;
          const d = Math.hypot(x - tx, y - ty);
          if (d < bd) { bd = d; best = [x, y]; }
        }
      }
      return best;
    };

    // links first, so boxes sit on top. A link pulls back into its box, then another one grows out to a new box.
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    const nodes: [number, number, number, number][] = [];
    const T = 300; // ms for the change of partner
    L.edges.forEach((e, k) => {
      const t = now + e.phase;
      const epoch = Math.floor(t / e.period);
      const tms = t - epoch * e.period;
      const cur = e.cands[h3(salt, k, epoch) % e.cands.length];
      const prev = e.cands[h3(salt, k, epoch - 1) % e.cands.length];
      let target = cur;
      let len = 1;
      if (tms < T && prev !== cur) {
        const q = tms / T;
        if (q < 0.4) { target = prev; len = 1 - ease(q / 0.4); }     // pulls back into its box
        else { target = cur; len = easeOut((q - 0.4) / 0.6); }       // grows out to the new one
      }
      const gs = geo[e.src], gt = geo[target];
      const pa = anchor(e.src, gt.cx, gt.cy);
      const pbFull = anchor(target, gs.cx, gs.cy);
      const vis = Math.min(gs.alpha, gt.alpha);
      if (vis <= 0.01 || len <= 0.002) return;
      const pb: [number, number] = [pa[0] + (pbFull[0] - pa[0]) * len, pa[1] + (pbFull[1] - pa[1]) * len];
      ctx.globalAlpha = 0.85 * vis;
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
      nodes.push([pa[0], pa[1], 0, vis], [pb[0], pb[1], len < 1 ? 1 : 0, vis]);
    });
    ctx.globalAlpha = 1;
    // hollow nodes where links end; the end that is moving is drawn filled
    nodes.forEach(([x, y, moving, vis], n) => {
      if (!moving && n % 3 === 2) return;
      ctx.globalAlpha = vis;
      ctx.fillStyle = moving ? col : 'rgba(16,16,18,0.9)';
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // free numbers on leaders with a filled node
    ctx.fillStyle = col;
    const vStep = (0.02 * rect.w) / rect.h;
    L.free.forEach((f, k) => {
      const t = L.items[f.toward];
      if (!t) return;
      const tx = X(Math.round(f.u / 0.02) * 0.02), ty = Y(Math.round(f.v / vStep) * vStep);
      const e = anchor(f.toward, tx, ty);
      const a = geo[f.toward].alpha;
      ctx.globalAlpha = 0.8 * a;
      ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(tx, ty, 2.2, 0, Math.PI * 2); ctx.fill();
      const right = tx > rect.x + rect.w * 0.78;
      const left = tx < e[0] || right;
      ctx.textAlign = left ? 'right' : 'left';
      put(numAt(k + 500, 0.6), tx + (left ? -7 : 7), ty - 5);
    });
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // boxes and chips
    const src = inp.source;
    const reveal = Math.max(0, Math.min(1, p.reveal));
    // frosted glass: what is under the box, blurred, with a faint veil. BLUR 0 keeps the box sharp.
    const blurPx = (2 + 14 * Math.max(0, Math.min(1, p.blur))) * (rect.h / 700);
    const frost = (sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number, alpha: number) => {
      if (!src || alpha <= 0) return;
      const px = p.blur <= 0 ? 0 : Math.min(blurPx, Math.min(w, h) * 0.3);
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.globalAlpha = alpha;
      const m = px * 2;                                   // draw a little beyond the box, so the blur has no clear edge
      const kx = sw / w, ky = sh / h;
      if (px > 0) ctx.filter = `blur(${px.toFixed(1)}px)`;
      ctx.drawImage(src, sx - m * kx, sy - m * ky, sw + 2 * m * kx, sh + 2 * m * ky, x - m, y - m, w + 2 * m, h + 2 * m);
      ctx.filter = 'none';
      ctx.fillStyle = 'rgba(214,224,236,0.10)';           // a faint cool veil, so the glass reads as glass
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    };
    L.items.forEach((it, i) => {
      const g = geo[i];
      if (g.alpha <= 0.01) return;
      const w = g.w, h = g.h;
      const x = g.cx - w / 2, y = g.cy - h / 2;
      const sx = (it.u - it.w / 2) * inp.sourceSize[0], sy = (it.v - it.h / 2) * inp.sourceSize[1];
      const sw = it.w * inp.sourceSize[0], sh = it.h * inp.sourceSize[1];
      ctx.globalAlpha = g.alpha;
      if (it.kind === 'window') {
        frost(sx, sy, sw, sh, x, y, w, h, reveal);
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
      } else if (it.kind === 'thumb') {
        frost(sx, sy, sw, sh, x, y, w, h, 0.9 * reveal);
        ctx.fillStyle = it.tint === 0 ? 'rgba(96,66,76,0.42)' : 'rgba(46,84,86,0.55)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
        ctx.fillStyle = col;
        put(wordAt(i), x + w + 5, y + h + 11);
      } else if (it.kind === 'num') {
        ctx.fillStyle = 'rgba(18,18,20,0.82)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        put(numAt(i, 1), x + w / 2, y + h / 2 + fs * 0.34);
        ctx.textAlign = 'left';
      } else {
        ctx.fillStyle = it.tint === 0 ? 'rgba(96,66,76,0.62)' : 'rgba(46,84,86,0.72)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.strokeRect(x + 0.5, y + 0.5, w, h);
        ctx.fillStyle = col;
        ctx.textAlign = 'center';
        put(wordAt(i), g.cx, y + h / 2 + fs * 0.34);
        ctx.textAlign = 'left';
      }
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }
}
