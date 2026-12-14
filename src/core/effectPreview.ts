// src/core/effectPreview.ts
// The one description of how an effect tile (thumbnail) is drawn.
// Every tile starts from the same neutral settings (no effect on, default tone) and turns on only its own effect,
// so a tile looks the same whatever the person has switched on in the panel. Only the picture on screen changes it.
import { withEffectsStart, type Params } from './params';
import {
  isTreat, CHROME_FILTER, FACET_FILTER, PRISMATIC_FILTER, LINED_FILTER, BLOOD_FILTER, AURA_FILTER, ECSTASY_FILTER, BLIGHT_FILTER,
  REDMET_FILTER, CONVULSIONS_FILTER, SHAKE_FILTER, SOFTWORD_FILTER, FUR_FILTER, CUMULUS_FILTER, ARANCIA_FILTER, ROCK_FILTER,
  BLEND_FILTER, CHROMA2_FILTER, GLASS_GREEN_FILTER, CANDY_FILTER, CABR_FILTER,
} from './styles';

/** The look numbers that are filters on the dots, and the switch each one turns on. */
export const FILTER_FLAG: Record<number, keyof Params> = {
  [CHROME_FILTER]: 'chromeOn',
  [FACET_FILTER]: 'facetOn',
  [PRISMATIC_FILTER]: 'prismaticOn',
  [LINED_FILTER]: 'linedOn',
  [BLOOD_FILTER]: 'bloodOn',
  [AURA_FILTER]: 'auraOn',
  [ECSTASY_FILTER]: 'ecstasyOn',
  [BLIGHT_FILTER]: 'blightOn',
  [REDMET_FILTER]: 'redmetOn',
  [CONVULSIONS_FILTER]: 'convulsionsOn',
  [SHAKE_FILTER]: 'shakeOn',
  [SOFTWORD_FILTER]: 'softwordOn',
  [FUR_FILTER]: 'furOn',
  [CUMULUS_FILTER]: 'cumulusOn',
  [ARANCIA_FILTER]: 'aranciaOn',
  [ROCK_FILTER]: 'rockOn',
  [BLEND_FILTER]: 'blendOn',
  [CHROMA2_FILTER]: 'chroma2On',
  [GLASS_GREEN_FILTER]: 'glassGreenOn',
  [CANDY_FILTER]: 'candyOn',
  [CABR_FILTER]: 'cabrOn',
};

/** The settings every tile starts from: the studio's start settings, nothing switched on. */
export function previewBase(): Params {
  return withEffectsStart();
}

/** A tile for a look number: a cell look, a picture treatment or a filter on the dots. */
export function lookPreview(look: number): Params {
  const base = previewBase();
  if (isTreat(look)) return { ...base, style: 0, treat: look };
  const flag = FILTER_FLAG[look];
  if (flag) return { ...base, style: 0, [flag]: true };
  return { ...base, style: look };
}

/** A tile for a recipe effect: its own settings applied to the neutral base. */
export function recipePreview(set: (p: Params) => Params): Params {
  return set(previewBase());
}

/** A tile for a motion effect. */
export function motionPreview(motionFx: number): Params {
  return { ...previewBase(), motionFx };
}

/** A tile for a glow pattern in the STACK view. */
export function glowPreview(glowPat: number): Params {
  const base = previewBase();
  return { ...base, glow: { ...base.glow, glowPat, glowPatAmt: 1 } };
}
