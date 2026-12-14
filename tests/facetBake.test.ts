import { describe, expect, it } from 'vitest';
import { bakeFacet } from '../src/lite/facetBake';

describe('bakeFacet', () => {
  it('keeps alpha (the depth) and leaves empty pixels alone', () => {
    const rgba = new Uint8ClampedArray([200, 200, 200, 255, 10, 10, 10, 0]);
    const out = bakeFacet(rgba, 2, 1);
    expect(out[3]).toBe(255);
    expect(out[7]).toBe(0);
    expect(Array.from(out.slice(4, 7))).toEqual([10, 10, 10]);
  });

  it('a bright subject pixel in the top band is not grey (the orange palette)', () => {
    const out = bakeFacet(new Uint8ClampedArray([240, 240, 240, 255]), 1, 1);
    expect(out[0]).toBeGreaterThan(out[2]);
  });
});
