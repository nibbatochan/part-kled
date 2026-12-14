// src/ui/LookPicker.ts
// The effect tiles: each effect drawn once from the picture on screen, into a small image on its button.
// One system for every tile (src/core/effectPreview.ts): a tile starts from neutral settings and turns on only its own
// effect, so it never changes with what is switched on in the panel. Only a new picture redraws it; drawn tiles are kept.
import { makeEngine, type ExportFrame } from '../web/Exporter';
import { toLiteParams, type ExportSnapshot } from '../web/WebEngine';
import type { Params } from '../core/params';
import { lookPreview, recipePreview, motionPreview, glowPreview } from '../core/effectPreview';
import { Panel } from './Panel';

const TILE_W = 144; // drawn at 2x the 72 x 54 css size so it stays sharp on screen
const TILE_H = 108;
const FRAME: ExportFrame = { aspect: TILE_W / TILE_H, short: TILE_H, zoom: 1, panX: 0, panY: 0 };

interface Tile {
  btn: HTMLButtonElement;
  key: string;
  params: () => Params;
}

export class LookPicker {
  private timer = 0;
  /** Drawn tiles, kept per picture: the sample of a picture is the key, so a new picture starts empty. */
  private drawn = new WeakMap<object, Map<string, string>>();

  /** The picture on screen. The tiles read nothing else from the studio. */
  constructor(private snapshot: () => ExportSnapshot | null) {}

  /** Draw the tiles that are on screen soon (debounced). Call after a change of picture or after tiles are rebuilt. */
  refresh(delayMs = 350): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.render(), delayMs);
  }

  /** Every tile button now in the panel, with the key that names its effect and how to build its settings. */
  private tiles(): Tile[] {
    const out: Tile[] = [];
    document.querySelectorAll<HTMLButtonElement>('#style-grid [data-style]').forEach((btn) => {
      const look = Number(btn.dataset.style);
      out.push({ btn, key: `look:${look}`, params: () => lookPreview(look) });
    });
    document.querySelectorAll<HTMLButtonElement>('#style-grid [data-test]').forEach((btn) => {
      const i = Number(btn.dataset.test);
      const recipe = Panel.TEST_LOOKS[i];
      if (recipe) out.push({ btn, key: `recipe:${recipe.name}`, params: () => recipePreview(recipe.set) });
    });
    document.querySelectorAll<HTMLButtonElement>('#motion-grid [data-mfx]').forEach((btn) => {
      const n = Number(btn.dataset.mfx);
      out.push({ btn, key: `motion:${n}`, params: () => motionPreview(n) });
    });
    document.querySelectorAll<HTMLButtonElement>('#glow-grid [data-glowpat]').forEach((btn) => {
      const n = Number(btn.dataset.glowpat);
      out.push({ btn, key: `glow:${n}`, params: () => glowPreview(n) });
    });
    return out;
  }

  private show(btn: HTMLButtonElement, url: string): void {
    let img = btn.querySelector<HTMLImageElement>('img.look-thumb');
    if (!img) {
      img = document.createElement('img');
      img.className = 'look-thumb';
      img.alt = '';
      btn.prepend(img);
    }
    if (img.src !== url) img.src = url;
  }

  private render(): void {
    const snap = this.snapshot();
    if (!snap) return;
    let store = this.drawn.get(snap.sample);
    if (!store) {
      store = new Map();
      this.drawn.set(snap.sample, store);
    }
    const todo: Tile[] = [];
    for (const t of this.tiles()) {
      const url = store.get(t.key);
      if (url) this.show(t.btn, url);
      else todo.push(t);
    }
    if (!todo.length) return;
    let engine: ReturnType<typeof makeEngine>['engine'] | null = null;
    try {
      // One small engine for all new tiles: only the settings change between them
      const made = makeEngine(snap, FRAME, { w: TILE_W, h: TILE_H });
      engine = made.engine;
      for (const t of todo) {
        engine.setParams({ ...snap.params, ...toLiteParams(t.params()) });
        engine.renderAt(snap.time);
        const url = made.canvas.toDataURL('image/png');
        store.set(t.key, url);
        this.show(t.btn, url);
      }
    } catch {
      // The device cannot make the tile canvas: the buttons keep their text only
    } finally {
      engine?.dispose();
    }
  }
}
