// src/core/melt.ts
// POINT MELT: the front where the picture starts to smear into lime. Shared by the post chain (the smear and the
// colour) and the outline layer (the dots follow the front), so both stay in step.

/** Where the front is, 0 at the left of the picture and 1 at the right. A sweep moves it to and fro, with a pause at each end. */
export function meltFrontAt(front: number, sweep: number, nowMs: number): number {
  if (sweep <= 0) return front;
  const period = 9000;
  const u = (nowMs % period) / period;                       // 0..1
  const tri = u < 0.5 ? u * 2 : 2 - u * 2;                   // out and back
  const e = tri < 0.5 ? 4 * tri * tri * tri : 1 - Math.pow(-2 * tri + 2, 3) / 2;
  return Math.min(1.1, Math.max(-0.1, front + (e - 0.5) * 1.1 * sweep));
}

/**
 * TONES: 0 black shapes on pale paper, 1 the picture keeps its whites (white inside, dark field).
 * The slider's middle follows the picture: a full photo (fullness 0..1) keeps its whites, a word or shape on a field turns to ink.
 */
export function meltTonesFor(slider: number, fullness: number): number {
  if (slider < 0.33) return 0;
  if (slider > 0.66) return 1;
  return Math.min(1, Math.max(0, fullness));
}

/** The same fullness the post chain uses (share of the picture that is subject, smoothed), from the sample. */
export function fullnessOf(subjectFraction: number): number {
  const f = Math.min(1, Math.max(0, (subjectFraction - 0.55) / 0.3));
  return f * f * (3 - 2 * f);
}
