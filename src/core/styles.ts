// src/core/styles.ts
// The cell looks (web build): their names, per-look settings and how those settings reach the shader.
// Kept free of DOM and GL code so the studio panel, the engine and tests share one description.

/** Look numbers: 0 DOTS (the point look), then the cell looks. Each look keeps its own cell, colour and tone. */
export const STYLE_NAMES = ['DOTS', 'HALFTONE', 'TILES', 'DITHER', 'ASCII', 'LINES', 'LINED', 'WIRE', 'GLASS', 'CRT', 'BARS', 'STICKER', 'BLOOD SHADOW', 'SCAN', 'CROSS', 'BLOCKS', 'CLUSTER', 'PALETTE', 'INK', 'DISSOLVE', 'CGA', 'STIPPLE', 'PIXEL ART', 'HALO', 'AURA', 'CHROME', 'PRISMATIC', 'X-RAY', 'ECSTASY', 'BLIGHT', 'REDMET', 'SHAKE-MASK', 'CONVULSIONS', 'SOFTWORD', 'FUR', 'CLOUD', 'ARANCIA', 'BLEND', 'ROCK', 'CHROMA 2', 'GLASS GREEN', 'CANDY', 'C-ABR', 'FACET', 'LIQUID CHROME', 'HOLO FOIL', 'NEON TUBE', 'STIPPLE INK', 'REFRACT GLASS', 'CRYSTAL', 'CROSS HALO', 'GLASS LINE', 'STITCH', 'GLOW BEADS', 'BRICKS', 'TILE PATTERNS', 'BAYER'] as const; // 5 (LINES) and 14 to 16 are retired: their slots stay so the numbers do not move. 25 CHROME is a filter on the dots

/** Every effect sits in one group; the EFFECTS picker shows them grouped.
 *  `looks` are style numbers; `tests` are the names of the recipe effects (Panel TEST_LOOKS) that belong to the group. */
export const LOOK_CATEGORIES: { name: string; looks: number[]; tests?: string[] }[] = [
  // round dots in a grid
  { name: 'DOTS', looks: [0, 1, 37], tests: [] },
  // square cells, tiles, beads, bricks
  { name: 'MOSAIC', looks: [2, 22], tests: ['BEAD TILES', 'GLOW BEADS', 'BRICKS'] },
  // patterns built by rule, one per cell
  { name: 'PROCEDURAL', looks: [], tests: ['BLOCK MOSAIC', 'TILE PATTERNS', 'STITCH', 'POINT MELT', 'RING GRID'] },
  // letters drawn by the dots
  { name: 'TEXT', looks: [4, 33, 31], tests: ['GLYPH STACK'] },
  // polished or mirrored metal
  { name: 'METAL', looks: [25, 30, 39] },
  // old screens
  { name: 'RETRO', looks: [9, 13] },
  // ink, line work and print
  { name: 'GRAPHIC', looks: [6, 29, 12, 32, 49], tests: ['CONTOUR LINES', 'LINE HALFTONE', 'CAPILLARY', 'NODE MAP'] },
  // noise and ordered dither
  { name: 'DITHER', looks: [3, 17, 21, 56] },
  // one-bit and fixed-palette bitmaps, two-colour prints
  { name: 'BITMAP', looks: [18, 19, 20] },
  // light that comes from the figure
  { name: 'GLOW', looks: [24, 27, 28, 46, 50] },
  // skins and materials
  { name: 'SURFACE', looks: [35, 36, 38, 41], tests: ['MONO RED'] },
  // glass, crystal and prisms
  { name: 'GLASS', looks: [40, 42, 48, 51, 26], tests: ['RED GLASS'] },
];

/** Six picture treatments (src/lite/treatBake.ts): the picture is treated first, then sampled into dots. One params field, `treat`, holds the active id (0 = none). */
export const TREAT_IDS = [46, 47, 48, 49, 50, 51];
export const isTreat = (look: number) => look >= 44 && look <= 51;

/** The CHROME tile is a filter too: it puts a metal finish on the dots (chromeOn) and keeps the dots base, with no cell. */
export const CHROME_FILTER = 25;

/** The AURA tile replaces BLUE HALO in slot 24: a filter on the dots, a figure lit from within. */
export const AURA_FILTER = 24;

/** The PRISMATIC tile is a filter on the dots: bright parts split into rainbow streaks that run outward. */
export const PRISMATIC_FILTER = 26;

/** The ECSTASY tile is a filter on the dots: a translucent blue resin figure, lit from within. */
export const ECSTASY_FILTER = 28;

/** The BLIGHT tile is a filter on the dots: black ink washes with a grey haze and speckled edges, like sumi ink on paper. */
export const BLIGHT_FILTER = 29;

/** The REDMET tile is a filter on the dots: a red-hot mirror finish, the picture reflecting a red sky, with white rim highlights. */
export const REDMET_FILTER = 30;

/** The LINED tile is a filter on the dots (it replaced the GLOW look): vertical lines, wider where the picture is brighter. */
export const LINED_FILTER = 6;

/** The BLOOD SHADOW tile is a filter on the dots (it replaced the BRUTAL look): a two-ink screenprint, black masses with a red plate printed slightly off register. */
export const BLOOD_FILTER = 12;

/** The SOFTWORD tile is a filter on the dots in DOTS: ASCII characters laid on a fixed grid, picked by brightness, with a soft glow. */
export const SOFTWORD_FILTER = 33;

/** The FUR tile is a filter on the dots, in SURFACE: a short felt pile, fine fibres catching light, a fuzzy edge, like a tennis ball. */
export const FUR_FILTER = 34;

/** The ARANCIA tile is a filter on the dots, in SURFACE: a citrus skin. Dimpled pores, a pale pith web over the pulp, a soft gloss. */
export const ARANCIA_FILTER = 36;

