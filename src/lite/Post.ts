// src/lite/Post.ts
import { meltFrontAt, meltTonesFor } from '../core/melt';
import { BITMAP_GLSL } from './bitmapGlsl';
// LIGHT: bloom and halo. The scene is drawn into a texture; its bright parts are copied to a half-size
// texture, shrunk step by step (each step blurs, the last ones are very wide), and the soft copies are added
// back over the scene with a screen blend. Bloom is the tight glow (the two largest copies, set by RADIUS);
// halo is the wide, tinted glow (the two smallest copies, set by SIZE). Both read the same bright copy, cut at THRESHOLD.

export interface PostParams {
  bloomOn: boolean;
  haloOn: boolean;
  threshold: number;   // 0..1 brightness above which a pixel glows
  bloomAmount: number; // 0..1.5
  bloomRadius: number; // 0..1 tight (0) to wide (1)
  haloAmount: number;  // 0..1.5
  haloSize: number;    // 0..1 wide (0) to very wide (1)
  haloTint: [number, number, number];
  vhsOn: boolean;
  vhsAmount: number;   // 0..1 line wobble, tracking band and colour bleed
  vhsNoise: number;    // 0..1 tape noise and scan lines
  glitchOn: boolean;
  glitchAmount: number; // 0..1 how far the slices jump and how much the colours split
  glitchRate: number;   // 0..1 how often a burst happens
  glitchBeat: boolean;  // bursts on the beat of the music instead of on time
  grainOn: boolean;
  grainAmount: number;  // 0..1
  grainSize: number;    // 0..1 fine to coarse
  holoOn: boolean;
  holoAmount: number;   // 0..1 how much of the picture turns iridescent
  holoSpeed: number;    // 0..1 how fast the colours travel
  duoOn: boolean;
  duoAmount: number;    // 0..1
  duoShadow: [number, number, number];
  duoLight: [number, number, number];
  cloudOn: boolean;
  cloudAmount: number;  // 0..1
  cloudScale: number;   // 0..1 large to small clouds
  cloudTint: [number, number, number];
  meshOn: boolean;
  meshAmount: number;   // 0..1
  meshPalette: number;  // 0 AURORA, 1 SUNSET, 2 ICE
  stackOn: boolean;     // GRAPHIC: moving points joined by lines
  stackWords: boolean;  // a word tag at each point
  stackCount: number;   // 4..16 points
  stackWidth: number;   // line width, px
  stackColour: [number, number, number];
  glowPat: number;      // STACK glow: 0 off, 1 GLOW, 2 DOTS, 3 GRID, 4 SCAN, 5 HAZE, 6 SPILL
  glowPatAmt: number;   // 0..1.5 strength
  bitMode: number;      // BITMAP overlay: 0 OFF, 1 INK, 2 GRADE, 3 CGA, 4 STIPPLE
  bitAmount: number;    // 0..1 how much of the overlay replaces the picture
  bitCell: number;      // 1..12 px: the STIPPLE cell
  bitLevel: number;     // 0..1: INK threshold, STIPPLE density
  bitRamp: number;      // GRADE ramp: 0 DUSK, 1 ICE, 2 EMBER
  bitMid: number;       // 0.15..0.85 GRADE midpoint
  bitDither: number;    // 0..1 CGA dither
  bitSize: number;      // 0.3..1 INK noise width, STIPPLE dot size
  caOn: boolean;        // FINISH: colour fringes that grow toward the corners
  caAmount: number;     // 0..1
  vignetteOn: boolean;
  vignetteAmount: number; // 0..1
  vignetteSize: number;   // 0.2..0.9 how far the clear middle reaches
  mixMode: number;      // how the glow joins the picture: 0 SCREEN, 1 ADD, 2 SOFT LIGHT
  paperOn: boolean;     // ink on a paper field
  paperAmount: number;  // 0..1
  paperTint: [number, number, number];
  duoSubject: number;    // 0 = the two colours map the whole frame; 1 = only the subject, the empty canvas around it stays as it is
  softOn: boolean;      // soft fill between the dots
  softAmount: number;   // 0..1
  tentOn: boolean;      // smoother bloom (needs bloom on)
  streakOn: boolean;    // horizontal light streaks
  streakAmount: number; // 0..1.5
  streakLength: number; // 0..1 short to long
  streakAngle: number;  // degrees, 0 is sideways
  streakRandom: number; // 0..1 how uneven the streaks are
  redColour: [number, number, number]; // the LIGHT effect's colour
  hdrOn: boolean;       // 16-bit scene and glow chain
  lutOn: boolean;       // colour grade from the grades atlas
  lutId: number;        // row of the atlas: 0 NEUTRAL .. 8 RED SHADOW
  lutAmount: number;    // 0..1
  blueGrain: boolean;   // film grain from the blue-noise texture
  blurMode: number;     // 0 OFF, 1 DIRECTIONAL, 2 ZOOM, 3 TILT-SHIFT
  blurAmount: number;   // 0..1
  blurAngle: number;    // degrees, DIRECTIONAL
  tiltY: number;        // 0..1 height of the sharp band, TILT-SHIFT
  tiltBand: number;     // 0.05..0.5 half height of the sharp band
  dofOn: boolean;       // depth of field
  dofFocus: number;     // 0..1 depth that stays sharp
  dofAmount: number;    // 0..1 how far the blur reaches
  glitterOn: boolean;   // fine glitter specks on the lit parts
  glitterAmount: number; // 0..1
  glitterDensity: number; // 0..1 how many specks
  redLightOn: boolean;  // red light from one side
  redAngle: number;     // degrees the light comes from: 0 right, 90 top
  redAmount: number;    // 0..1
  redSize: number;      // 0..1 how far the red reaches across the picture
  redShadow: number;    // 0..1 how far into the mid tones the red goes (0 only the deepest shadows)
  redGrey: number;      // 0..1 turns the picture into smooth grey stone first (the red goes on top)
  contourAmount: number; // 0..1 wavy contour lines that follow the picture's light, in the picture's colours; 0 is off
  contourScale: number;  // 0..1 few wide lines to many fine ones
  contourWarp: number;   // 0..1 how strongly the picture's light bends the lines
  contourThick: number;  // 0..1 thin to thick lines
  contourLevels: number; // 2..16 colour steps along the lines
  lhAmount: number;      // 0..1 line halftone: ruled lines whose width follows the picture; 0 is off
  lhPitch: number;       // 0..1 few thick lines to many fine ones
  lhHair: number;        // 0..0.3 the thinnest line, as a share of the line spacing
  lhGrain: number;       // 0..1 grain on the paper and the ink
  lhTone: number;        // 0 the ink follows the dark parts, 1 the light parts, 2 auto: the subject is the ink
  lhPaper: [number, number, number]; // the background colour of the picture area
  lhInk: [number, number, number];
  cbAmount: number;      // 0..1 block mosaic: round black body, colour blocks and ticks on paper; 0 is off
  cbCells: number;       // 0..1 few big cells to many small ones
  cbBlocks: number;      // 0..1 how many colour blocks and ticks
  cbGrain: number;       // 0..1 paper texture and ink grain
  cbPaper: [number, number, number]; // the paper colour of the picture area
  vnAmount: number;      // 0..1 capillary: red veins and pale bodies on a field colour; 0 is off
  vnScale: number;       // 0..1 few big vein cells to many small ones
  vnReach: number;       // 0..1 how far the red spreads: low leaves most of the body pale, high fills it with veins and solid red
  vnTone: number;        // 0 the dark parts are red, 1 the light parts, 2 auto
  vnField: [number, number, number];
  vnVein: [number, number, number];
  gsAmount: number;      // 0..1 glyph stack: white marks along the subject's edges and highlights, over the look; 0 is off
  gsCells: number;       // 0..1 few big marks to many small ones
  gsDensity: number;     // 0..1 how many of the possible marks are drawn
  gsDetail: number;      // 0..1 how readily weak edges get a mark
  gsGlow: number;        // 0..1 the soft white glow round the marks
  gsSpread: number;      // 0..1 how far outside the subject the marks may reach
  gsColour: [number, number, number];
  meltAmount: number;    // 0..1 POINT MELT: right of the front the picture smears like liquid; 0 is off
  meltFront: number;     // 0..1 where the front sits across the picture
  meltSoft: number;      // 0..1 how soft the front is
  meltSize: number;      // 0..1 how far the smear reaches
  meltSweep: number;     // 0 still, up to 1 the front sweeps to and fro
  limeAmount: number;    // 0..1 ink on paper takes the lime ramp: black, olive, lime, pale green (needs the paper pass)
  meltTones: number;     // 0..1 TONES: 0 black shapes on paper, 1 whites stay white, the middle follows the picture
  meltDetail: number;    // 0..1 DETAIL: 0 solid soft fill, 1 the picture's fine detail shows through
  meltField: number;     // 0..1 BACKGROUND: 0 the paper only behind the shapes, 1 the paper over the whole picture
  cbDetail: number;      // 0..1 how much local detail is pulled out of the picture before it is read as tone
  cbLight: number;       // 0..1 shifts the picture's tones: low reads it darker (more black), high lighter
  cbEdge: number;        // 0..1 how readily the edge ticks appear; 0 none
  cbHue: number;         // 0..1 how far the picture's own hue decides the block colour instead of its tone
  cbRound: number;       // 0..1 square blocks to round ones
}

const VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG_PREFILTER = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThr;
out vec4 o;
void main() {
  vec3 c = 0.25 * (texture(uTex, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture(uTex, vUv + uTexel * vec2(0.5, -0.5)).rgb
                 + texture(uTex, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture(uTex, vUv + uTexel * vec2(0.5, 0.5)).rgb);
  float l = max(max(c.r, c.g), c.b);
  float k = clamp((l - uThr) / max(1.0 - uThr, 0.001), 0.0, 1.0);
  o = vec4(c * k, 1.0);
}`;

// A 13-tap downsample: the centre, the four near corners and the four far corners, weighted. Soft, no shimmer.
const FRAG_DOWN = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec2 t = uTexel;
  vec3 a = texture(uTex, vUv + t * vec2(-2.0, -2.0)).rgb, b = texture(uTex, vUv + t * vec2(0.0, -2.0)).rgb, c = texture(uTex, vUv + t * vec2(2.0, -2.0)).rgb;
  vec3 d = texture(uTex, vUv + t * vec2(-2.0, 0.0)).rgb, e = texture(uTex, vUv).rgb, f = texture(uTex, vUv + t * vec2(2.0, 0.0)).rgb;
  vec3 g = texture(uTex, vUv + t * vec2(-2.0, 2.0)).rgb, h = texture(uTex, vUv + t * vec2(0.0, 2.0)).rgb, i = texture(uTex, vUv + t * vec2(2.0, 2.0)).rgb;
  vec3 j = texture(uTex, vUv + t * vec2(-1.0, -1.0)).rgb, k = texture(uTex, vUv + t * vec2(1.0, -1.0)).rgb;
  vec3 l = texture(uTex, vUv + t * vec2(-1.0, 1.0)).rgb, m = texture(uTex, vUv + t * vec2(1.0, 1.0)).rgb;
  vec3 r = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  o = vec4(r, 1.0);
}`;

// Tent upsample: a 3 x 3 weighted blur of the smaller level, added to the level above it. Smoother than a plain stretch.
const FRAG_UP = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uBase;
uniform vec2 uTexel;
uniform vec2 uW;       // weight of the upsampled level, weight of the base level
out vec4 o;
void main() {
  vec2 t = uTexel;
  vec3 s = texture(uTex, vUv + t * vec2(-1.0, -1.0)).rgb + 2.0 * texture(uTex, vUv + t * vec2(0.0, -1.0)).rgb + texture(uTex, vUv + t * vec2(1.0, -1.0)).rgb
         + 2.0 * texture(uTex, vUv + t * vec2(-1.0, 0.0)).rgb + 4.0 * texture(uTex, vUv).rgb + 2.0 * texture(uTex, vUv + t * vec2(1.0, 0.0)).rgb
         + texture(uTex, vUv + t * vec2(-1.0, 1.0)).rgb + 2.0 * texture(uTex, vUv + t * vec2(0.0, 1.0)).rgb + texture(uTex, vUv + t * vec2(1.0, 1.0)).rgb;
  o = vec4(s / 16.0 * uW.x + texture(uBase, vUv).rgb * uW.y, 1.0);
}`;

// One-direction blur along x: the horizontal light streak.
const FRAG_STREAK = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uLen;    // 0..1
uniform float uAng;    // radians
uniform float uRand;   // 0..1
out vec4 o;
void main() {
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  vec2 dir = vec2(cos(uAng), sin(uAng));
  // one random number for each thin line that runs along the direction
  float line = dot(vUv / uTexel, vec2(-dir.y, dir.x));
  float h = fract(sin(floor(line / 2.0) * 91.7) * 43758.5453);
  float reach = (4.0 + 12.0 * uLen) * mix(1.0, h * 2.0 + 0.1, uRand);
  for (int k = -24; k <= 24; k++) {
    float w = exp(-abs(float(k)) / reach);
    acc += texture(uTex, vUv + uTexel * dir * float(k) * (1.0 + 2.0 * uLen)).rgb * w;
    wsum += w;
  }
  o = vec4(acc / wsum * (1.0 + 3.0 * uLen) * mix(1.0, h * 1.8, uRand), 1.0);
}`;

// Blur family on the scene, 16 taps. mode 1 DIRECTIONAL (along an angle), 2 ZOOM (toward the centre), 3 TILT-SHIFT (a disc that grows away from a sharp band).
const FRAG_BLUR = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec4 uP;       // mode, amount, angle (radians), aspect (width / height)
uniform vec2 uQ;       // tilt-shift: height of the sharp band, its half height
out vec4 o;
void main() {
  float amt = uP.y;
  vec3 acc = vec3(0.0);
  vec2 asp = vec2(1.0 / uP.w, 1.0);
  float f = smoothstep(0.0, 1.0, max(abs(vUv.y - uQ.x) - uQ.y, 0.0) / 0.3);   // 0 in the band, 1 well outside it
  for (int i = 0; i < 16; i++) {
    float t = (float(i) + 0.5) / 16.0 - 0.5;
    vec2 off;
    if (uP.x < 1.5) off = vec2(cos(uP.z), sin(uP.z)) * asp * t * amt * 0.1;
    else if (uP.x < 2.5) off = (0.5 - vUv) * t * amt * 0.5;
    else {
      float a = float(i) * 2.3999632;
      off = vec2(cos(a), sin(a)) * asp * sqrt(t + 0.5) * amt * f * 0.09;
    }
    acc += texture(uTex, vUv + off).rgb;
  }
  o = vec4(acc / 16.0, 1.0);
}`;

// Depth of field: the blur radius follows how far a pixel's depth is from the focus depth. The depth comes from a half-size
// target the dots drew into (the biggest depth in a 3 x 3 patch, so glow beside a dot takes the dot's depth); 0 means no dot, no blur.
const FRAG_DOF = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uDepth;
uniform vec4 uP;       // focus, amount, aspect, unused
uniform vec2 uDT;      // texel of the depth target
out vec4 o;
void main() {
  float d = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) d = max(d, texture(uDepth, vUv + vec2(float(x), float(y)) * 2.0 * uDT).r);
  float dd = clamp((d - 0.1) / 0.9, 0.0, 1.0);
  float coc = step(0.05, d) * abs(dd - uP.x) * uP.y * 0.05;
  vec3 acc = texture(uTex, vUv).rgb;
  for (int i = 0; i < 24; i++) {
    float a = float(i) * 2.3999632;
    acc += texture(uTex, vUv + vec2(cos(a) / uP.z, sin(a)) * sqrt((float(i) + 0.5) / 24.0) * coc).rgb;
  }
  o = vec4(acc / 25.0, 1.0);
}`;

const FRAG_COMPOSE = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec4 uBit;     // BITMAP: mode, amount, cell px, level
uniform vec4 uBit2;    // BITMAP: ramp, midpoint, dither, size
uniform sampler2D uScene;${BITMAP_GLSL}
uniform sampler2D uL1;
uniform sampler2D uL2;
uniform sampler2D uL3;
uniform sampler2D uL4;
uniform vec3 uBloom;   // on, amount, radius
uniform vec3 uHalo;    // on, amount, size
uniform vec3 uTint;
uniform vec4 uVhs;     // on, distortion, noise, time
uniform vec4 uGl;      // on, amount, rate, on-beat (1) or on-time (0)
uniform vec2 uSig;     // beat 0..1, time
uniform vec2 uRes;
uniform vec3 uGrain;   // on, amount, size
uniform vec3 uHolo;    // on, amount, speed
uniform vec3 uDuo;     // on, amount
uniform vec3 uDuoA;
uniform vec3 uDuoB;
uniform vec3 uCloud;   // on, amount, scale
uniform vec3 uCloudT;
uniform vec3 uMesh;    // on, amount, palette
uniform vec4 uStack;   // on, points, line width px, words
uniform vec3 uStackCol;
uniform vec2 uGPat;    // STACK glow: pattern (0 off, 1 GLOW, 2 DOTS, 3 GRID, 4 SCAN, 5 HAZE), amount
uniform vec4 uFx1;     // FINISH: fringe on, fringe amount, vignette on, vignette amount
uniform vec4 uFx2;     // FINISH: vignette size, mix mode, paper on, paper amount
uniform vec3 uPaper;
uniform vec4 uLh;      // line halftone: amount, pitch, hairline, tone
uniform vec4 uLhG;     // line halftone: grain
uniform vec3 uLhPaper;
uniform vec3 uLhInk;
uniform sampler2D uSrc;   // line halftone: the picture itself (mipmapped), so dark pictures keep every tone
uniform float uSrcOn;
uniform vec4 uVn;       // capillary: amount, scale, reach, tone
uniform vec4 uGs;       // glyph stack: amount, cells, density, detail
uniform vec2 uGs2;      // glyph stack: spread, glow
uniform vec4 uGs3;      // glyph stack, the 3D view: yaw, pitch, dolly, depth relief
uniform vec4 uGs4;      // glyph stack, the 3D view: scale, offset x, offset y, half picture width
uniform vec3 uGsCol;
uniform vec3 uVnField;
uniform vec3 uVnVein;
uniform vec4 uCb;       // block mosaic: amount, cells, blocks, grain
uniform vec4 uCb2;      // block mosaic: detail, light, edge, hue
uniform float uCbRound;
uniform vec3 uCbPaper;
uniform vec4 uMelt;    // POINT MELT: amount, front, soft, size
uniform vec4 uMelt2;   // POINT MELT: lime amount
uniform vec4 uCbPtr;     // block mosaic reaction: pointer uv, pointer on, click age (seconds, large when none)
uniform vec2 uCbClick;   // block mosaic reaction: where the last click was (uv)
vec3 vnBg() {   // CAPILLARY: the picture's background colour, the border colour most like the others
  vec3 bt[8];
  bt[0] = textureLod(uSrc, vec2(0.04, 0.04), 5.0).rgb; bt[1] = textureLod(uSrc, vec2(0.5, 0.03), 5.0).rgb; bt[2] = textureLod(uSrc, vec2(0.96, 0.04), 5.0).rgb; bt[3] = textureLod(uSrc, vec2(0.03, 0.5), 5.0).rgb;
  bt[4] = textureLod(uSrc, vec2(0.97, 0.5), 5.0).rgb; bt[5] = textureLod(uSrc, vec2(0.04, 0.96), 5.0).rgb; bt[6] = textureLod(uSrc, vec2(0.5, 0.97), 5.0).rgb; bt[7] = textureLod(uSrc, vec2(0.96, 0.96), 5.0).rgb;
  float bestS = 1e9; vec3 bg = bt[0];
  for (int bi = 0; bi < 8; bi++) { float sd = 0.0; for (int bj = 0; bj < 8; bj++) sd += distance(bt[bi], bt[bj]); if (sd < bestS) { bestS = sd; bg = bt[bi]; } }
  return bg;
}
float vnH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 vnWorley(vec2 p) {   // distance to the nearest and second nearest random point: the gap between them is a cell wall
  vec2 ip = floor(p); vec2 fp = fract(p);
  float f1 = 8.0; float f2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = vec2(vnH(ip + g + 0.17), vnH(ip + g + 7.31));
      float d = length(g + o - fp);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
  }
  return vec2(f1, f2);
}
// GLYPH STACK: one character cell of the overlay. x: 1 when the cell carries a mark, y: which mark (0 |, 1 -, 2 /, 3 backslash, 4 dot, 5 block).
vec4 gsCell(vec2 idx, vec2 cellG, vec3 bg, float lod, float dens, float detail, float spread) {
  vec2 gc = (idx + 0.5) * cellG;
  vec3 lw = vec3(0.299, 0.587, 0.114);
  vec4 c0 = textureLod(uSrc, gc, lod + spread * 1.6);
  float occ = max(smoothstep(0.08, 0.2, distance(c0.rgb, bg)), smoothstep(0.3, 0.5, c0.a));   // the subject: what differs from the picture's own background, or has depth
  vec4 cc = textureLod(uSrc, gc, lod);
  float l0 = dot(cc.rgb, lw);
  float lL = dot(textureLod(uSrc, gc - vec2(cellG.x, 0.0), lod).rgb, lw);
  float lR = dot(textureLod(uSrc, gc + vec2(cellG.x, 0.0), lod).rgb, lw);
  float lU = dot(textureLod(uSrc, gc - vec2(0.0, cellG.y), lod).rgb, lw);
  float lD = dot(textureLod(uSrc, gc + vec2(0.0, cellG.y), lod).rgb, lw);
  vec2 gr = vec2(lR - lL, lD - lU);
  float edge = length(gr);
  float score = edge * (2.0 + 6.0 * detail) + max(l0 - 0.45, 0.0) * 0.8;
  float h = vnH(idx + 3.7);
  float on = step(h, dens * smoothstep(0.06, 0.34, score)) * occ;
  float ty = 5.0;
  if (edge > 0.03) {
    float an = atan(gr.y, gr.x);                      // direction of the change: a mark lies along the edge, across the change
    float q = abs(an);
    if (q > 2.7 || q < 0.45) ty = 0.0;                // change runs left to right: a vertical edge
    else if (q > 1.2 && q < 1.95) ty = 1.0;           // change runs up and down: a horizontal edge
    else ty = (an * gr.x * gr.y > 0.0 || gr.x * gr.y > 0.0) ? 2.0 : 3.0;
  } else if (l0 < 0.5) ty = 4.0;
  return vec4(on, ty, l0, 0.0);
}
float gsGlyph(float ty, vec2 u, float aa) {          // the mark inside one cell, u 0 to 1 (y down, like the picture), cells are 2 wide by 3 tall
  vec2 p = (u - 0.5) * vec2(1.0, 1.5);
  if (ty < 0.5) return 1.0 - smoothstep(0.1 - aa, 0.1 + aa, max(abs(p.x) - 0.05, abs(p.y) - 0.5) + 0.05);
  if (ty < 1.5) return 1.0 - smoothstep(0.1 - aa, 0.1 + aa, max(abs(p.y) - 0.05, abs(p.x) - 0.36) + 0.05);
  if (ty < 3.5) {
    float s = ty < 2.5 ? 1.0 : -1.0;
    float nrm = abs(dot(p, vec2(s, s * 1.0)) * 0.7071);
    float al = abs(dot(p, vec2(1.0, -s)) * 0.7071);
    return (1.0 - smoothstep(0.07 - aa, 0.07 + aa, nrm)) * (1.0 - smoothstep(0.62 - aa, 0.62 + aa, al));
  }
  if (ty < 4.5) return 1.0 - smoothstep(0.1 - aa, 0.1 + aa, length(p - vec2(0.0, 0.18)));
  return 1.0 - smoothstep(0.0 - aa, aa, max(abs(p.x) - 0.3, abs(p.y) - 0.42));
}
vec4 cbCell(vec2 c, vec2 org, vec2 cs, vec2 ext, vec3 bg, float lodC, out vec3 colOut) {   // one cell of the mosaic: x how much of the cell is subject, y its light, z how far its light is from its surroundings, w colour strength
  vec2 uv = org + (c + 0.5) * cs;
  vec3 col; vec3 wideC; float dep = 0.0;
  if (uSrcOn > 0.5) { vec2 g = vec2((uv.x - org.x) / ext.x, 1.0 - (uv.y - org.y) / ext.y); vec4 sc = textureLod(uSrc, g, lodC); col = sc.rgb; dep = sc.a; wideC = textureLod(uSrc, g, lodC + 2.0).rgb; }
  else { col = texture(uL2, uv).rgb; wideC = texture(uL3, uv).rgb; }
  float occ = smoothstep(0.1, 0.24, distance(col, bg));
  if (uSrcOn > 0.5) occ = max(occ, smoothstep(0.3, 0.5, dep));                                   // the picture's depth also marks the subject: a black coat on a black field has no colour difference
  float lc = dot(col, vec3(0.299, 0.587, 0.114));
  float lw = dot(wideC, vec3(0.299, 0.587, 0.114));
  float sat = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  colOut = col;
  return vec4(occ, lc, lc - lw, sat);
}
vec2 srcUv(vec2 q, vec2 pc, vec2 ph) { vec2 d = (q - pc) / ph; return vec2(0.5 + 0.5 * d.x, 0.5 - 0.5 * d.y); }   // screen position to the picture's texture
uniform vec4 uCon;     // contour lines: amount, scale, warp, thickness
uniform float uConLv;  // contour lines: colour steps
uniform vec4 uPic;     // the picture's area on the canvas (x0, y0, x1, y1 in 0..1, y up)
uniform float uPicFull; // 1 when the picture fills its frame (a full photo): subject-only effects then cover the whole picture area
uniform float uDuoSub; // duo: 1 = the two colours apply to the subject only, never to the empty canvas
uniform vec4 uFx3;     // FINISH: soft fill on, soft amount, streak on, streak amount
uniform float uTent;   // FINISH: smoother bloom on
uniform sampler2D uSoft1;
uniform sampler2D uSoft2;
uniform sampler2D uBU;
uniform sampler2D uStreak;
uniform vec3 uLut;     // FINISH grade: on, grade row, amount
uniform sampler2D uLutTex; // 9 grades: 33 x 33 slices side by side, one row of slices per grade
uniform float uBlue;   // grain from the blue-noise texture
uniform vec3 uSpk;     // glitter: on, amount, density
uniform vec3 uRed;     // red light: on, angle (rad), amount
uniform vec3 uRedCol;  // red light: colour
uniform vec3 uRedSz;   // red light: reach, shadow depth, grey stone
uniform sampler2D uNoise;
uniform sampler2D uWords; // 16 word tags, 192 x 32 px each, stacked downward
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int k = 0; k < 4; k++) {
    v += a * vnoise(p);
    p = p * 2.03 + 17.0;
    a *= 0.5;
  }
  return v;
}
// GRAPHIC STACK: points wander on slow looping paths; each is joined to the next and to the third next
vec2 stackPt(int k, float t) {
  float fk = float(k);
  vec2 f = vec2(0.31 + 0.23 * hash(vec2(fk, 1.0)), 0.27 + 0.29 * hash(vec2(fk, 2.0)));
  vec2 ph = vec2(hash(vec2(fk, 3.0)), hash(vec2(fk, 4.0))) * 6.2831853;
  return 0.5 + 0.42 * vec2(sin(t * f.x * 0.6 + ph.x), cos(t * f.y * 0.6 + ph.y));
}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec3 rainbow(float t) { return 0.5 + 0.5 * cos(6.2831853 * (t + vec3(0.0, 0.33, 0.67))); }
vec3 meshCorner(int pal, int k) {
  if (pal == 0) return k == 0 ? vec3(0.17, 0.06, 0.33) : (k == 1 ? vec3(0.46, 0.59, 0.87) : (k == 2 ? vec3(0.96, 0.34, 0.42) : vec3(0.26, 0.91, 0.48)));
  if (pal == 1) return k == 0 ? vec3(1.0, 0.32, 0.18) : (k == 1 ? vec3(0.87, 0.14, 0.46) : (k == 2 ? vec3(0.10, 0.16, 0.42) : vec3(0.99, 0.73, 0.18)));
  return k == 0 ? vec3(0.06, 0.12, 0.15) : (k == 1 ? vec3(0.17, 0.33, 0.39) : (k == 2 ? vec3(0.56, 0.83, 0.96) : vec3(0.52, 0.98, 0.70)));
}
// One grade of the atlas: 33 slices (blue) of 33 x 33 (red across, green down), blended between the two nearest slices.
vec3 lutApply(vec3 c, float row) {
  vec3 cc = clamp(c, 0.0, 1.0) * 32.0;
  float s0 = floor(cc.b);
  float s1 = min(s0 + 1.0, 32.0);
  vec2 inv = vec2(1.0 / 1089.0, 1.0 / 528.0);   // 16 grades of 33 rows
  vec2 xy = vec2(cc.r + 0.5, row * 33.0 + cc.g + 0.5);
  return mix(texture(uLutTex, vec2(s0 * 33.0 + xy.x, xy.y) * inv).rgb, texture(uLutTex, vec2(s1 * 33.0 + xy.x, xy.y) * inv).rgb, cc.b - s0);
}
void main() {
  vec2 uv = vUv;
  // the picture's area a little wider than the dots reach (the area is a touch inside the frame), so no white edge shows round the paper
  vec2 pcn = 0.5 * (uPic.xy + uPic.zw);
  vec2 phf = 0.5 * (uPic.zw - uPic.xy) * 1.1;
  float inPicX = step(abs(vUv.x - pcn.x), phf.x) * step(abs(vUv.y - pcn.y), phf.y);
  float meltK = 0.0;           // how far this pixel is into the melt, for the lime
  vec3 softFill = vec3(0.0);
  // POINT MELT: the area the paper (and the melt) may reach: the shapes spread a little, with a smooth edge and no stepped copies
  float coverD = 1.0;
  if (uMelt2.x > 0.0 && uMelt2.w < 0.999) {
    float cv = dot(texture(uSoft2, vUv).rgb, vec3(0.299, 0.587, 0.114));
    for (int i = 0; i < 28; i++) {
      float ca = float(i) * 2.39996;
      vec2 co = vec2(cos(ca), sin(ca)) * sqrt((float(i) + 0.5) / 28.0) * 0.015 * vec2(1.0, uRes.x / uRes.y);
      cv = max(cv, dot(texture(uSoft2, vUv + co).rgb, vec3(0.299, 0.587, 0.114)));
    }
    coverD = smoothstep(0.03, 0.09, cv);
  }
  float inPicS = smoothstep(0.0, 0.05, min(min(vUv.x - (pcn.x - phf.x), (pcn.x + phf.x) - vUv.x), min(vUv.y - (pcn.y - phf.y), (pcn.y + phf.y) - vUv.y)));   // a soft edge for the full-picture field   // the softened picture, for the soft fill; the melt carries it along
  float chroma = 0.0;
  float noiseAmt = 0.0;
  float tq = floor(uSig.y * 24.0);

  if (uVhs.x > 0.5) {
    // VHS: each tape line wobbles sideways, a band of tracking error crawls up the picture, colour bleeds
    float a = uVhs.y;
    float line = floor(vUv.y * uRes.y * 0.5);
    float jitter = (hash(vec2(line, tq)) - 0.5) * 0.014 * a;
    float wave = sin(vUv.y * 9.0 + uSig.y * 1.4) * 0.005 * a;
    float bandPos = fract(uSig.y * 0.07);
    float inBand = smoothstep(0.0, 0.03, vUv.y - bandPos) * (1.0 - smoothstep(0.03, 0.09, vUv.y - bandPos));
    uv.x += jitter + wave + inBand * (hash(vec2(line, tq + 3.0)) - 0.3) * 0.09 * a;
    chroma += 0.009 * a;
    noiseAmt = uVhs.z;
  }

  if (uGl.x > 0.5) {
    // GLITCH: slices of the picture jump sideways and the colours split, in bursts
    float seed = uGl.w > 0.5 ? floor(uSig.y * 30.0) : floor(uSig.y * (2.0 + 10.0 * uGl.z));
    float live = uGl.w > 0.5 ? step(0.35, uSig.x) : step(0.5, hash(vec2(seed, 3.7)));
    for (int k = 0; k < 4; k++) {
      float fk = float(k);
      float y0 = hash(vec2(seed, fk + 1.0));
      float hh = 0.01 + 0.09 * hash(vec2(seed, fk + 9.0));
      if (vUv.y > y0 && vUv.y < y0 + hh) {
        uv.x += (hash(vec2(seed, fk + 17.0)) - 0.5) * 0.35 * uGl.y * live;
        chroma += 0.012 * uGl.y * live;
      }
    }
  }

  // FINISH fringe: red and blue slide apart along the line from the centre, more toward the corners
  vec2 ca = uFx1.x > 0.5 ? (vUv - 0.5) * length(vUv - 0.5) * uFx1.y * 0.06 : vec2(0.0);
  vec3 s = vec3(texture(uScene, uv + vec2(chroma, 0.0) + ca).r, texture(uScene, uv).g, texture(uScene, uv - vec2(chroma, 0.0) - ca).b);
  if (uFx3.x > 0.5 || uMelt.x > 0.0) softFill = mix(texture(uSoft1, vUv).rgb, texture(uSoft2, vUv).rgb, 0.5);
  if (uMelt.x > 0.0) {
    // POINT MELT: right of the front the picture smears sideways and downward, like liquid running
    float mx = (vUv.x - uPic.x) / max(uPic.z - uPic.x, 1e-3);
    float inPicM = inPicX;   // the studio canvas around the picture is never touched
    float mm = smoothstep(uMelt.y - 0.05 - uMelt.z * 0.45, uMelt.y + 0.05 + uMelt.z * 0.45, mx) * uMelt.x * mix(coverD, inPicS, uMelt2.w);   // the smear stays within the paper area and fades at its edge, so no grain runs on outside it
    meltK = mm;
    if (mm > 0.002) {
      float k = clamp(mm * 1.1, 0.0, 0.95);
      // the picture's own dots, smeared sideways and downward: it keeps its texture and detail
      float rad = 0.02 + 0.12 * uMelt.w;
      float ry = rad * 0.9 * (uRes.x / uRes.y);
      vec3 acc = vec3(0.0);
      float ws = 0.0;
      float rot = hash(vUv * uRes) * 6.2831853;
      for (int i = 0; i < 24; i++) {
        float a = float(i) * 2.39996 + rot;
        float rr = sqrt((float(i) + 0.5) / 24.0);
        float wg = 1.0 - 0.5 * rr;
        vec2 o = vec2(cos(a) * rr * rad * 1.5, sin(a) * rr * ry * 0.5 + rr * ry * (0.1 + 0.3 * mm));
        acc += texture(uScene, uv + o).rgb * wg;
        ws += wg;
      }
      float ke = k * k * (3.0 - 2.0 * k);                                // eased in, so the melt arrives gradually
      s = mix(s, acc / ws, ke);                                           // right of the front the picture melts; the soft fill keeps the shapes readable
    }
  }
  if (uVhs.x > 0.5) {
    float n = hash(vUv * uRes + tq);
    s += (n - 0.5) * 0.32 * noiseAmt;
    s *= 1.0 - 0.3 * noiseAmt * (0.5 + 0.5 * sin(vUv.y * uRes.y * 3.14159));
    s = clamp(s, 0.0, 1.0);
  }

  // SURFACE: the picture's colour treatment. Duotone first, then holographic sheen, mesh gradient, cloud haze, grain last.
  float t = uSig.y;
  float dotKeep = 1.0;   // subject-only: lone dots far outside the subject are dimmed to a third, never removed
  float subj = 1.0;      // subject-only: 1 on the picture, 0 on the empty canvas around it
  if (uDuoSub > 0.0) {
    // SUBJECT ONLY: colour, grain and soft fill land on the picture, never on the empty canvas around it. A cut-out subject is found
    // by brightness: the wide blur, eroded 24 px, fills holes inside without growing outward, and the fine blur keeps the edge dots.
    // A full photo gets the whole picture area.
    vec3 lw = vec3(0.299, 0.587, 0.114);
    float l0 = dot(s, lw);
    vec2 er = 24.0 / uRes;
    float wide = min(min(dot(texture(uL4, vUv + vec2(er.x, 0.0)).rgb, lw), dot(texture(uL4, vUv - vec2(er.x, 0.0)).rgb, lw)),
                     min(dot(texture(uL4, vUv + vec2(0.0, er.y)).rgb, lw), dot(texture(uL4, vUv - vec2(0.0, er.y)).rgb, lw)));
    float inner = smoothstep(0.03, 0.09, wide);
    float near = smoothstep(0.05, 0.2, dot(texture(uL1, vUv).rgb, lw));      // a cluster of dots; a lone stray dot is too faint to count
    // at the rim only the dots themselves take the colour, so the gaps stay canvas and no coloured halo forms around the subject
    float inPic = step(uPic.x, vUv.x) * step(vUv.x, uPic.z) * step(uPic.y, vUv.y) * step(vUv.y, uPic.w);
    subj = mix(1.0, mix(max(inner, near * smoothstep(0.04, 0.12, l0)), inPic, uPicFull), uDuoSub);
    dotKeep = mix(1.0, mix(mix(0.33, 1.0, max(inner, near)), 1.0, uPicFull), uDuoSub);
  }
  if (uDuo.x > 0.5) {
    float l = dot(s, vec3(0.299, 0.587, 0.114));
    float dt = smoothstep(0.0, 1.0, l);
    if (uDuoSub > 0.0) {
      // on a subject-only duo the folds and creases go to the shadow colour: the form shading (fine blur minus wide blur) deepens the tone
      float fold = dot(texture(uL1, vUv).rgb - texture(uL3, vUv).rgb, vec3(0.299, 0.587, 0.114));
      dt = pow(clamp(smoothstep(0.0, 1.0, l + fold * 1.4 * uDuoSub), 0.0, 1.0), 1.0 + 0.9 * uDuoSub);
    }
    s = mix(s, mix(uDuoA, uDuoB, dt), uDuo.y * subj) * dotKeep;
  }
  if (uHolo.x > 0.5) {
    float l = dot(s, vec3(0.299, 0.587, 0.114));
    float h = l * 1.2 + vUv.x * 0.8 - vUv.y * 0.5 + t * uHolo.z * 0.25;
    vec3 sheen = rainbow(h) * (0.25 + 0.9 * l);
    s = mix(s, sheen, uHolo.y * 0.85 * smoothstep(0.02, 0.25, l));   // dark parts stay dark
  }
  if (uMesh.x > 0.5) {
    vec2 w = vUv + 0.12 * vec2(sin(t * 0.2 + vUv.y * 3.0), cos(t * 0.17 + vUv.x * 3.0));
    int pal = int(uMesh.z + 0.5);
    vec3 m = mix(mix(meshCorner(pal, 0), meshCorner(pal, 1), clamp(w.x, 0.0, 1.0)), mix(meshCorner(pal, 2), meshCorner(pal, 3), clamp(w.x, 0.0, 1.0)), clamp(w.y, 0.0, 1.0));
    float lm = dot(s, vec3(0.299, 0.587, 0.114));
    s = mix(s, s * (0.35 + 1.3 * m) + m * 0.12 * lm, uMesh.y);
    s = clamp(s, 0.0, 1.0);
  }
  if (uCloud.x > 0.5) {
    vec2 q = vUv * vec2(uRes.x / uRes.y, 1.0) * mix(1.5, 7.0, uCloud.z) + vec2(t * 0.03, t * 0.012);
    float c = smoothstep(0.32, 0.85, fbm(q));
    s = 1.0 - (1.0 - s) * (1.0 - uCloudT * c * uCloud.y * 0.85);
  }
  vec3 g = vec3(0.0);
  if (uBloom.x > 0.5) {
    vec3 b = uTent > 0.5 ? texture(uBU, uv).rgb
             : texture(uL1, uv).rgb * (1.0 - uBloom.z) + texture(uL2, uv).rgb * 0.7 + texture(uL3, uv).rgb * uBloom.z * 1.3;
    g += b * uBloom.y * 1.6;
  }
  if (uHalo.x > 0.5) {
    vec3 h = mix(texture(uL3, uv).rgb, texture(uL4, uv).rgb, uHalo.z);
    g += h * uTint * uHalo.y * 2.2;
  }
  // STACK glow: the light glows through a pattern (dots, grid, scanlines), or as a warm haze. It stacks over the look.
  if (uGPat.x > 0.5) {
    int gp = int(uGPat.x + 0.5);
    vec3 src = texture(uL1, uv).rgb * 0.6 + texture(uL2, uv).rgb * 0.9 + texture(uL3, uv).rgb;
    if (gp == 5) src = texture(uL3, uv).rgb * 0.5 + texture(uL4, uv).rgb * 1.4;
    if (gp == 6) {
      // SPILL: only warm light (red and orange, more red than blue) spills onto the dark around it. Its colour follows
      // the light: deep red-orange in the middle tones, pale salmon in the brightest. Blue sky carries no warmth, so it does not spill.
      vec3 w = texture(uL3, uv).rgb * 0.5 + texture(uL4, uv).rgb * 1.2;
      float lw = dot(w, vec3(0.299, 0.587, 0.114));
      float warm = smoothstep(0.04, 0.3, w.r - w.b);
      vec3 spill = mix(vec3(0.85, 0.2, 0.1), vec3(1.0, 0.6, 0.5), smoothstep(0.35, 0.9, lw));
      src = spill * warm * smoothstep(0.1, 0.7, lw);
    }
    vec2 f = fract(vUv * uRes / 8.0);
    float m = 1.0;
    if (gp == 2) m = 1.0 - smoothstep(0.1, 0.42, length(f - 0.5));
    if (gp == 3) m = 0.25 + 0.75 * smoothstep(0.0, 0.18, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
    if (gp == 4) m = 0.35 + 0.65 * step(0.5, fract(vUv.y * uRes.y / 4.0));
    g += src * m * uGPat.y * 2.6;
  }
  vec3 gc = clamp(g, 0.0, 1.0);
  vec3 res = 1.0 - (1.0 - s) * (1.0 - gc);                       // SCREEN
  if (uFx2.y > 1.5) {                                            // SOFT LIGHT: the glow lifts without washing out
    vec3 b = 0.5 + 0.5 * gc;
    res = (1.0 - 2.0 * b) * s * s + 2.0 * b * s;
  } else if (uFx2.y > 0.5) {
    res = s + gc;                                                // ADD
  }
  // FINISH soft fill: the unthresholded blur fills the gaps between the dots; streak: light smeared sideways
  if (uFx3.x > 0.5) res = max(res, softFill * uFx3.y * 1.4 * (uMelt.x > 0.0 ? 1.2 - uMelt2.z : 1.0));   // DETAIL lets the fine detail through
  if (uFx3.z > 0.5) res = 1.0 - (1.0 - res) * (1.0 - clamp(texture(uStreak, uv).rgb * vec3(0.8, 0.9, 1.0) * uFx3.w * 1.6, 0.0, 1.0));
  // FINISH contour lines: an engraving of the picture. The lines run along a smooth height field (the picture's wide light, plus a gentle upward slope), so they
  // stay regular, bunch up and bend round big bright shapes. The picture itself is carried by the line width: a bright part draws a thick line, a dark part a
  // hairline. Each line is the picture's colour there at full value, so the result stays bright and punchy.
  if (uCon.x > 0.0) {
    vec3 lw = vec3(0.299, 0.587, 0.114);
    float hf = mix(dot(texture(uL3, vUv).rgb, lw), dot(texture(uL4, vUv).rgb, lw), 0.4);         // the wide light: the height field
    float yr = (vUv.y - uPic.y) / max(uPic.w - uPic.y, 1e-3);                                   // 0..1 up the picture
    vec2 wq = vUv * vec2(uRes.x / uRes.y, 1.0);
    float ph = mix(30.0, 150.0, uCon.y) * yr + uCon.z * 30.0 * hf + 0.35 * (fbm(wq * 2.0 + 4.1) - 0.5);   // a very slow drift, so no line is dead straight
    float fw = max(fwidth(ph), 1e-4);
    vec3 pc = mix(texture(uL1, vUv).rgb, texture(uL2, vUv).rgb, 0.5);                           // the finer light and colour: the content
    float pl = dot(pc, lw);
    float tone = clamp(pl * 1.2, 0.0, 1.0);
    float duty = clamp(mix(0.07, 0.92, pow(tone, 0.8)) * (0.55 + 0.9 * uCon.w), 0.05, 0.97);   // line width carries the picture
    float ln = 1.0 - smoothstep(duty * 0.5 - fw * 0.7, duty * 0.5 + fw * 0.7, abs(fract(ph) - 0.5));
    ln = mix(ln, duty, smoothstep(0.35, 0.8, fw));                                               // lines too dense to resolve melt into an even tone
    vec3 hue = pc / max(max(pc.r, pc.g), max(pc.b, 1e-3));                                       // the colour at full value
    hue = clamp(mix(vec3(dot(hue, lw)), hue, 1.7), 0.0, 1.0);                                    // richer
    hue = hue / max(max(hue.r, hue.g), max(hue.b, 1e-3));
    hue = floor(hue * uConLv + 0.5) / uConLv;                                                    // COLOURS: steps along each channel
    float v = 0.82 + 0.18 * smoothstep(0.1, 0.8, pl);                                            // bright lines; a touch brighter where the light is
    vec3 lc = clamp(hue * v * 1.05, 0.0, 1.0);
    res = mix(res, lc * ln * subj, uCon.x);                                                      // the picture's own dots give way to the lines
  }
  // FINISH line halftone: ruled lines across the picture, each as wide as the picture is dark (or light) at that spot, never thinner than a hairline, on a paper
  // colour with grain. The width follows the smoothed picture, so each line swells and pinches smoothly. It fills the picture's area; the canvas around it stays as it is.
  if (uLh.x > 0.0) {
    vec2 pc0 = 0.5 * (uPic.xy + uPic.zw);
    vec2 ph0 = 0.5 * (uPic.zw - uPic.xy);                                                // half the picture area
    vec2 dd = abs(vUv - pc0) - ph0;
    float inArea = 1.0 - smoothstep(-0.0015, 0.0015, max(dd.x, dd.y));
    float yr = (vUv.y - (pc0.y - ph0.y)) / max(2.0 * ph0.y, 1e-3);
    float nl = mix(24.0, 160.0, uLh.y);
    float ph = nl * yr;
    // The tone for this spot: the overall light (remapped so any picture uses the whole range) plus the local detail, which is the fine picture minus its wide
    // blur. Detail so survives in flat, dim or bright pictures without any adjusting. The fine picture is read over the width of the line, not blurred past it.
    vec3 lwl = vec3(0.299, 0.587, 0.114);
    float dyL = 2.0 * ph0.y / nl;                                                                // one line pitch, in screen units
    float pitchPx = max(dyL * uRes.y, 2.0);
    float yc = (pc0.y - ph0.y) + (floor(ph) + 0.5) * dyL;                                         // the centre row of this line: the width is read here, so it is the same across the line and each swell is a clean lens
    float dxL = pitchPx / uRes.x;
    float fine = 0.0;
    for (int ix = -3; ix <= 3; ix++) {
      for (int iy = -1; iy <= 1; iy++) {
        float wgt = (1.0 - abs(float(ix)) * 0.2) * (iy == 0 ? 1.0 : 0.6);
        vec2 tq = vec2(vUv.x + float(ix) * dxL * 0.15, yc + float(iy) * dyL * 0.3);
        fine += wgt * (uSrcOn > 0.5 ? dot(textureLod(uSrc, srcUv(tq, pc0, ph0), 1.0).rgb, lwl) : dot(texture(uL1, tq).rgb, lwl));
      }
    }
    fine /= 8.4;                                                                                 // sum of the weights above
    float wide = uSrcOn > 0.5 ? dot(textureLod(uSrc, srcUv(vec2(vUv.x, yc), pc0, ph0), 3.0).rgb, lwl) : dot(texture(uL3, vec2(vUv.x, yc)).rgb, lwl);
    // This picture's own tone range: a grid of taps over the picture gives its darkest, brightest and average light. The tone is stretched to that range
    // (and bent so the average sits in the middle), so a dim, bright or flat picture still fills the whole range of line widths and keeps its detail.
    float mn = 1.0; float mx = 0.0; float sm = 0.0;
    for (int gx = 0; gx < 6; gx++) {
      for (int gy = 0; gy < 8; gy++) {
        vec2 gq = pc0 + ph0 * vec2((float(gx) + 0.5) / 3.0 - 1.0, (float(gy) + 0.5) / 4.0 - 1.0) * 0.92;
        float tv = uSrcOn > 0.5 ? dot(textureLod(uSrc, srcUv(gq, pc0, ph0), 4.0).rgb, lwl) : dot(texture(uL4, gq).rgb, lwl);
        mn = min(mn, tv); mx = max(mx, tv); sm += tv;
      }
    }
    float mean = sm / 48.0;
    float darkPic = (mean - mn < 0.5 * (mx - mn)) ? 1.0 : 0.0;
    float gm = mix(0.32, 1.0, smoothstep(0.04, 0.4, mean));                                       // a dark picture is read on a curve that opens up its shadows, so dark parts still differ from each other
    mn = pow(mn, gm); mx = pow(mx, gm); mean = pow(mean, gm);
    fine = pow(max(fine, 0.0), gm); wide = pow(max(wide, 0.0), gm);
    float rng = max(mx - mn, 0.06);
    float meanN = clamp((mean - mn) / rng, 0.08, 0.92);
    float wideN = clamp((wide - mn) / rng, 0.0, 1.0);
    float base = pow(wideN, clamp(log(0.5) / log(meanN), 0.45, 2.2));
    float gain = clamp(0.5 / rng, 1.0, 4.0);                                                      // a flat picture gets its detail lifted
    float tl = clamp(base + (fine - wide) * 2.6 * gain * (1.0 + 0.6 * base), 0.0, 1.0);
    tl = smoothstep(0.0, 1.0, tl);                                                               // a little more contrast
    // TONE 2 is auto: the corners stand for the background and the middle for the subject; whichever is darker becomes the ink
    float cornerL = 0.25 * (dot(texture(uL4, pc0 + ph0 * vec2(0.85, 0.88)).rgb, lwl) + dot(texture(uL4, pc0 + ph0 * vec2(-0.85, 0.88)).rgb, lwl)
                          + dot(texture(uL4, pc0 + ph0 * vec2(0.45, 0.92)).rgb, lwl) + dot(texture(uL4, pc0 + ph0 * vec2(-0.45, 0.92)).rgb, lwl));   // the top edge stands for the background
    float centreL = 0.5 * (dot(texture(uL4, pc0).rgb, lwl) + dot(texture(uL4, pc0 - ph0 * vec2(0.0, 0.25)).rgb, lwl));
    float toneMode = uLh.w > 1.5 ? darkPic : uLh.w; // auto: the larger part of the picture is the background and stays paper; so a mostly dark picture inks its light parts, a mostly light one its dark parts
    float want = mix(1.0 - tl, tl, toneMode);                                                    // how much ink here
    float duty = mix(uLh.z, 0.94, want);
    float fwl = fwidth(ph);
    float lnw = 1.0 - smoothstep(duty * 0.5 - fwl, duty * 0.5 + fwl, abs(fract(ph) - 0.5));
    lnw = mix(lnw, duty, smoothstep(0.45, 0.9, fwl));                                            // lines too dense to resolve melt into an even tone
    float ng = hash(floor(gl_FragCoord.xy) + 0.37);
    float ng2 = hash(floor(gl_FragCoord.xy) + 11.9);
    vec3 paperC = clamp(uLhPaper * (1.0 + (ng - 0.5) * uLhG.x * 0.55), 0.0, 1.0);
    vec3 inkC = clamp(uLhInk * (1.0 + (ng2 - 0.5) * uLhG.x * 1.4) + (ng2 - 0.5) * uLhG.x * 0.05, 0.0, 1.0);
    res = mix(res, mix(paperC, inkC, lnw), uLh.x * inArea);
  }
  // FINISH block mosaic: the picture rebuilt from a coarse grid on a grey paper. Subject cells are round black ink that merges into one body; the parts with
  // detail (light or colour that differs from their surroundings) get flat colour blocks and discs from a fixed blue, orange and yellow set, plus thin ticks.
  // The subject is whatever differs from the picture's own background colour, so dark and light pictures both work. It fills the picture's area only.
  if (uCb.x > 0.0) {
    vec2 pc0 = 0.5 * (uPic.xy + uPic.zw);
    vec2 ph0 = 0.5 * (uPic.zw - uPic.xy);
    vec2 dd = abs(vUv - pc0) - ph0;
    float inArea = 1.0 - smoothstep(-0.0015, 0.0015, max(dd.x, dd.y));
    float ncx = floor(mix(10.0, 56.0, uCb.y));
    float cellPx = 2.0 * ph0.x * uRes.x / ncx;
    vec2 cs = vec2(cellPx) / uRes;
    vec2 org = pc0 - ph0;
    vec2 q = (vUv - org) / cs;
    // Reaction: the pointer pushes the cells aside as it passes, and a click sends a ring out through the grid.
    vec2 dvp = q - (uCbPtr.xy - org) / cs;
    float dpl = length(dvp);
    q -= dvp / max(dpl, 1e-3) * 1.6 * uCbPtr.z * exp(-dpl * dpl / 40.0);
    vec2 dvc = q - (uCbClick - org) / cs;
    float dcl = length(dvc);
    float ringR = uCbPtr.w * 16.0;
    q -= dvc / max(dcl, 1e-3) * 1.4 * exp(-pow(dcl - ringR, 2.0) / 3.0) * exp(-uCbPtr.w * 1.3) * step(uCbPtr.w, 3.0);
    vec2 cid = floor(q);
    float aa = 1.3 / cellPx;
    // the picture's background colour: the average of its four corners, read blurred
    vec3 bg = vec3(0.0); float lodC = 2.0;
    if (uSrcOn > 0.5) {
      vec2 ts = vec2(textureSize(uSrc, 0));
      lodC = max(log2(ts.x / ncx), 0.0);
      vec3 bt[8];
      bt[0] = textureLod(uSrc, vec2(0.04, 0.04), 5.0).rgb; bt[1] = textureLod(uSrc, vec2(0.5, 0.03), 5.0).rgb; bt[2] = textureLod(uSrc, vec2(0.96, 0.04), 5.0).rgb; bt[3] = textureLod(uSrc, vec2(0.03, 0.5), 5.0).rgb;
      bt[4] = textureLod(uSrc, vec2(0.97, 0.5), 5.0).rgb; bt[5] = textureLod(uSrc, vec2(0.04, 0.96), 5.0).rgb; bt[6] = textureLod(uSrc, vec2(0.5, 0.97), 5.0).rgb; bt[7] = textureLod(uSrc, vec2(0.96, 0.96), 5.0).rgb;
      float bestS = 1e9;                                                                           // the border colour most like the others: a dark or odd edge does not pull it
      for (int bi = 0; bi < 8; bi++) { float sd = 0.0; for (int bj = 0; bj < 8; bj++) sd += distance(bt[bi], bt[bj]); if (sd < bestS) { bestS = sd; bg = bt[bi]; } }
    } else {
      bg = 0.25 * (texture(uL4, pc0 + ph0 * vec2(0.9, 0.9)).rgb + texture(uL4, pc0 + ph0 * vec2(-0.9, 0.9)).rgb + texture(uL4, pc0 + ph0 * vec2(0.9, -0.9)).rgb + texture(uL4, pc0 + ph0 * vec2(-0.9, -0.9)).rgb);
    }
    float body = 0.0; float hole = 0.0; float tick = 0.0; float tickGreen = 0.0; float blockCov = 0.0; float blockPrio = -1.0; vec3 blockCol = vec3(0.0);
    for (int ay = -1; ay <= 1; ay++) {
      for (int ax = -1; ax <= 1; ax++) {
        vec2 nc = cid + vec2(float(ax), float(ay));
        vec3 ccol;
        vec4 cd = cbCell(nc, org, cs, 2.0 * ph0, bg, lodC, ccol);
        float h1 = hash(nc + 1.13); float h2 = hash(nc + 7.71); float h3 = hash(nc + 13.37); float h4 = hash(nc + 21.9);
        float h5 = hash(nc + 33.3); float h6 = hash(nc + 45.1); float h7 = hash(nc + 57.7); float h8 = hash(nc + 69.2);
        if (cd.x > 0.5) {
          float r = 0.74 + 0.16 * h2;
          body = max(body, 1.0 - smoothstep(-aa, aa, length(q - nc - 0.5) - r));
          // Clean definition: every cell is read as a tone from the picture and drawn at one fixed size, in a fixed set. The brightest parts are left as paper
          // (highlights), then yellow discs, orange and blue squares step down to the black body, so shapes and light read as bands. A saturated hue of the picture
          // decides the colour first. Where the picture has an edge, a thin tick stands on the cell.
          float lv = pow(clamp(cd.y + cd.z * uCb2.x * 3.0, 0.0, 1.0), 0.65) + (uCb2.y - 0.5) * 0.5;   // the tone, with its local detail pushed up or down and shifted lighter or darker
          float mxc = max(ccol.r, max(ccol.g, ccol.b));
          float hueSat = cd.w / max(mxc, 1e-3);
          float cls = lv < 0.3 ? 0.0 : (lv < 0.5 ? 1.0 : (lv < 0.7 ? 2.0 : (lv < 0.88 ? 3.0 : 4.0)));   // 0 black, 1 blue, 2 orange, 3 yellow, 4 paper
          if (hueSat > mix(1.2, 0.2, uCb2.w) && lv > 0.3) {
            if (ccol.b > ccol.r * 1.1) cls = 1.0;
            else if (ccol.g > ccol.r * 0.62) cls = 3.0;
            else cls = 2.0;
          }
          if (cls > 3.5) hole = max(hole, 1.0 - smoothstep(-aa, aa, length(q - nc - 0.5) - 0.5));
          vec2 bc = nc + 0.5;
          vec2 bd = abs(q - bc);
          if (cls > 0.5 && cls < 3.5) {
            vec3 pc = cls < 1.5 ? vec3(0.36, 0.55, 0.83) : (cls < 2.5 ? vec3(0.91, 0.34, 0.22) : vec3(0.94, 0.78, 0.16));
            float rnd = cls > 2.5 ? max(uCbRound, 0.85) : uCbRound;
            float dist = mix(max(bd.x, bd.y), length(q - bc), rnd) - 0.46;
            float cov = 1.0 - smoothstep(-aa, aa, dist);
            if (cov > 0.0) { blockPrio = 1.0; blockCol = pc; blockCov = max(blockCov, cov); }
          }
          if (uCb2.z > 0.01 && abs(cd.z) > mix(0.35, 0.03, uCb2.z)) {
            float tc = (1.0 - smoothstep(0.045 - aa, 0.045 + aa, abs(q.x - nc.x - 0.5))) * step(nc.y + 0.02, q.y) * step(q.y, nc.y + 0.98);
            if (tc > tick) { tick = tc; tickGreen = 1.0; }
          }
        }
      }
    }
    vec2 fp = floor(gl_FragCoord.xy);
    float gr = uCb.w;
    float fib = hash(floor(fp * vec2(0.5, 0.18)) + 3.1);                                          // short fibres
    float paperN = 1.0 + gr * ((fbm(vUv * uRes / 70.0) - 0.5) * 0.16 + (hash(fp + 0.37) - 0.5) * 0.09 + (fib - 0.5) * 0.05);
    vec3 col = clamp(uCbPaper * paperN, 0.0, 1.0);
    vec3 inkC = vec3(0.125, 0.125, 0.135) * (1.0 + gr * (hash(fp + 11.9) - 0.5) * 0.5);
    col = mix(col, inkC, body * (1.0 - hole));
    vec3 tcol = tickGreen > 0.5 ? vec3(0.36, 0.66, 0.46) : vec3(0.18, 0.18, 0.19);
    col = mix(col, tcol, tick * 0.9);
    vec3 bcol = blockCol * (1.0 + gr * (hash(fp + 5.2) - 0.5) * 0.3 + gr * (fbm(vUv * uRes / 40.0) - 0.5) * 0.12);
    col = mix(col, clamp(bcol, 0.0, 1.0), blockCov);
    res = mix(res, col, uCb.x * inArea);
  }
  // FINISH capillary: the picture drawn only with red veins on a flat field colour. The picture's own light sets the veins: none where it is pale, a net of veins
  // where it is middling, solid red where it is heaviest. Two colours only. It fills the picture's area only.
  if (uVn.x > 0.0 && uSrcOn > 0.5) {
    vec2 pc0 = 0.5 * (uPic.xy + uPic.zw);
    vec2 ph0 = 0.5 * (uPic.zw - uPic.xy);
    vec2 dd = abs(vUv - pc0) - ph0;
    float inArea = 1.0 - smoothstep(-0.0015, 0.0015, max(dd.x, dd.y));
    vec3 lwl = vec3(0.299, 0.587, 0.114);
    vec2 g = srcUv(vUv, pc0, ph0);
    float lum = dot(textureLod(uSrc, g, 1.5).rgb, lwl);
    float lw = dot(textureLod(uSrc, g, 3.5).rgb, lwl);
    float mn = 1.0; float mx = 0.0; float sm = 0.0;
    for (int gx = 0; gx < 6; gx++) {
      for (int gy = 0; gy < 8; gy++) {
        float tv = dot(textureLod(uSrc, vec2((float(gx) + 0.5) / 6.0, (float(gy) + 0.5) / 8.0), 4.0).rgb, lwl);
        mn = min(mn, tv); mx = max(mx, tv); sm += tv;
      }
    }
    float mean = sm / 48.0;
    float rng = max(mx - mn, 0.06);
    float tN = clamp((lum + (lum - lw) * 1.6 - mn) / rng, 0.0, 1.0);                       // the picture's light over its own range, with its local detail lifted
    float dk = uVn.w > 1.5 ? ((mean - mn < 0.5 * rng) ? 1.0 : 0.0) : uVn.w;                // auto: the larger part is background and stays pale
    float w = pow(mix(1.0 - tN, tN, dk), 1.5);
    w = clamp(w + (uVn.z - 0.5) * 0.6, 0.0, 1.0);
    float ncx = mix(3.0, 12.0, uVn.y);
    vec2 pn = (vUv - (pc0 - ph0)) / (2.0 * ph0);
    float asp = (ph0.y * uRes.y) / (ph0.x * uRes.x);
    vec2 wp = pn * vec2(ncx, ncx * asp);
    wp += (vec2(fbm(wp * 0.8), fbm(wp * 0.8 + 7.7)) - 0.5) * 1.1;                          // wobble, so the walls bend like vessels
    // Three nested nets, as in the reference: big cells with thick walls where the picture is darkest, smaller cells with thinner walls where it is lighter, then solid red.
    vec2 F1 = vnWorley(wp);
    vec2 F2 = vnWorley(wp * 2.1 + 11.3);
    vec2 F3 = vnWorley(wp * 4.4 + 23.9);
    float e1 = F1.y - F1.x; float e2 = F2.y - F2.x; float e3 = F3.y - F3.x;
    float a1 = max(fwidth(e1), 1e-3); float a2 = max(fwidth(e2), 1e-3); float a3 = max(fwidth(e3), 1e-3);
    float w1 = 0.62 * smoothstep(0.45, 0.8, w);
    float w2 = 0.3 * smoothstep(0.26, 0.58, w);
    float w3 = 0.13 * smoothstep(0.08, 0.4, w);
    float v1 = (1.0 - smoothstep(w1 - a1, w1 + a1, e1)) * smoothstep(0.0, 0.02, w1);
    float v2 = (1.0 - smoothstep(w2 - a2, w2 + a2, e2)) * smoothstep(0.0, 0.02, w2);
    float v3 = (1.0 - smoothstep(w3 - a3, w3 + a3, e3)) * smoothstep(0.0, 0.01, w3);
    float vein = max(max(v1, v2), max(v3, smoothstep(0.84, 1.0, w)));
    vec3 col = mix(uVnField, uVnVein, vein);
    res = mix(res, col, uVn.x * inArea);
  }
  // FINISH glyph stack: a layer on top of whatever look is showing. Small white marks (bars, slashes, dots, blocks) sit on the subject only, along its edges and
  // highlights, so they trace its shape the way ASCII does, with a soft white glow. The background is left as it is.
  if (uGs.x > 0.0 && uSrcOn > 0.5) {
    vec2 pc0 = 0.5 * (uPic.xy + uPic.zw);
    vec2 ph0 = 0.5 * (uPic.zw - uPic.xy);
    // 3D: the marks ride on the picture. Each screen pixel is traced back to the picture the way the dots are drawn (turn, depth relief, perspective), so the marks
    // turn with the picture when it is dragged or tilted.
    vec2 Pp = (vUv - 0.5) * uRes;
    float gcy = cos(uGs3.x); float gsy = sin(uGs3.x); float gcp = cos(uGs3.y); float gsp = sin(uGs3.y);
    vec2 wv = (Pp - uGs4.yz) / uGs4.x;
    vec2 uvp = vec2(0.5);
    for (int it = 0; it < 5; it++) {
      uvp = vec2(wv.x / (2.0 * uGs4.w) + 0.5, 0.5 - wv.y);
      float zz = (textureLod(uSrc, clamp(uvp, 0.0, 1.0), 2.0).a - 0.5) * uGs3.w;
      vec3 q3 = vec3(wv.x * gcy + zz * gsy, wv.y, -wv.x * gsy + zz * gcy);
      q3 = vec3(q3.x, q3.y * gcp - q3.z * gsp, q3.y * gsp + q3.z * gcp);
      float persp = 1.0 / (1.0 - (q3.z + uGs3.z) * 0.5);
      vec2 fpx = q3.xy * persp * uGs4.x + uGs4.yz;
      wv += (Pp - fpx) / (uGs4.x * persp);
    }
    uvp = vec2(wv.x / (2.0 * uGs4.w) + 0.5, 0.5 - wv.y);
    float inArea = step(0.0, uvp.x) * step(uvp.x, 1.0) * step(0.0, uvp.y) * step(uvp.y, 1.0);
    vec2 gU = uvp;                                                                          // the picture's own frame, y down
    float ncx = mix(24.0, 130.0, uGs.y);
    float asp = 1.0 / (2.0 * uGs4.w);                                                       // the picture's height over its width
    vec2 cellG = vec2(1.0 / ncx, 1.5 / (ncx * asp));
    vec2 ts = vec2(textureSize(uSrc, 0));
    float lodC = max(log2(ts.x / ncx), 0.0);
    vec3 bgc = vnBg();
    vec2 cu = gU / cellG;
    // Reaction: the cursor pushes the marks aside, wakes more marks round it, and a click sends a ring through them.
    vec2 gp = vec2((uCbPtr.x - (pc0.x - ph0.x)) / (2.0 * ph0.x), 1.0 - (uCbPtr.y - (pc0.y - ph0.y)) / (2.0 * ph0.y)) / cellG;
    vec2 gk = vec2((uCbClick.x - (pc0.x - ph0.x)) / (2.0 * ph0.x), 1.0 - (uCbClick.y - (pc0.y - ph0.y)) / (2.0 * ph0.y)) / cellG;
    vec2 dvp = (cu - gp) * vec2(1.0, 1.5);
    float dpl = length(dvp);
    float near = exp(-dpl * dpl / 60.0) * uCbPtr.z;
    cu -= dvp / max(dpl, 1e-3) * vec2(1.0, 0.67) * 1.8 * near;
    vec2 dvc = (cu - gk) * vec2(1.0, 1.5);
    float dcl = length(dvc);
    float ringR = uCbPtr.w * 18.0;
    float ring = exp(-pow(dcl - ringR, 2.0) / 4.0) * exp(-uCbPtr.w * 1.2) * step(uCbPtr.w, 3.5);
    cu -= dvc / max(dcl, 1e-3) * vec2(1.0, 0.67) * 1.6 * ring;
    vec2 cid = floor(cu);
    vec2 lu = fract(cu);
    float aaG = max(fwidth(cu.x), 1e-3);
    float mark = 0.0;
    float glow = 0.0;
    for (int ay = -2; ay <= 2; ay++) {
      for (int ax = -2; ax <= 2; ax++) {
        vec2 nid = cid + vec2(float(ax), float(ay));
        vec2 dn = (nid + 0.5 - gp) * vec2(1.0, 1.5);
        float nearN = exp(-dot(dn, dn) / 60.0) * uCbPtr.z;
        vec4 cd = gsCell(nid, cellG, bgc, lodC, min(uGs.z + 0.6 * nearN, 1.0), uGs.w + 0.4 * nearN, uGs2.x);
        if (cd.x > 0.5) {
          vec2 dv = (vec2(ax, ay) + 0.5 - lu) * vec2(1.0, 1.5);                         // distance to that cell's centre, in cell widths
          glow += exp(-dot(dv, dv) / 1.8);
          if (ax == 0 && ay == 0) mark = gsGlyph(cd.y, lu, aaG);
        }
      }
    }
    vec3 add = uGsCol * (mark * (1.0 + 0.8 * near + 1.2 * ring) + glow * 0.16 * uGs2.y * (1.0 + 2.0 * near + 2.0 * ring));
    res = res + add * uGs.x * inArea;
    res = mix(res, min(res, vec3(1.0)), 1.0);
  }
  // FINISH paper: the light becomes ink on a paper field (dark on light)
  if (uFx2.z > 0.5) {
    float lp = dot(res, vec3(0.299, 0.587, 0.114));
    vec3 paper = uPaper * (0.9 + 0.1 * fbm(vUv * uRes / 3.0));
    vec3 ink = vec3(0.06, 0.06, 0.09) + res * (uMelt2.x > 0.0 ? 0.04 : 0.25);   // with LIME the ink stays black
    ink *= 1.0 - uMelt2.y;   // whites stay white: the dark field is plain black, so the studio canvas shows through and no box is left behind
    float cov = smoothstep(0.0, 0.6, lp);
    cov = mix(cov, 1.0 - cov, uMelt2.y);   // TONES: with 1 the whites stay white and the dark field becomes the ink
    vec3 inked = mix(paper, ink, cov);
    if (uMelt2.x > 0.0) {
      // LIME: ink on paper takes the ramp black, olive, lime, pale green, so the edges and the smear turn lime
      float cl = smoothstep(0.0, 1.0, lp);   // a gradual cover, so soft edges and the smear turn lime and only solid ink stays black
      cl = mix(cl, 1.0 - cl, uMelt2.y);
      vec3 lc = mix(paper, vec3(0.78, 0.89, 0.64), smoothstep(0.04, 0.22, cl));
      lc = mix(lc, vec3(0.69, 0.83, 0.09), smoothstep(0.2, 0.45, cl));
      lc = mix(lc, vec3(0.38, 0.45, 0.11), smoothstep(0.45, 0.75, cl));
      lc = mix(lc, vec3(0.05, 0.06, 0.05) * (1.0 - uMelt2.y), smoothstep(0.78, 0.97, cl));
      inked = mix(inked, lc, uMelt2.x * mix(0.75, 1.0, meltK));   // the lime is strongest in the melt and gentle elsewhere
    }
    float cover = max(coverD, smoothstep(0.12, 0.3, lp));   // wherever the melt carries the picture, the paper follows
    float inPic = uMelt2.x > 0.0 ? mix(cover, inPicS, uMelt2.w) : 1.0;   // with LIME the paper covers the picture only, never the studio canvas
    res = mix(res, inked, uFx2.w * inPic);
  }
  if (uStack.x > 0.5) {
    vec2 px = vUv * uRes;
    int n = int(uStack.y + 0.5);
    float m = 0.0;
    float sc = max(1.0, uRes.y / 540.0);
    for (int k = 0; k < 16; k++) {
      if (k >= n) break;
      vec2 a = stackPt(k, t) * uRes;
      vec2 b = stackPt((k + 1) % n, t) * uRes;
      vec2 c = stackPt((k + 3) % n, t) * uRes;
      float lw = uStack.z * sc;
      m = max(m, 1.0 - smoothstep(lw - 0.5, lw + 0.5, sdSeg(px, a, b)));
      m = max(m, 0.55 * (1.0 - smoothstep(lw - 0.5, lw + 0.5, sdSeg(px, a, c))));
      vec2 dd = abs(px - a);
      m = max(m, 1.0 - smoothstep(4.0 * sc, 5.0 * sc, max(dd.x, dd.y)));
      if (uStack.w > 0.5) {
        vec2 lc = px - (a + vec2(9.0, -7.0) * sc);
        vec2 tc = vec2(lc.x / sc, -lc.y / sc);
        if (tc.x >= 0.0 && tc.x < 88.0 && tc.y >= 0.0 && tc.y < 24.0) {
          float tx = texture(uWords, vec2(tc.x / 192.0, (float(k) * 32.0 + tc.y + 4.0) / 512.0)).r;
          res = mix(res, uStackCol, 1.0);
          res = mix(res, vec3(0.0), tx);
        }
      }
    }
    res = mix(res, uStackCol, m);
  }
  // FINISH grade: after everything that makes the picture, before the grain and the corners
  if (uLut.x > 0.5) res = mix(res, lutApply(res, uLut.y), uLut.z);
  // FINISH red light: mid and dark tones on the side facing the light turn red; highlights and the black field stay
  if (uRed.x > 0.5) {
    vec2 d = vec2(cos(uRed.y), sin(uRed.y));
    vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    float t = dot(p, d) / max(uRedSz.x, 0.05);
    float side = mix(0.4, 1.0, smoothstep(-0.25, 0.85, t));          // the light side gets more, the far side still gets some
    float lum = dot(res, vec3(0.299, 0.587, 0.114));
    float bl = dot(texture(uL2, vUv).rgb, vec3(0.299, 0.587, 0.114)); // blurred brightness: the broad shadows, not the dots
    // grey stone: smooth mid greys from the blurred picture, a little of the dot texture on top, tops capped below white
    float bw = dot(texture(uL3, vUv).rgb, vec3(0.299, 0.587, 0.114));   // wider blur: the overall light
    float b1 = dot(texture(uL1, vUv).rgb, vec3(0.299, 0.587, 0.114));                // finer blur: keeps the folds sharp
    float bs = mix(b1, bw, 0.5);                                                      // the wide blur carries the ramp
    float gs = mix(0.06, 0.78, pow(clamp(bs, 0.0, 1.0), 1.15)) + (b1 - bw) * 0.5 + (lum - b1) * 0.05;   // a wide dark-to-light ramp, a little form shading, almost no dot speckle
    res = mix(res, vec3(clamp(gs, 0.02, 0.84)), uRedSz.z * smoothstep(0.01, 0.06, bl));
    lum = dot(res, vec3(0.299, 0.587, 0.114));
    float cut = mix(0.25, 0.75, uRedSz.y);
    float shade = 1.0 - smoothstep(cut - 0.2, cut + 0.15, mix(bl, lum, 0.3));
    float body = smoothstep(0.02, 0.12, lum);
    float keep = 1.0 - smoothstep(0.7, 1.0, lum);
    float k = mix(0.55, 1.0, smoothstep(0.1, 0.6, lum));
    res = mix(res, uRedCol * k, smoothstep(0.0, 0.6, side * shade * body * keep * uRed.z));
  }
  // FINISH glitter: sparse 2 px specks that twinkle, only on the lit parts
  if (uSpk.x > 0.5) {
    float r = hash(floor(vUv * uRes / 2.0) * 1.37 + 11.0);
    float lit = smoothstep(0.1, 0.5, dot(res, vec3(0.299, 0.587, 0.114)));
    float twinkle = 0.6 + 0.4 * sin(uSig.y * 3.0 + r * 40.0);
    res += vec3(1.0, 0.92, 0.7) * step(1.0 - 0.024 * uSpk.z, r) * lit * twinkle * uSpk.y;
  }
  if (uGrain.x > 0.5) {
    float cell = mix(1.0, 4.0, uGrain.z);
    vec2 gc = floor(vUv * uRes / cell);
    float n = uBlue > 0.5 ? texelFetch(uNoise, ivec2(mod(gc + vec2(tq * 37.0, tq * 17.0), 64.0)), 0).r : hash(gc + tq * 1.37);
    float l = dot(res, vec3(0.299, 0.587, 0.114));
    float w = 0.4 + 0.6 * (1.0 - abs(l - 0.5) * 2.0);
    res += (n - 0.5) * uGrain.y * 0.55 * w * subj;   // the grain stays on the subject when the duo is subject-only
  }
  if (uFx1.z > 0.5) res *= 1.0 - uFx1.w * smoothstep(uFx2.x, uFx2.x + 0.45, length(vUv - 0.5) * 1.4142);
  // BITMAP: the last layer, over the finished picture. Mode 0 passes it through.
  res = bitmapStage(res, gl_FragCoord.xy, uRes, uScene, uBit, uBit2);
  // RULE: no effect ever touches the studio canvas. The BACKGROUND section owns it. Outside the picture's box only dots that left it take the effect.
  float inArea = step(uPic.x, vUv.x) * step(vUv.x, uPic.z) * step(uPic.y, vUv.y) * step(vUv.y, uPic.w);
  vec3 plain = texture(uScene, vUv).rgb;
  float dots = smoothstep(0.015, 0.05, max(plain.r, max(plain.g, plain.b)));   // dots that left the box still get the effect
  res = mix(plain, res, max(inArea, dots));
  o = vec4(clamp(res, 0.0, 1.0), 1.0);
}`;

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
  return sh;
}

function link(gl: WebGL2RenderingContext, frag: string): WebGLProgram {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
  return p;
}

export class Post {
  private scene: Target | null = null;
  private levels: Target[] = [];
  private pre: WebGLProgram;
  private down: WebGLProgram;
  private compose: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private words: WebGLTexture | null = null;
  private hdrWanted = false;
  private hdrFailed = false;
  private half = false;                          // the scene is really 16-bit
  private lut: WebGLTexture | null = null;       // loaded on first use
  private noise: WebGLTexture | null = null;
  private loading = new Set<string>();
  private up: WebGLProgram;
  private blur: WebGLProgram;
  private dof: WebGLProgram;
  private depthT: Target | null = null;   // half-size depth of the dots, drawn by the engine while depth of field is on
  private depthFilled = false;
  private streak: WebGLProgram;
  private extra = new Map<string, Target>(); // soft1, soft2, tent3, tent2, tent1, streak: made only while their pass is on
  private black: WebGLTexture | null = null;  // stands in on the units of passes that are off

  constructor(private gl: WebGL2RenderingContext) {
    this.pre = link(gl, FRAG_PREFILTER);
    this.down = link(gl, FRAG_DOWN);
    this.compose = link(gl, FRAG_COMPOSE);
    this.up = link(gl, FRAG_UP);
    this.blur = link(gl, FRAG_BLUR);
    this.dof = link(gl, FRAG_DOF);
    this.streak = link(gl, FRAG_STREAK);
    this.vao = gl.createVertexArray()!;
  }

  private live: Target | null = null;

  /** The picture's part of the scene, upright as a photo is uploaded (first row on top), with mipmaps. */
  private liveSource(): WebGLTexture {
    const gl = this.gl;
    const sc = this.scene!;
    const [x0, y0, x1, y1] = this.picRect;
    const w = 512;
    const h = Math.max(1, Math.round((w * (y1 - y0) * sc.h) / ((x1 - x0) * sc.w)));
    if (!this.live || this.live.h !== h) {
      if (this.live) this.free(this.live);
      this.live = this.target(w, h);
      gl.bindTexture(gl.TEXTURE_2D, this.live.tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    const t = this.live;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sc.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fbo);
    gl.blitFramebuffer(Math.round(x0 * sc.w), Math.round(y0 * sc.h), Math.round(x1 * sc.w), Math.round(y1 * sc.h), 0, h, w, 0, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    // alpha is the picture's depth in the still source: none here, or every empty place counts as subject
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.colorMask(false, false, false, true);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t.tex;
  }

  private target(w: number, h: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const half = this.hdrWanted && !this.hdrFailed && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (half && !ok) {   // this device cannot draw into 16-bit: fall back to 8-bit for good
      this.hdrFailed = true;
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      return this.target(w, h);
    }
    this.half = half;
    return { tex, fbo, w, h };
  }

  private freeExtra(keep?: Set<string>): void {
    this.extra.forEach((t, k) => {
      if (keep?.has(k)) return;
      this.free(t);
      this.extra.delete(k);
    });
  }

  /** A target the size of `like`, kept between frames while its pass is on. */
  private ex(key: string, like: Target): Target {
    let t = this.extra.get(key);
    if (!t) {
      t = this.target(like.w, like.h);
      this.extra.set(key, t);
    }
    return t;
  }

  private free(t: Target | null): void {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fbo);
  }

  /** Make the targets for this canvas size (the scene, then four copies at 1/2, 1/4, 1/8, 1/16). */
  private ensure(w: number, h: number, hdr: boolean): void {
    if (this.scene && this.scene.w === w && this.scene.h === h && this.hdrWanted === hdr) return;
    this.hdrWanted = hdr;
    this.free(this.scene);
    this.levels.forEach((l) => this.free(l));
    this.freeExtra();
    this.scene = this.target(w, h);
    this.levels = [];
    for (let k = 1; k <= 4; k++) {
      this.levels.push(this.target(Math.max(1, w >> k), Math.max(1, h >> k)));
    }
  }

  /** True when the scene and glow chain are really 16-bit (the device allows it and the 16-bit option is on). */
  get hdrActive(): boolean {
    return this.half;
  }

  /** Loads a PNG into a texture on `unit`, once. Until it arrives the effect that needs it is skipped. */
  private load(url: string, unit: number, nearest: boolean, set: (t: WebGLTexture) => void): void {
    if (this.loading.has(url)) return;
    this.loading.add(url);   // a failed load is not retried every frame
    const img = new Image();
    img.onload = () => {
      const gl = this.gl;
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);   // the values are data, not a picture
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
      const f = nearest ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      set(t);
    };
    img.src = url;
  }

  private blackTex(): WebGLTexture {
    if (!this.black) {
      const gl = this.gl;
      this.black = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.black);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    return this.black;
  }

  /** The word tags of GRAPHIC STACK: 16 words drawn once into a 192 x 512 texture, white on black, 32 px per row. */
  private ensureWords(): void {
    if (this.words) return;
    const gl = this.gl;
    const cv = document.createElement('canvas');
    cv.width = 192;
    cv.height = 512;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 192, 512);
    ctx.fillStyle = '#fff';
    ctx.font = "bold 16px 'Martian Mono', monospace";
    ctx.textBaseline = 'middle';
    const words = ['SIGNAL', 'DEPTH', 'NULL', 'FORM', 'VOID', 'PIXEL', 'DRIFT', 'EDGE', 'LOOP', 'TRACE', 'FIELD', 'NOISE', 'MOTION', 'GRID', 'LIGHT', 'WAVE'];
    words.forEach((w, k) => ctx.fillText(w, 6, k * 32 + 16));
    this.words = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE9);
    gl.bindTexture(gl.TEXTURE_2D, this.words);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Depth of field: from here the dots are drawn again into the half-size depth target (biggest depth wins). Call endDepth() after. */
  beginDepth(w: number, h: number): void {
    const gl = this.gl;
    const dw = Math.max(1, w >> 1), dh = Math.max(1, h >> 1);
    if (this.depthT && (this.depthT.w !== dw || this.depthT.h !== dh)) {
      this.free(this.depthT);
      this.depthT = null;
    }
    this.depthT ??= this.target(dw, dh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.depthT.fbo);
    gl.viewport(0, 0, dw, dh);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.depthFilled = true;
  }

  /** Depth of field is off: give the depth target back. The engine calls this every frame, so it works even when no post effect runs. */
  dropDepth(): void {
    if (!this.depthT) return;
    this.free(this.depthT);
    this.depthT = null;
  }

  /** Back to drawing into the scene, with the normal screen blend. */
  endDepth(w: number, h: number): void {
    const gl = this.gl;
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene!.fbo);
    gl.viewport(0, 0, w, h);
  }

  /** From here the scene is drawn into the scene texture. */
  begin(w: number, h: number, hdr = false): void {
    this.ensure(w, h, hdr);
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene!.fbo);
    gl.viewport(0, 0, w, h);
  }

  /** Back to the canvas: bright copy, the shrinking chain, and the composite over the scene. */
  /** Where the picture sits on the canvas (0..1, y up) and how fully it fills its frame (0 a cut-out subject, 1 a full photo). Set by the engine each frame. */
  picRect: [number, number, number, number] = [0, 0, 1, 1];
  picFull = 0;
  srcTex: WebGLTexture | null = null;
  view3: [number, number, number, number, number, number, number, number] = [0, 0, 0, 0, 1, 0, 0, 0.5];   // yaw, pitch, dolly, depth relief, scale, offset x, offset y, half picture width
  ptrUv: [number, number] = [0.5, 0.5];
  ptrOn = 0;
  clickUv: [number, number] = [0.5, 0.5];
  clickAge = 99;

  end(p: PostParams, w: number, h: number, time: number, beat: number): void {
    const gl = this.gl;
    let scene = this.scene!;   // later passes read this: the blurred picture when blur or depth of field is on
    const scene0 = scene;
    const [l1, l2, l3, l4] = this.levels;
    const blurOn = p.blurMode > 0 && p.blurAmount > 0;
    const dofLive = p.dofOn && this.depthFilled && !!this.depthT;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vao);

    const pass = (prog: WebGLProgram, src: Target, dst: Target | null, thr?: number, more?: () => void) => {
      gl.useProgram(prog);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fbo : null);
      gl.viewport(0, 0, dst ? dst.w : w, dst ? dst.h : h);
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform1i(gl.getUniformLocation(prog, 'uTex'), 7);
      gl.uniform2f(gl.getUniformLocation(prog, 'uTexel'), 1 / src.w, 1 / src.h);
      if (thr !== undefined) gl.uniform1f(gl.getUniformLocation(prog, 'uThr'), thr);
      more?.();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // Blur, then depth of field, on the scene before any glow is made from it
    if (blurOn) {
      const bt = this.ex('blur', scene0);
      pass(this.blur, scene, bt, undefined, () => {
        gl.uniform4f(gl.getUniformLocation(this.blur, 'uP'), p.blurMode, p.blurAmount, (p.blurAngle * Math.PI) / 180, w / h);
        gl.uniform2f(gl.getUniformLocation(this.blur, 'uQ'), 1 - p.tiltY, p.tiltBand);   // the target's y runs up, the panel's runs down
      });
      scene = bt;
    }
    if (dofLive) {
      const dt = this.ex('dof', scene0);
      const dep = this.depthT!;
      pass(this.dof, scene, dt, undefined, () => {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, dep.tex);
        gl.uniform1i(gl.getUniformLocation(this.dof, 'uDepth'), 3);
        gl.uniform4f(gl.getUniformLocation(this.dof, 'uP'), p.dofFocus, p.dofAmount, w / h, 0);
        gl.uniform2f(gl.getUniformLocation(this.dof, 'uDT'), 1 / dep.w, 1 / dep.h);
      });
      scene = dt;
    }
    pass(this.pre, scene, l1, p.threshold);
    pass(this.down, l1, l2);
    pass(this.down, l2, l3);
    pass(this.down, l3, l4);

    // FINISH passes with their own targets: made while the pass is on, freed when it goes off
    const tentOn = p.tentOn && p.bloomOn;
    const keep = new Set<string>();
    if (p.softOn || p.meltAmount > 0) ['soft1', 'soft2'].forEach((k) => keep.add(k));   // POINT MELT blurs the softened copy
    if (tentOn) ['tent3', 'tent2', 'tent1'].forEach((k) => keep.add(k));
    if (p.streakOn) keep.add('streak');
    if (blurOn) keep.add('blur');
    if (dofLive) keep.add('dof');
    this.freeExtra(keep);
    let soft1: Target | null = null, soft2: Target | null = null, tent1: Target | null = null, streak: Target | null = null;
    if (p.softOn || p.meltAmount > 0) {
      soft1 = this.ex('soft1', l1);
      soft2 = this.ex('soft2', l2);
      pass(this.down, scene, soft1);   // not thresholded: the whole picture, softened
      pass(this.down, soft1, soft2);
    }
    if (tentOn) {
      const r = p.bloomRadius;
      const t3 = this.ex('tent3', l3), t2 = this.ex('tent2', l2);
      tent1 = this.ex('tent1', l1);
      const up = (src: Target, base: Target, dst: Target, wu: number, wb: number) =>
        pass(this.up, src, dst, undefined, () => {
          gl.activeTexture(gl.TEXTURE6);
          gl.bindTexture(gl.TEXTURE_2D, base.tex);
          gl.uniform1i(gl.getUniformLocation(this.up, 'uBase'), 6);
          gl.uniform2f(gl.getUniformLocation(this.up, 'uW'), wu, wb);
        });
      up(l4, l3, t3, 1, r * 1.3);   // the weights match the plain bloom's mix of levels
      up(t3, l2, t2, 0.5, 0.7);
      up(t2, l1, tent1, 0.5, 1 - r);
    }
    if (p.streakOn) {
      streak = this.ex('streak', l2);
      pass(this.streak, l2, streak, undefined, () => {
        gl.uniform1f(gl.getUniformLocation(this.streak, 'uLen'), p.streakLength);
        gl.uniform1f(gl.getUniformLocation(this.streak, 'uAng'), (p.streakAngle * Math.PI) / 180);
        gl.uniform1f(gl.getUniformLocation(this.streak, 'uRand'), p.streakRandom);
      });
    }

    // LINE HALFTONE, BLOCK MOSAIC and CAPILLARY redraw the picture from a source: this frame's particles, so they move
    // and turn like the dots. Made before the textures are bound.
    const live = this.srcTex && (p.lhAmount > 0 || p.cbAmount > 0 || p.vnAmount > 0) ? this.liveSource() : null;
    gl.useProgram(this.compose);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    const unit = (name: string, t: Target, u: number) => {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.uniform1i(gl.getUniformLocation(this.compose, name), u);
    };
    unit('uScene', scene, 4);
    unit('uL1', l1, 5);
    unit('uL2', l2, 6);
    unit('uL3', l3, 7);
    unit('uL4', l4, 8);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uBloom'), p.bloomOn ? 1 : 0, p.bloomAmount, p.bloomRadius);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uHalo'), p.haloOn ? 1 : 0, p.haloAmount, p.haloSize);
    gl.uniform2f(gl.getUniformLocation(this.compose, 'uGPat'), p.glowPat, p.glowPatAmt);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uTint'), p.haloTint[0], p.haloTint[1], p.haloTint[2]);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uVhs'), p.vhsOn ? 1 : 0, p.vhsAmount, p.vhsNoise, time);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uGl'), p.glitchOn ? 1 : 0, p.glitchAmount, p.glitchRate, p.glitchBeat ? 1 : 0);
    gl.uniform2f(gl.getUniformLocation(this.compose, 'uSig'), beat, time);
    gl.uniform2f(gl.getUniformLocation(this.compose, 'uRes'), w, h);
    const u3 = (name: string, a: number, b: number, c: number) => gl.uniform3f(gl.getUniformLocation(this.compose, name), a, b, c);
    u3('uGrain', p.grainOn ? 1 : 0, p.grainAmount, p.grainSize);
    u3('uHolo', p.holoOn ? 1 : 0, p.holoAmount, p.holoSpeed);
    u3('uDuo', p.duoOn ? 1 : 0, p.duoAmount, 0);
    u3('uDuoA', p.duoShadow[0], p.duoShadow[1], p.duoShadow[2]);
    u3('uDuoB', p.duoLight[0], p.duoLight[1], p.duoLight[2]);
    u3('uCloud', p.cloudOn ? 1 : 0, p.cloudAmount, p.cloudScale);
    u3('uCloudT', p.cloudTint[0], p.cloudTint[1], p.cloudTint[2]);
    u3('uMesh', p.meshOn ? 1 : 0, p.meshAmount, p.meshPalette);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uStack'), p.stackOn ? 1 : 0, p.stackCount, p.stackWidth, p.stackWords ? 1 : 0);
    u3('uStackCol', p.stackColour[0], p.stackColour[1], p.stackColour[2]);
    const slot = (name: string, t: Target | null, u: number) => {   // an idle pass gets a black pixel, never a stale texture
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, t ? t.tex : this.blackTex());
      gl.uniform1i(gl.getUniformLocation(this.compose, name), u);
    };
    slot('uSoft1', soft1, 10);
    slot('uSoft2', soft2, 11);
    slot('uBU', tent1, 12);
    slot('uStreak', streak, 13);
    if (p.lutOn && !this.lut) this.load('/luts/grades.png', 14, false, (t) => (this.lut = t));
    const blue = p.blueGrain && p.grainOn;
    if (blue && !this.noise) this.load('/noise/blue64.png', 15, true, (t) => (this.noise = t));
    const bind = (name: string, t: WebGLTexture | null, u: number) => {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, t ?? this.blackTex());
      gl.uniform1i(gl.getUniformLocation(this.compose, name), u);
    };
    bind('uLutTex', this.lut, 14);
    bind('uNoise', this.noise, 15);
    bind('uSrc', live ?? this.srcTex, 2);
    gl.uniform1f(gl.getUniformLocation(this.compose, 'uSrcOn'), this.srcTex && (p.lhAmount > 0 || p.cbAmount > 0 || p.vnAmount > 0 || p.gsAmount > 0) ? 1 : 0);
    u3('uLut', p.lutOn && this.lut ? 1 : 0, p.lutId, p.lutAmount);
    u3('uSpk', p.glitterOn ? 1 : 0, p.glitterAmount, p.glitterDensity);
    u3('uRed', p.redLightOn ? 1 : 0, p.redAngle * Math.PI / 180, p.redAmount);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uRedCol'), p.redColour[0], p.redColour[1], p.redColour[2]);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uRedSz'), 0.1 + 0.7 * p.redSize, p.redShadow, p.redGrey);
    gl.uniform1f(gl.getUniformLocation(this.compose, 'uBlue'), blue && this.noise ? 1 : 0);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uFx3'), p.softOn ? 1 : 0, p.softAmount, p.streakOn ? 1 : 0, p.streakAmount);
    gl.uniform1f(gl.getUniformLocation(this.compose, 'uTent'), tentOn ? 1 : 0);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uFx1'), p.caOn ? 1 : 0, p.caAmount, p.vignetteOn ? 1 : 0, p.vignetteAmount);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uFx2'), p.vignetteSize, p.mixMode, p.paperOn ? 1 : 0, p.paperAmount);
    u3('uPaper', p.paperTint[0], p.paperTint[1], p.paperTint[2]);
    gl.uniform1f(gl.getUniformLocation(this.compose, 'uDuoSub'), p.duoSubject);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uLh'), p.lhAmount, p.lhPitch, p.lhHair, p.lhTone);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uLhG'), p.lhGrain, 0, 0, 0);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uLhPaper'), p.lhPaper[0], p.lhPaper[1], p.lhPaper[2]);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uLhInk'), p.lhInk[0], p.lhInk[1], p.lhInk[2]);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uCb'), p.cbAmount, p.cbCells, p.cbBlocks, p.cbGrain);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uVn'), p.vnAmount, p.vnScale, p.vnReach, p.vnTone);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uVnField'), p.vnField[0], p.vnField[1], p.vnField[2]);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uVnVein'), p.vnVein[0], p.vnVein[1], p.vnVein[2]);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uGs'), p.gsAmount, p.gsCells, p.gsDensity, p.gsDetail);
    gl.uniform2f(gl.getUniformLocation(this.compose, 'uGs2'), p.gsSpread, p.gsGlow);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uGs3'), this.view3[0], this.view3[1], this.view3[2], this.view3[3]);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uGs4'), this.view3[4], this.view3[5], this.view3[6], this.view3[7]);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uGsCol'), p.gsColour[0], p.gsColour[1], p.gsColour[2]);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uCb2'), p.cbDetail, p.cbLight, p.cbEdge, p.cbHue);
    gl.uniform1f(gl.getUniformLocation(this.compose, 'uCbRound'), p.cbRound);
    gl.uniform3f(gl.getUniformLocation(this.compose, 'uCbPaper'), p.cbPaper[0], p.cbPaper[1], p.cbPaper[2]);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uMelt'), p.meltAmount, meltFrontAt(p.meltFront, p.meltSweep, performance.now()), p.meltSoft, p.meltSize);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uMelt2'), p.limeAmount, meltTonesFor(p.meltTones, this.picFull), p.meltDetail, p.meltField);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uCbPtr'), this.ptrUv[0], this.ptrUv[1], this.ptrOn, this.clickAge);
    gl.uniform2f(gl.getUniformLocation(this.compose, 'uCbClick'), this.clickUv[0], this.clickUv[1]);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uCon'), p.contourAmount, p.contourScale, p.contourWarp, p.contourThick);
    gl.uniform1f(gl.getUniformLocation(this.compose, 'uConLv'), p.contourLevels);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uPic'), this.picRect[0], this.picRect[1], this.picRect[2], this.picRect[3]);
    gl.uniform1f(gl.getUniformLocation(this.compose, 'uPicFull'), this.picFull);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uBit'), p.bitMode, p.bitAmount, p.bitCell, p.bitLevel);
    gl.uniform4f(gl.getUniformLocation(this.compose, 'uBit2'), p.bitRamp, p.bitMid, p.bitDither, p.bitSize);
    if (p.stackOn && p.stackWords) {
      this.ensureWords();
      gl.activeTexture(gl.TEXTURE9);
      gl.bindTexture(gl.TEXTURE_2D, this.words!);
      gl.uniform1i(gl.getUniformLocation(this.compose, 'uWords'), 9);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.depthFilled = false;
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.activeTexture(gl.TEXTURE0);
  }

  dispose(): void {
    if (this.words) this.gl.deleteTexture(this.words);
    if (this.black) this.gl.deleteTexture(this.black);
    if (this.lut) this.gl.deleteTexture(this.lut);
    if (this.noise) this.gl.deleteTexture(this.noise);
    this.freeExtra();
    this.free(this.depthT);
    this.depthT = null;
    this.free(this.scene);
    this.levels.forEach((l) => this.free(l));
    this.scene = null;
    this.levels = [];
  }
}
