import { describe, expect, it } from 'vitest';
import { LOOK_CATEGORIES, beadPaletteData, RAMP_SIZES, STYLE_NAMES, STYLE_SETTINGS, defaultStyleValues, hexToRgb, packStyle } from '../src/core/styles';

describe('style settings', () => {
  it('has a default inside the range for every setting', () => {
    for (const s of STYLE_SETTINGS) {
      if (s.kind === 'range') {
        expect(s.def).toBeGreaterThanOrEqual(s.min);
        expect(s.def).toBeLessThanOrEqual(s.max);
      } else {
        expect(s.def).toBeLessThan(s.options.length);
      }
      for (const st of s.styles) expect(st).toBeGreaterThan(0), expect(st).toBeLessThan(STYLE_NAMES.length);
    }
  });

  it('uses unique keys and gives each cell look at most four settings (HALFTONE has five by request)', () => {
    const keys = STYLE_SETTINGS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    // the offered looks only: the retired dither slots (14 to 16) are not offered
    for (const st of LOOK_CATEGORIES.flatMap((c) => c.looks).filter((st) => st > 0)) {
      const n = STYLE_SETTINGS.filter((s) => s.styles.includes(st)).length;
      expect(n).toBeLessThanOrEqual(st === 1 ? 5 : 4); // a look may have none (PIXEL ART is its palette only)
    }
  });

  it('packs the settings of one look into the shader slots', () => {
    const v = defaultStyleValues();
    const half = packStyle(1, v);
    expect(half.sp[0]).toBe(v.hShape);
    expect(half.angle).toBeCloseTo((45 * Math.PI) / 180);
    expect(half.edge).toBe(0);
    expect(packStyle(8, v).levels).toBe(32);
    expect(packStyle(8, { ...v, yLevels: 4 }).levels).toBe(4);
    expect(packStyle(8, v).pal).toBe(0);
    expect(packStyle(54, { ...v, kBrick: 0.5, kStud: 0.4, kShuffle: 3, kEmpty: 2 }).mix).toEqual([0.5, 0.4, 3, 2]);
    expect(packStyle(54, v).pal).toBe(2);
    expect(packStyle(54, v).cells).toBe(36);
    expect(packStyle(8, v).cells).toBe(0);
    expect(packStyle(8, { ...v, yCells: 70 }).cells).toBe(70);
    expect(packStyle(8, { ...v, yPalette: 2 }).pal).toBe(2);
    expect(beadPaletteData(0)).toHaveLength(72);
    expect(packStyle(1, { ...v, hEdge: 1 }).edge).toBe(1);
    expect(packStyle(1, { ...v, hGreen: 1, hYellow: 0.2, hWhite: 0.3, hGrey: 0.4 }).mix).toEqual([1, 0.2, 0.3, 0.4]);
    const ascii = packStyle(4, { ...v, aRamp: 1 });
    expect(ascii.ramp).toBe(RAMP_SIZES[1]);
    expect(ascii.cellAspect).toBe(2);
    expect(packStyle(0, v).sp).toEqual([0, 0, 0, 0]);
  });
});

describe('hexToRgb', () => {
  it('reads six-digit hex and falls back to white', () => {
    expect(hexToRgb('#ff0000')).toEqual([1, 0, 0]);
    expect(hexToRgb('00ff00')).toEqual([0, 1, 0]);
    expect(hexToRgb('nope')).toEqual([1, 1, 1]);
  });
});