/** The CHROMA 2 tile is a filter on the dots, in METAL: a dark glossy slab, its surface lit blue, orange and red, with white edge light. */
export const CHROMA2_FILTER = 39;

/** The GLASS GREEN tile is a filter on the dots, in SURFACE: emerald green glass with high gloss specular highlights, deep refractive shadows, and a vivid lime rim light. */
export const GLASS_GREEN_FILTER = 40;

/** The CANDY tile is a filter on the dots, in SURFACE: glossy translucent orange candy with slick specular crests, deep amber shadows, and warm internal glow. */
export const CANDY_FILTER = 41;
/** The FACET tile is a filter on the picture, in GLASS: a faceted diamond grid, orange above and black below. */
export const FACET_FILTER = 43;

/** The C-ABR tile is a filter on the dots, in GLASS: dark obsidian glass with chromatic aberration caustics, prismatic spectral dispersion, and slick specular crests. */
export const CABR_FILTER = 42;

/** The ROCK tile is a filter on the dots, in SURFACE: carved stone. Charcoal faces, fine light grain, chipped edges and pale cracks. */
export const ROCK_FILTER = 38;

/** The CLOUD tile is a filter on the dots, in SURFACE: a puffy white cloud lit from above, with warm light bleeding into it. */
export const CUMULUS_FILTER = 35;

/** The BLEND tile is a filter on the dots, in DOTS: each dot soft-light blended with a softened copy of the picture, warmed by its light. */
export const BLEND_FILTER = 37;

/** The CONVULSIONS tile is a filter on the dots in GRAPHIC: ink contour lines and jittering hatch strokes, like a fine line drawing. */
export const CONVULSIONS_FILTER = 32;

/** The SHAKE-MASK tile is a filter on the dots (in TEXT): a motion-smeared photo with a word of letters, drawn by the dots, showing through in patches. */
export const SHAKE_FILTER = 31;


/** The hint shown on each look's button. */
export const LOOK_TITLES: Record<number, string> = {
  0: 'Soft dots, the default look',
  1: 'Dot size follows brightness, on a turned grid',
  2: 'Flat square tiles',
  3: 'Ordered dither: pure ink dots, a printed-pixel pattern',
  4: 'Text characters, thin to dense',
  6: 'Lined filter: the dots gather into vertical lines, wider where the picture is brighter, like a moire print',
  7: 'The cell grid drawn as thin lines, like a wireframe',
  8: 'Bevelled glass tiles with a highlight',
  9: 'Red, green and blue bars in each cell, with scan lines',
  10: 'Little 3D blocks: brighter parts stand taller',
  11: 'Glossy stickers with a white border and a drop shadow',
  12: 'Blood shadow filter: shadows turn to black ink with a red plate printed slightly off register, like a two-ink screenprint',
  13: 'Scan dither: rows of light on a dark screen, green phosphor',
  17: 'Palette dither: four colours, black, navy, orange and cream',
  18: 'One ink on black, a fine per-pixel noise dither (1-bit print)',
  19: 'Pixel cells on a gradient ramp, dithered so it breaks into dots. Black stays empty',
  20: 'CGA 16-colour palette: nearest colour, dithered between the two closest',
  21: 'Stipple: four small dots per cell, each reading its own grey. The grey sets the size and the chance of a dot, so lights are dense and mid greys show mid dots',
  22: 'Pixel art: each cell snapped to a fixed 24-colour palette, the colours of a pixel-art picture',
  24: 'Aura filter: the bright parts turn white and glow ice blue over the dark ground, like a figure lit from within',
  27: 'X-ray: a blue scan on black. Bright parts glow pale like bone, mid parts run blue, dark parts go black',
  25: 'Chrome filter: the dots take a polished blue steel finish. Edges and details catch light, flat areas keep the picture',
  26: 'Prismatic filter: bright parts split into rainbow streaks that run outward, like light through a prism',
  28: 'Ecstasy filter: a translucent blue resin figure, dark navy in the shadows, bright azure and pale white where it is lit from within',
  29: 'Blight filter: black ink washes on paper, a grey haze bleeding out from the dark masses, with speckled edges',
  38: 'Rock filter: carved stone. Charcoal faces with a fine light grain, pale cracks branching through the dark, chipped edges and pockmarks',
  36: 'Arancia filter: a citrus skin. Fine dimpled pores, a pale pith web cracking over the pulp, and a soft wet gloss',
  34: 'Fur filter: a short felt pile. Fine fibres catch light and shade the gaps between them, and the edge frays, like a tennis ball',
  35: 'Cloud filter: a puffy white cloud lit from above, blue-grey in its hollows, with warm light from nearby bleeding into it',
  37: 'Blend filter: a dark form dissolved in coloured spray, acid lime at the top shifting to magenta at the foot, with film grain',
  39: 'Chroma 2 filter: a dark glossy slab. Blue on the upper-left faces, orange and red on the lower-right, white edge light split by colour',
  40: 'Glass green filter: emerald green glass with high gloss specular highlights, deep refractive shadows, and a vivid lime rim light',
  44: 'Liquid chrome: the picture is redrawn as mirror metal, hard black and white reflection bands, bright horizon line',
  45: 'Holo foil: iridescent foil, a pastel rainbow that cycles along the form, with a diagonal light band',
  46: 'Neon tube: the picture redrawn as glowing tube lines on black, white-hot core and a coloured bloom',
  47: 'Stipple ink: the picture redrawn as evenly spaced dots, dense where it is bright',
  48: 'Refract glass: a clear glass body that bends a lit backdrop, bright rim and an inner bevel line',
  50: 'Cross halo: dark figure with horizontal laser trails to the right, rainbow and orange-red lines, cyan edges, strong bloom',
  51: 'Glass line: vertical refracted light streaks of varying width, wave-bent, icy blue, lavender, cyan and champagne, with grain and glow',
  49: 'Crystal: the picture rebuilt from flat ice-blue facets with bright bevelled edges',
  43: 'Facet filter: a faceted diamond grid, orange above and black below, on the picture',
  41: 'Candy filter: glossy translucent orange candy with slick specular crests, deep amber shadows, and warm internal glow',
  42: 'C-abr filter: dark obsidian glass with chromatic aberration caustics, prismatic spectral dispersion, and slick specular crests',
  31: 'Shake-mask filter: the photo smeared sideways like a shaken camera, with a word of letters made of dots showing through in patches, pale on dark and dark on light',
  30: 'Redmet filter: polished metal that mirrors a red sky, dark silhouettes with white rim highlights on their edges',
  32: 'Convulsions filter: the inside of a butterfly wing, irregular cells with dark veins and wavy striations in each membrane',
  33: 'Softword filter: ASCII characters on the dots, picked by brightness, in the picture colour with a soft warm glow',
  56: 'Bayer: one bit, white square pixels on black. An ordered pattern: a checkerboard in the mid tones, solid in the lights, empty in the shadows',
  55: 'Tile patterns: every cell is a square glazed tile in blue and white. The light of the picture picks the pattern, from solid blue through ten patterns of less and less blue (dots, diamonds, triangles, crosses, stripes) to blank white, like a wall of painted tiles',
  54: 'Bricks: the picture built from toy bricks. Single tiles and random bigger bricks joined from neighbouring cells of one colour, with studs, in a bright brick palette',
  53: 'Glow beads: glossy woven beads in the picture colours snapped to a rich palette of blues, pinks, oranges and yellows, with a soft glow around the light',
};

