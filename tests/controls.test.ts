import { describe, expect, it } from 'vitest';
import { sliderFill } from '../src/ui/controls';

describe('sliderFill', () => {
  it('fills from the left edge on a one-sided slider', () => {
    expect(sliderFill(0, 1, 0.25)).toEqual([0, 0.25]);
    expect(sliderFill(2, 32, 32)).toEqual([0, 1]);
  });

  it('fills from zero on a two-sided slider', () => {
    expect(sliderFill(-1, 1, 0.5)).toEqual([0.5, 0.75]);
    expect(sliderFill(-1, 1, -0.5)).toEqual([0.25, 0.5]);
    expect(sliderFill(-180, 180, 0)).toEqual([0.5, 0.5]);
  });

  it('clamps a value outside the range and survives an empty range', () => {
    expect(sliderFill(0, 1, 4)).toEqual([0, 1]);
    expect(sliderFill(1, 1, 1)).toEqual([0, 0]);
  });
});