export type StyleSetting =
  | { kind: 'range'; key: string; label: string; styles: number[]; min: number; max: number; step: number; def: number; title: string }
  | { kind: 'seg'; key: string; label: string; styles: number[]; options: string[]; def: number; title: string };

/** Two to four controls per look. Each look's cell size, colour and tone are in LOOK_TONE_DEFAULTS. */
/** Fixed palettes for the BEAD TILES look (GLASS tiles). The picture's own palette and ALL colours come first in the choice. */
export const BEAD_PALETTES: { label: string; colours: string[] }[] = [
  { label: 'GLOW', colours: ['#060607', '#202021', '#2d2f5e', '#553450', '#713b56', '#404c8c', '#b3cbe7', '#3d5cb7', '#78638a', '#9f5c78', '#5779d1', '#cf4ebd', '#7d8ecf', '#c27e95', '#64a6e0', '#97ace1', '#dfa5ad', '#c7b4d4', '#68e5ea', '#e6e6e9', '#ee8c3c', '#f4e040', '#d03a40', '#8a5a40'] },
  { label: 'KOI', colours: ['#1274c5', '#15355d', '#131317', '#93c7d9', '#eaeaea', '#dc321a'] },
  { label: 'WARM', colours: ['#1a0f0c', '#5a1f14', '#b5391d', '#e8732a', '#f2b04a', '#f6e7c8'] },
  { label: 'FOREST', colours: ['#0e1a12', '#1f4d2e', '#3f7d3a', '#8fb04a', '#d6d98a', '#f1efd8'] },
  { label: 'MONO', colours: ['#0b0b0c', '#3a3b3d', '#6e6f72', '#a4a5a8', '#d3d4d6', '#f4f4f5'] },
];

/** Fixed palettes for the BRICKS look. The first colours are the field and its shadow, which EMPTY FIELD leaves blank. */
export const BRICK_PALETTES: { label: string; colours: string[] }[] = [
  { label: 'BRICK', colours: ['#f7ce03', '#b59a10', '#26231f', '#457d30', '#c8d43a', '#2f8fd0', '#9b2fbf', '#f2f2ef'] },
];

const PALETTE_SLOTS = 24; // the shader's palette array
const paletteCache = new Map<string, Float32Array>();
/** One palette as rgb floats, padded to the shader's 24 slots by repeating the last colour. */
function paletteFloats(cols: string[]): Float32Array {
  const key = cols.join(',');
  let d = paletteCache.get(key);
  if (!d) {
    d = new Float32Array(PALETTE_SLOTS * 3);
    for (let k = 0; k < PALETTE_SLOTS; k++) {
      const [r, g, b] = hexToRgb(cols[Math.min(k, cols.length - 1)]);
      d.set([r, g, b], k * 3);
    }
    paletteCache.set(key, d);
  }
  return d;
}
export function beadPaletteData(i: number): Float32Array {
  return paletteFloats(BEAD_PALETTES[i]?.colours ?? ['#000000']);
}
export function brickPaletteData(i: number): Float32Array {
  return paletteFloats(BRICK_PALETTES[i]?.colours ?? ['#000000']);
}

export const STYLE_SETTINGS: StyleSetting[] = [
  // HALFTONE
  { kind: 'seg', key: 'hShape', label: 'SHAPE', styles: [1], options: ['ROUND', 'SQUARE', 'DIAMOND', 'CROSS', 'LINE'], def: 0, title: 'Pattern of the screen: the dot, the square, the lines, the strokes, the net or the rings' },
  { kind: 'range', key: 'hAngle', label: 'GRID ANGLE', styles: [1], min: 0, max: 90, step: 1, def: 45, title: 'Turn of the dot grid, degrees' },
  { kind: 'range', key: 'hGain', label: 'DOT GROWTH', styles: [1], min: -0.5, max: 0.5, step: 0.01, def: 0.15, title: 'Bigger, brighter dots (positive) or smaller (negative)' },
  // TILES (look 2, formerly MOSAIC)
  { kind: 'range', key: 'mLevels', label: 'COLOUR LEVELS', styles: [2], min: 2, max: 32, step: 1, def: 32, title: 'Levels per colour channel. 32 keeps every colour.' },
  { kind: 'range', key: 'mGap', label: 'GAP', styles: [2], min: 0, max: 0.3, step: 0.01, def: 0.06, title: 'Space between tiles' },
  { kind: 'range', key: 'mCorner', label: 'ROUNDNESS', styles: [2], min: 0, max: 1, step: 0.01, def: 0, title: 'Rounded tile corners' },
  { kind: 'range', key: 'mOutline', label: 'OUTLINE', styles: [2], min: 0, max: 1, step: 0.01, def: 0, title: 'Dark edge where brightness changes' },
  // DITHER
  { kind: 'seg', key: 'dMethod', label: 'PATTERN', styles: [3], options: ['BAYER 4', 'BAYER 8', 'NOISE'], def: 1, title: 'Threshold pattern' },
  { kind: 'range', key: 'dLevels', label: 'LEVELS', styles: [3, 13], min: 2, max: 6, step: 1, def: 2, title: 'Steps per colour. 2 is pure ink and paper.' },
  { kind: 'range', key: 'dBias', label: 'BRIGHTNESS SHIFT', styles: [3, 13, 17], min: -0.25, max: 0.25, step: 0.01, def: 0, title: 'Shifts the threshold: brighter or darker' },
  // BAYER
  { kind: 'seg', key: 'bMethod', label: 'PATTERN', styles: [56], options: ['BAYER 4', 'BAYER 8'], def: 0, title: 'Size of the ordered threshold pattern' },
  { kind: 'range', key: 'bBright', label: 'BRIGHTNESS SHIFT', styles: [56], min: -0.25, max: 0.25, step: 0.01, def: 0.08, title: 'Shifts the threshold: brighter or darker' },
  // ASCII
  { kind: 'seg', key: 'aRamp', label: 'CHARACTERS', styles: [4], options: ['CLASSIC', 'DENSE', 'BINARY'], def: 0, title: 'Characters used, thin to dense' },
  { kind: 'range', key: 'aPaper', label: 'LETTER FILL', styles: [4], min: 0, max: 0.3, step: 0.01, def: 0.1, title: 'Dim fill behind each character' },
  // WIRE
  { kind: 'range', key: 'wWidth', label: 'LINE WIDTH', styles: [7], min: 0.02, max: 0.2, step: 0.005, def: 0.06, title: 'Width of the grid lines' },
  { kind: 'seg', key: 'wMode', label: 'GRID', styles: [7], options: ['SQUARE', 'DIAGONAL', 'CROSSED'], def: 0, title: 'Square grid, with a diagonal, or crossed diagonals' },
  { kind: 'range', key: 'wFill', label: 'FILL', styles: [7], min: 0, max: 0.6, step: 0.01, def: 0.2, title: 'Dim fill inside each cell' },
  { kind: 'range', key: 'yPop', label: 'COLOUR POP', styles: [8], min: 0, max: 1, step: 0.01, def: 0, title: 'Pushes the picture colours to punchy, saturated, contrasty bead colours. 0 leaves them as they are' },
  // TILE PATTERNS
  { kind: 'range', key: 'qCells', label: 'CELLS', styles: [55], min: 0, max: 120, step: 1, def: 48, title: 'How many tiles across the picture. More tiles is more detail' },
  { kind: 'seg', key: 'qPalette', label: 'COLOURS', styles: [55], options: ['BLUE & WHITE', 'BLUE & CREAM', 'NAVY & WHITE'], def: 0, title: 'The blue and the paper of the tiles' },
  { kind: 'seg', key: 'qMode', label: 'BLUE FOLLOWS', styles: [55], options: ['LIGHT PARTS', 'DARK PARTS'], def: 1, title: 'Which parts of the picture get the heavy, mostly blue tiles. Dark parts: dark is blue, light is white, like a printed tile wall' },
  { kind: 'range', key: 'qMerge', label: 'MERGE', styles: [55], min: 0, max: 1, step: 0.01, def: 0.6, title: 'Joins neighbouring tiles of nearly the same light into one bigger tile (4 x 4 or 2 x 2), so flat areas are a few large tiles. 0 keeps every tile' },
  { kind: 'range', key: 'qLight', label: 'BLUE AMOUNT', styles: [55], min: 0, max: 1, step: 0.01, def: 0.5, title: 'Shifts every tile toward more blue (high) or more white (low)' },
  { kind: 'range', key: 'qVar', label: 'VARIATION', styles: [55], min: 0, max: 1, step: 0.01, def: 0.5, title: 'How often a tile takes a neighbouring pattern, and turns, so tiles of the same light differ' },
  { kind: 'range', key: 'qGrout', label: 'GROUT', styles: [55], min: 0, max: 0.08, step: 0.005, def: 0.03, title: 'The thin line between tiles' },
  { kind: 'range', key: 'qGloss', label: 'GLAZE', styles: [55], min: 0, max: 1, step: 0.01, def: 0.4, title: 'The uneven shine of the glaze on the blue' },
  // BRICKS
  { kind: 'range', key: 'kCells', label: 'CELLS', styles: [54], min: 0, max: 160, step: 1, def: 36, title: 'How many cells across the picture, so how many bricks fit. More cells is more detail. 0 uses the CELL size instead' },
  { kind: 'range', key: 'kBrick', label: 'BRICKS', styles: [54], min: 0, max: 1, step: 0.01, def: 0.6, title: 'How much of the grid joins into bigger bricks (2 x 1, 1 x 2, 2 x 2, 4 x 2) where neighbouring cells share a colour. 0 is single tiles' },
  { kind: 'range', key: 'kStud', label: 'STUD', styles: [54], min: 0, max: 1, step: 0.01, def: 0.35, title: 'Size of the round stud on every cell. 0 is flat tiles' },
  { kind: 'range', key: 'kShuffle', label: 'SHUFFLE', styles: [54], min: 0, max: 32, step: 1, def: 3, title: 'Throws the bricks again: each number is another random layout' },
  { kind: 'range', key: 'kGap', label: 'GAP', styles: [54], min: 0, max: 0.2, step: 0.01, def: 0.07, title: 'Space between bricks' },
  { kind: 'range', key: 'kGloss', label: 'GLOSS', styles: [54], min: 0, max: 1, step: 0.01, def: 0.35, title: 'How bright and dark the bevelled edge of a brick is' },
  { kind: 'range', key: 'kEmpty', label: 'EMPTY FIELD', styles: [54], min: 0, max: 2, step: 1, def: 2, title: 'Leaves the first colour (1) or the first two (2) of the palette blank, so only the subject is built (needs a palette)' },
  { kind: 'seg', key: 'kPalette', label: 'PALETTE', styles: [54], options: ['ALL', 'PICTURE', ...BRICK_PALETTES.map((b) => b.label)], def: 2, title: 'ALL keeps every colour of the picture. PICTURE snaps to its 24 main colours. BRICK snaps to a fixed set of brick colours' },
  // GLASS
  { kind: 'range', key: 'yCells', label: 'CELLS', styles: [8], min: 0, max: 160, step: 1, def: 0, title: 'How many cells across the picture. More cells is more detail. 0 uses the CELL size instead' },
  { kind: 'range', key: 'yBevel', label: 'BEVEL', styles: [8], min: 0.05, max: 0.4, step: 0.01, def: 0.18, title: 'Width of the bevelled edge' },
  { kind: 'range', key: 'yGloss', label: 'GLOSS', styles: [8], min: 0, max: 1, step: 0.01, def: 0.6, title: 'How bright and dark the bevel is' },
  { kind: 'range', key: 'yShine', label: 'SHINE', styles: [8], min: 0, max: 1, step: 0.01, def: 0.5, title: 'Highlight spot on each tile' },
  { kind: 'range', key: 'yGap', label: 'GAP', styles: [8], min: 0, max: 0.2, step: 0.01, def: 0.05, title: 'Space between tiles' },
  { kind: 'seg', key: 'yPalette', label: 'PALETTE', styles: [8], options: ['ALL', 'PICTURE', ...BEAD_PALETTES.map((b) => b.label)], def: 0, title: 'ALL keeps every colour (COLOURS limits the levels). PICTURE snaps to the 24 main colours of the picture. The others snap to a fixed palette' },
  // GLOW BEADS
  { kind: 'range', key: 'gWeave', label: 'WEAVE', styles: [53], min: 0, max: 1, step: 0.01, def: 1, title: 'Woven thread texture inside each bead: small bright dots with faint dashes between them, grey on dark beads' },
  { kind: 'range', key: 'gSat', label: 'COLOUR', styles: [53], min: 0.6, max: 2, step: 0.01, def: 1.3, title: 'Colour strength of the beads. Higher makes the oranges, pinks, blues and yellows richer' },
  { kind: 'range', key: 'gGloss', label: 'GLOSS', styles: [53], min: 0, max: 1, step: 0.01, def: 0.4, title: 'How bright and dark the bead bevel is' },
  { kind: 'range', key: 'gShine', label: 'SHINE', styles: [53], min: 0, max: 1, step: 0.01, def: 0.3, title: 'Highlight spot on each bead' },
  { kind: 'range', key: 'gGap', label: 'GAP', styles: [53], min: 0, max: 0.2, step: 0.01, def: 0.05, title: 'Space between beads' },
  // STITCH
  { kind: 'range', key: 'tWidth', label: 'THREAD', styles: [52], min: 0, max: 1, step: 0.01, def: 0.5, title: 'How thick each thread of the X is' },
  { kind: 'range', key: 'tVariety', label: 'VARIETY', styles: [52], min: 0, max: 1, step: 0.01, def: 1, title: 'Which stitches: 0 is a plain X everywhere; 1 uses a thicker star stitch in the shadows and a French knot in the highlights' },
  { kind: 'range', key: 'tBg', label: 'BACKGROUND', styles: [52], min: 0, max: 0.3, step: 0.005, def: 0.06, title: 'Cells darker than this are left empty, so a picture with no background gets no stitches or cloth there. 0 stitches everything' },
  { kind: 'range', key: 'tLevels', label: 'COLOURS', styles: [52], min: 2, max: 32, step: 1, def: 8, title: 'Palette limit: how many levels each colour channel can take. Low gives a few flat thread colours' },
  // CRT
  { kind: 'range', key: 'cWidth', label: 'BAR WIDTH', styles: [9], min: 0.5, max: 1, step: 0.01, def: 0.8, title: 'Width of the red, green and blue bars' },
  { kind: 'range', key: 'cScan', label: 'SCAN LINES', styles: [9], min: 0, max: 1, step: 0.01, def: 0.5, title: 'Dark line between rows' },
  { kind: 'range', key: 'cGain', label: 'BRIGHTNESS', styles: [9], min: 0.8, max: 2, step: 0.01, def: 1.7, title: 'Brightness of the bars' },
  // BARS
  { kind: 'range', key: 'rHeight', label: 'HEIGHT', styles: [10], min: 0.3, max: 1.2, step: 0.01, def: 1, title: 'How tall the brightest blocks stand' },
  { kind: 'range', key: 'rLean', label: 'TILT', styles: [10], min: 0.04, max: 0.3, step: 0.01, def: 0.16, title: 'How far the top and side show' },
  { kind: 'range', key: 'rGap', label: 'GAP', styles: [10], min: 0, max: 0.3, step: 0.01, def: 0.08, title: 'Space between blocks' },
  // STICKER
  { kind: 'range', key: 'sBorder', label: 'BORDER', styles: [11], min: 0.03, max: 0.2, step: 0.01, def: 0.08, title: 'Width of the white sticker border' },
  { kind: 'range', key: 'sRound', label: 'ROUNDNESS', styles: [11], min: 0.05, max: 0.3, step: 0.01, def: 0.16, title: 'Rounded corners' },
  // DISSOLVE
  { kind: 'range', key: 'dsNoise', label: 'NOISE', styles: [19], min: 0, max: 0.4, step: 0.01, def: 0.12, title: 'Dither noise at each step of the ramp. 0 is a hard band' },
  { kind: 'range', key: 'dsContrast', label: 'CONTRAST', styles: [19], min: 0.5, max: 2, step: 0.01, def: 1, title: 'Pushes light and dark apart before the ramp' },
  // X-RAY
  { kind: 'range', key: 'xScan', label: 'SCAN WIDTH', styles: [27], min: 0.2, max: 0.6, step: 0.01, def: 0.5, title: 'Width of the blue scan in the middle' },
  { kind: 'range', key: 'xHue', label: 'COLOUR', styles: [27], min: 0, max: 360, step: 1, def: 0, title: 'Turns the scan colour round the colour wheel. 0 is the blue scan' },
  { kind: 'range', key: 'xBloom', label: 'BLOOM', styles: [27], min: 0, max: 1, step: 0.01, def: 0.4, title: 'Glow off the bright bone parts' },
  // PIXEL ART
  { kind: 'range', key: 'pShade', label: 'EDGE SHADE', styles: [22], min: 0.1, max: 1, step: 0.01, def: 0.4, title: 'How dark the outline cells are, 1 is no outline' },
  // INK 1-BIT
  { kind: 'range', key: 'iLevel', label: 'THRESHOLD', styles: [18], min: 0, max: 1, step: 0.01, def: 0.5, title: 'Brightness where ink starts. Low is darker, high is lighter' },
  { kind: 'range', key: 'iSpread', label: 'NOISE', styles: [18], min: 0, max: 1, step: 0.01, def: 0.5, title: 'Width of the noise dither. 0 is a hard cut' },
  // CGA
  { kind: 'range', key: 'cDither', label: 'DITHER', styles: [20], min: 0, max: 1, step: 0.01, def: 0.7, title: 'Mix between the two nearest CGA colours. 0 is nearest only' },
  // STIPPLE
  { kind: 'range', key: 'pDensity', label: 'DENSITY', styles: [21], min: 0, max: 1, step: 0.01, def: 0.75, title: 'Share of cells that get a dot' },
  { kind: 'range', key: 'pDetail', label: 'DETAIL', styles: [21], min: 0, max: 1, step: 0.01, def: 1, title: 'How much of the picture each quarter of a cell reads on its own. 0 is one grey per cell, 1 is four' },
  { kind: 'range', key: 'pSize', label: 'DOT SIZE', styles: [21], min: 0.3, max: 1, step: 0.01, def: 0.9, title: 'Largest dot, as a share of the cell' },
];

export type StyleValues = Record<string, number>;

export function defaultStyleValues(): StyleValues {
  const v: StyleValues = {};
  for (const s of STYLE_SETTINGS) v[s.key] = s.def;
  return v;
}

/** One look's own cell size, colour and tone. colour: 0 SOURCE, 1 MONO ink, 2 DUO ink on paper. */
export interface LookTone {
  cell: number;      // css px
  gap: number;       // cell looks: 0 touching, up to 0.6 leaves a gap between the particles, as a share of the cell
  colour: number;
  ink: string;       // hex
  paper: string;     // hex
  invert: boolean;   // swap light and dark
  autoLevels: boolean; // stretch the picture's brightness to fill the look
}

/** Quality defaults for each look, tuned by look: a fine look starts fine, a bold one starts bold. */
export const LOOK_TONE_DEFAULTS: Record<number, LookTone> = {
  0: { cell: 2, colour: 0, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: true, gap: 0 },
  1: { cell: 2, colour: 0, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // HALFTONE: source colour dots
  2: { cell: 2, colour: 0, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // TILES (formerly MOSAIC): source colour tiles
  3: { cell: 2, colour: 1, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // DITHER: fine mono pattern
  4: { cell: 3, colour: 1, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // ASCII: mono characters
  7: { cell: 3, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // WIRE: source colour grid
  8: { cell: 3, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // GLASS: source colour tiles
  52: { cell: 12, colour: 0, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: false, gap: 0 }, // STITCH: one cross-stitch per cell, in the cell's thread colour
  56: { cell: 4, colour: 1, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // BAYER: 1-bit ordered pixels, white on black
  55: { cell: 16, colour: 0, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // TILE PATTERNS: blue and white tiles, the cell count comes from CELLS
  54: { cell: 16, colour: 0, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // BRICKS: bricks in the picture colours, snapped to the brick palette
  53: { cell: 7, colour: 0, ink: '#ffffff', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // GLOW BEADS: glossy beads in the picture colours, snapped to the reference palette
  9: { cell: 3, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // CRT: source colour bars
  10: { cell: 4, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // BARS: source colour blocks
  11: { cell: 4, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // STICKER
  13: { cell: 2, colour: 2, ink: '#b6f23a', paper: '#050805', invert: false, autoLevels: true, gap: 0 },  // SCAN: green phosphor
  17: { cell: 2, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // PALETTE: its own four colours
  18: { cell: 2, colour: 1, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // INK: one ink on black
  19: { cell: 3, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // DISSOLVE: the ramp replaces the colour
  20: { cell: 2, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // CGA: source colour, snapped to CGA
  21: { cell: 6, colour: 1, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 },  // STIPPLE: mono dots
  27: { cell: 6, colour: 0, ink: '#8fe4ff', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // X-RAY: blue scan ramp on black
  22: { cell: 8, colour: 0, ink: '#e9ecee', paper: '#000000', invert: false, autoLevels: true, gap: 0 }, // PIXEL ART: the 8 px grid, palette from the picture
};

/** The cell size (css px) at which each HALFTONE pattern reads well, in the order of its SHAPE choices. */
export const HALFTONE_CELL = [2, 3, 3, 4, 2, 6, 8, 2]; // round, square, diamond, cross, line, dash, star, rings

/** How small a cell each look can go (css px). DITHER goes to 2 px so its pattern keeps detail. */
export const CELL_RANGE: Record<number, [number, number]> = {
  0: [2, 24],
  1: [2, 24],
  2: [2, 24],
  3: [2, 16],
  56: [2, 16],
  4: [3, 24],
  5: [2, 24],
  7: [3, 32],
  8: [3, 32],
  9: [3, 24],
  10: [4, 40],
  11: [4, 40],
  13: [2, 16],
  17: [2, 16],
  18: [2, 16],
  19: [2, 24],
  20: [2, 16],
  21: [3, 24],
  22: [4, 24],
};

/**
 * The two-level layout of each look. Essentials sit under the picture: one choice (seg) and up to two values
 * (a pad, or a single slider). Everything else is in MORE FOR THIS LOOK.
 */
export const LOOK_ESSENTIALS: Record<number, { seg?: string; pad?: [string, string]; range?: string[] }> = {
  1: { seg: 'hShape', pad: ['hAngle', 'hGain'] },
  2: { pad: ['mGap', 'mCorner'] },
  3: { seg: 'dMethod', pad: ['dLevels', 'dBias'] },
  4: { seg: 'aRamp', range: ['aPaper'] },
  7: { seg: 'wMode', pad: ['wWidth', 'wFill'] },
  8: { seg: 'yPalette', pad: ['yBevel', 'yGloss'], range: ['yCells', 'yPop'] },
  9: { pad: ['cWidth', 'cScan'] },
  52: { pad: ['tWidth', 'tVariety'] },
  54: { seg: 'kPalette', pad: ['kBrick', 'kStud'], range: ['kCells'] },
  56: { seg: 'bMethod', range: ['bBright'] },
  55: { seg: 'qPalette', pad: ['qMerge', 'qVar'], range: ['qCells'] },
  53: { pad: ['gWeave', 'gSat'], range: ['gGloss'] },
  10: { pad: ['rHeight', 'rLean'] },
  11: { pad: ['sBorder', 'sRound'] },
  13: { pad: ['dLevels', 'dBias'] },
  17: { range: ['dBias'] },
  18: { pad: ['iLevel', 'iSpread'] },
  20: { range: ['cDither'] },
  21: { pad: ['pDensity', 'pSize'], range: ['pDetail'] },
};

/** Whole-look presets: each sets the cell size and a few values of its look, and keeps its colour. */
export interface LookPreset {
  label: string;
  cell: number;
  values: Record<string, number>;
}
export const LOOK_PRESETS: Record<number, LookPreset[]> = {
  1: [
    { label: 'FINE', cell: 5, values: { hGain: 0.05 } },
    { label: 'STANDARD', cell: 7, values: { hGain: 0.15 } },
    { label: 'BOLD', cell: 12, values: { hGain: 0.35 } },
  ],
  2: [
    { label: 'FINE', cell: 5, values: { mGap: 0.02, mCorner: 0 } },
    { label: 'STANDARD', cell: 10, values: { mGap: 0.06, mCorner: 0 } },
    { label: 'SOFT', cell: 16, values: { mGap: 0.14, mCorner: 0.3 } },
  ],
  3: [
    { label: 'FINE', cell: 2, values: { dMethod: 1, dLevels: 2 } },
    { label: 'STANDARD', cell: 3, values: { dMethod: 1, dLevels: 2 } },
    { label: 'GREY', cell: 4, values: { dMethod: 2, dLevels: 4 } },
  ],
  4: [
    { label: 'CLASSIC', cell: 10, values: { aRamp: 0 } },
    { label: 'DENSE', cell: 8, values: { aRamp: 1 } },
    { label: 'BINARY', cell: 12, values: { aRamp: 2 } },
  ],
  7: [
    { label: 'GRID', cell: 10, values: { wMode: 0, wWidth: 0.05, wFill: 0.15 } },
    { label: 'DIAGONAL', cell: 12, values: { wMode: 1, wWidth: 0.05, wFill: 0.2 } },
    { label: 'CROSSED', cell: 16, values: { wMode: 2, wWidth: 0.04, wFill: 0.3 } },
  ],
  8: [
    { label: 'FLAT', cell: 12, values: { yBevel: 0.08, yGloss: 0.3, yShine: 0.1, yGap: 0.04 } },
    { label: 'GLASS', cell: 12, values: { yBevel: 0.18, yGloss: 0.6, yShine: 0.5, yGap: 0.05 } },
    { label: 'GEM', cell: 18, values: { yBevel: 0.32, yGloss: 0.9, yShine: 0.8, yGap: 0.08 } },
  ],
  9: [
    { label: 'LCD', cell: 8, values: { cWidth: 0.9, cScan: 0.1, cGain: 1.5 } },
    { label: 'CRT', cell: 9, values: { cWidth: 0.8, cScan: 0.5, cGain: 1.7 } },
    { label: 'ARCADE', cell: 12, values: { cWidth: 0.65, cScan: 0.85, cGain: 2 } },
  ],
  10: [
    { label: 'LOW', cell: 12, values: { rHeight: 0.45, rLean: 0.1, rGap: 0.06 } },
    { label: 'CITY', cell: 14, values: { rHeight: 1, rLean: 0.16, rGap: 0.08 } },
    { label: 'TOWERS', cell: 20, values: { rHeight: 1.2, rLean: 0.24, rGap: 0.12 } },
  ],
  11: [
    { label: 'THIN', cell: 12, values: { sBorder: 0.04, sShadow: 0.3, sRound: 0.1 } },
    { label: 'GLOSSY', cell: 14, values: { sBorder: 0.08, sShadow: 0.5, sRound: 0.16 } },
    { label: 'CHUNKY', cell: 20, values: { sBorder: 0.15, sShadow: 0.8, sRound: 0.26 } },
  ],
};

export const GLASS_GREEN_PRESETS = {
  faithful: { gloss: 0.85, rim: 0.90, depth: 0.70, bevel: 0.65 },
  subtle: { gloss: 0.40, rim: 0.50, depth: 0.45, bevel: 0.45 },
  expressive: { gloss: 1.00, rim: 1.00, depth: 0.85, bevel: 0.85 },
} as const;

export const CANDY_PRESETS = {
  faithful: { gloss: 0.85, glow: 0.70, tone: 0.50 },
  subtle: { gloss: 0.50, glow: 0.45, tone: 0.40 },
  expressive: { gloss: 1.00, glow: 0.90, tone: 0.65 },
} as const;

export const CABR_PRESETS = {
  faithful: { disp: 0.85, gloss: 0.90, rim: 0.85 },
  subtle: { disp: 0.45, gloss: 0.55, rim: 0.50 },
  expressive: { disp: 1.00, gloss: 1.00, rim: 1.00 },
} as const;

/** Characters in each ASCII ramp: CLASSIC, DENSE, BINARY. */
export const RAMP_SIZES = [10, 16, 3];

export interface PackedStyle {
  /** uSP: the four numbers the shader reads for this look */
  sp: [number, number, number, number];
  /** Number of glyphs in the chosen ASCII ramp */
  ramp: number;
  /** HALFTONE RING: share of the orange tint on cells at the subject's rim, 0 off */
  edge: number;
  /** Block looks: how many cells across the picture. 0 uses the CELL size instead */
  cells: number;
  /** GLASS tiles: levels per colour channel, 32 keeps every colour */
  levels: number;
  /** GLASS tiles: 0 all colours, 1 the picture's palette, 2 and up the fixed palettes */
  pal: number;
  /** HALFTONE RING: weights of green, yellow, white and grey */
  mix: [number, number, number, number];
  /** Grid turn in radians */
  angle: number;
  /** Cell height over cell width (ASCII cells are twice as tall as wide) */
  cellAspect: number;
}

export function packStyle(style: number, v: StyleValues): PackedStyle {
  const rad = (d: number) => (d * Math.PI) / 180;
  const base: PackedStyle = { sp: [0, 0, 0, 0], ramp: 10, edge: 0, cells: 0, levels: 32, pal: 0, mix: [0.5, 0.25, 0.25, 0], angle: 0, cellAspect: 1 };
  switch (style) {
    case 1:
      return { ...base, ramp: v.hSource ?? 0, sp: [v.hShape, v.hGain, v.hSoft ?? 0, v.hContrast ?? 0], edge: v.hEdge ?? 0, mix: [v.hGreen ?? 0.5, v.hYellow ?? 0.25, v.hWhite ?? 0.25, v.hGrey ?? 0], angle: rad(v.hAngle) };
    case 2:
      return { ...base, sp: [v.mLevels, v.mGap, v.mCorner, v.mOutline] };
    case 3:
      return { ...base, sp: [v.dMethod, v.dLevels, v.dBias, 0] };
    case 13:
      return { ...base, sp: [0, v.dLevels, v.dBias, 0] };
    case 17:
      return { ...base, sp: [0, 4, v.dBias, 0] };
    case 18:
      return { ...base, sp: [v.iSpread, v.iLevel, 0, 0] };
    case 20:
      return { ...base, sp: [v.cDither, 0, 0, 0] };
    case 21:
      return { ...base, sp: [v.pDensity, v.pSize, v.pDetail ?? 1, 0] };
    case 4:
      return { ...base, sp: [v.aRamp, v.aPaper, 0, 0], ramp: RAMP_SIZES[Math.round(v.aRamp)] ?? 10, cellAspect: 2 };
    case 7:
      return { ...base, sp: [v.wWidth, v.wMode, v.wFill, 0] };
    case 8:
      return { ...base, sp: [v.yBevel, v.yGloss, v.yShine, v.yGap], levels: v.yLevels ?? 32, pal: v.yPalette ?? 0, cells: v.yCells ?? 0, mix: [v.yPop ?? 0, 0, 0, 0] };
    case 56:
      return { ...base, sp: [v.bMethod, 2, v.bBright, 0] };
    case 55:
      return { ...base, sp: [v.qGrout ?? 0.03, v.qVar ?? 0.5, v.qLight ?? 0.5, v.qGloss ?? 0.4], ramp: v.qPalette ?? 0, cells: v.qCells ?? 48, mix: [v.qMerge ?? 0.6, 0, 0, v.qMode ?? 1] };
    case 54:
      return { ...base, sp: [0.18, v.kGloss, 0.3, v.kGap], levels: 32, pal: v.kPalette ?? 2, cells: v.kCells ?? 36, mix: [v.kBrick ?? 0.6, v.kStud ?? 0.35, v.kShuffle ?? 3, v.kEmpty ?? 2] };
    case 53:
      return { ...base, sp: [0.16, v.gGloss, v.gShine, v.gGap], levels: 32, pal: 2, mix: [1, v.gSat, 0, 0], edge: v.gWeave };
    case 52:
      return { ...base, sp: [v.tWidth, 0.7, 1, 1], ramp: v.tVariety ?? 1, edge: v.tBg ?? 0.06, levels: v.tLevels ?? 8 };
    case 9:
      return { ...base, sp: [v.cWidth, v.cScan, v.cGain, 0] };
    case 10:
      return { ...base, sp: [v.rHeight, v.rLean, v.rGap, 0] };
    case 19:
      return { ...base, sp: [v.dsNoise, v.dsContrast, 0, 0] };
    case 27:
      return { ...base, sp: [v.xScan, v.xBloom, (v.xHue ?? 0) / 360, 0] };
    case 22:
      return { ...base, sp: [v.pShade, 0, 0, 0] };
    case 11:
      return { ...base, sp: [v.sBorder, 0, v.sRound, 0] };
    default:
      return base;
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [1, 1, 1];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
