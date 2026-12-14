// src/lite/shaders.ts
// Stateless particle motion. Nothing is simulated: every particle's position is a pure function of
// (home, light, hash(id), time), so there are no framebuffers, no ping-pong and no per-frame uploads.
// The scan bands come from the studio's own GLSL (src/shaders/lifecycle.ts), so both builds agree.
import { LIFECYCLE_GLSL } from '../shaders/lifecycle';

const VERSION = `#version 300 es
precision highp float;
precision highp int;
`;

const DECLS = `
layout(location = 0) in vec3 aHome;   // world x, y (height = 1), z depth -0.5..0.5
layout(location = 1) in vec4 aMeta;   // rgb colour, a = density gain / 5 (undoes importance-sampling bias)
layout(location = 2) in vec3 aHome2;  // MORPH: the arriving picture's home (same particle index)
layout(location = 3) in vec4 aMeta2;  // MORPH: the arriving picture's colour

uniform vec2 uView;       // drawing buffer size, px
uniform float uScale;     // px per world unit
uniform vec2 uOffset;     // px, picture centre relative to canvas centre (y up)
uniform float uTime;
uniform float uDrift;     // FLOW: 0..1
uniform float uDepth;     // RELIEF: 0..1
uniform float uSpeed;     // 1 = default
uniform vec2 uDir;        // drift direction (unit) * strength factor
uniform float uLean;      // -1..1 which side of the picture the streamers come from
uniform float uHalfW;     // half the picture width in world units
uniform float uRandom;    // 0..1 randomness of the path (direction and distance per particle)
uniform float uTrailSize; // dot size of drifting particles, multiplier of the picture dot
uniform float uTrailAngle; // radians, trail direction turned away from the drift path
uniform float uPSat;      // particle saturation, 1 = as sampled
uniform vec2 uLook;       // PAN: cursor tilt, already scaled by the pan amount and style
uniform vec2 uSway;       // idle camera sway, not affected by PAN
uniform vec2 uPtr;        // pointer in world units
uniform float uPtrOn;     // TRACK on and the cursor is over the stage
uniform vec2 uPtrVel;     // pointer velocity, world units per second (clamped on the CPU)
uniform float uHover;     // 0 gentle push, 1 strong push + follow, 2 swirl, 3 pull, 4 ripple, 5 scatter
uniform vec4 uBurst;      // click burst: x, y (world), age (s), amplitude (0 when done)
uniform float uCover;     // expected dots per pixel over the subject
uniform float uPointPx;
uniform float uBright;
uniform float uTrailLen;
uniform float uTrailGain;
uniform float uTrailAmount; // 0..1 share of streaks kept
uniform float uTrailDetail; // 0 soft glow .. 1 crisp taper
uniform vec3 uLightCol;
uniform float uLightOn;
uniform float uScanOn;
uniform float uScan;        // 0..1 position of the band
uniform float uScanMode;    // 0 SWEEP, 1 RING, 2 RADAR, 3 LINES, 4 DEPTH
uniform vec2 uScanCenter;   // where the user last clicked
uniform float uZScale;
uniform float uOpacity;     // picture only, trails are not dimmed
uniform float uMorph;       // 0..1 progress of the morph into the next picture
uniform float uRole;        // 0 normal, 3 morphing
uniform float uDolly;       // 3D: move through the picture (camera distance)
uniform float uLoop;        // export loop length in s, 0 = not looping
uniform float uTrailFade;   // 0..1 trails fade in while a new picture morphs in
uniform float uLineW;      // trail width in px: 1 = plain GL lines, wider = quads (export at a larger size)
uniform float uEmitW[9];   // EMITTERS: how much each region of the picture sheds (3 x 3, top left first)
uniform vec4 uEmitX;       // EMITTERS: spots, scatter, length variety, turn
uniform float uEmitOn;
uniform sampler2D uImg;     // the picture on screen: rgb colour, a = depth (cell looks and the PULSE scan)
uniform sampler2D uImg2;    // the picture arriving (cell looks)
uniform vec2 uTexSize;      // picture texture size, px
uniform float uHasImg;      // 1 when uImg holds a picture
uniform float uChrome;      // METAL filter on the dots: 1 on, 0 off
uniform float uChromeBevel; // CHROME: 0..1 how steep the edges bevel
uniform float uChromeShine; // CHROME: 0..1 strength of the highlights
uniform float uChromeHue;   // CHROME: hue turn, radians
uniform float uChromeDepth; // CHROME: 0..1 how much the depth shapes the surface
uniform float uPrism;       // PRISMATIC filter on the dots: 1 on, 0 off
uniform float uPrismLen;    // PRISMATIC: 0..1 reach of the streaks
uniform float uPrismSpread; // PRISMATIC: 0..1 how far the rainbow stretches
uniform float uPrismGlow;   // PRISMATIC: 0..1 strength of the light
uniform float uPrismThr;    // PRISMATIC: 0..1 brightness where the light starts
uniform float uAura;        // AURA filter on the dots: 1 on, 0 off
uniform float uAuraGlow;    // AURA: 0..1 strength of the glow
uniform float uAuraReach;   // AURA: 0..1 how far the glow reaches
uniform float uAuraCore;    // AURA: 0..1 how far the bright parts turn white
uniform float uAuraTint;    // AURA: 0..1 white (0) to ice blue (1)
uniform float uEcstasy;     // ECSTASY filter on the dots: 1 on, 0 off
uniform float uEcsTint;     // ECSTASY: 0..1 the picture's colour (0) to blue resin (1)
uniform float uEcsDepth;    // ECSTASY: 0..1 how far the navy shadows reach
uniform float uEcsGlow;     // ECSTASY: 0..1 light from within the body
uniform float uEcsCore;     // ECSTASY: 0..1 how far the lit parts turn pale
uniform float uBlight;      // BLIGHT filter on the dots: 1 on, 0 off
uniform float uBlSpread;    // BLIGHT: 0..1 how far the grey haze bleeds out
uniform float uBlGrain;     // BLIGHT: 0..1 speckle and ragged edge
uniform float uBlInk;       // BLIGHT: 0..1 how far the black ink reaches
uniform float uBlHaze;      // BLIGHT: 0..1 strength of the grey wash
uniform float uRedmet;      // REDMET filter on the dots: 1 on, 0 off
uniform float uRmHeat;      // REDMET: 0..1 how far the picture takes the red sky
uniform float uRmRim;       // REDMET: 0..1 white rim highlights on edges
uniform float uRmBevel;     // REDMET: 0..1 how far the slopes tilt the surface
uniform float uC2On;        // CHROMA 2 filter on the dots: 1 on, 0 off
uniform float uC2Rim;       // CHROMA 2: 0..1 white edge light
uniform float uC2Spec;      // CHROMA 2: 0..1 how strongly the blue, orange and red colour the slab
uniform float uC2Bevel;     // CHROMA 2: 0..1 how far the slopes tilt the surface
uniform float uConv;        // CONVULSIONS filter on the dots: 1 on, 0 off
uniform float uCvLine;      // CONVULSIONS: 0..1 weight of the contour lines
uniform float uCvHatch;     // CONVULSIONS: 0..1 strength of the hatch strokes
uniform float uCvJitter;    // CONVULSIONS: 0..1 wobble in the strokes
uniform float uSoftword;    // SOFTWORD filter on the dots: 1 on, 0 off
uniform float uSwGlow;      // SOFTWORD: 0..1 glow around each character
uniform float uLined;         // LINED filter on the dots: 1 on, 0 off
uniform float uLinedCount;    // LINED: lines across the picture height
uniform float uLinedWeight;   // LINED: 0..1 how wide the lines grow where the picture is bright
uniform float uLinedContrast; // LINED: 0..1 how much the brightness stretches the line width
uniform float uBlood;         // BLOOD SHADOW filter on the dots: 1 on, 0 off
uniform float uBloodShift;    // BLOOD SHADOW: 0..1 how far the red plate sits off register
uniform float uBloodBleed;    // BLOOD SHADOW: 0..1 how far the red reaches into the mid tones
uniform float uBloodGrain;    // BLOOD SHADOW: 0..1 ink grain and ragged plate edges
uniform float uShake;         // SHAKE-MASK filter on the dots: 1 on, 0 off
uniform float uShSmear;       // SHAKE-MASK: 0..1 how far the photo is smeared sideways
uniform float uShCover;       // SHAKE-MASK: 0..1 how much of the picture the letters cover
uniform float uShPatch;       // SHAKE-MASK: 0..1 scattered letters (low) to large patches (high)
uniform float uAr;            // ARANCIA filter on the dots: 1 on, 0 off
uniform float uArPores;       // ARANCIA: 0..1 depth of the dimpled pores
uniform float uArWeb;         // ARANCIA: 0..1 how much pale pith web crosses the pulp
uniform float uArGloss;       // ARANCIA: 0..1 soft wet highlights
uniform float uRock;          // ROCK filter on the dots: 1 on, 0 off
uniform float uRkCracks;      // ROCK: 0..1 how much of the stone is cracked
uniform float uRkGrain;       // ROCK: 0..1 fine light grain on the faces
uniform float uRkWear;        // ROCK: 0..1 chipped edges, pockmarks and relief
uniform float uFur;           // FUR filter on the dots: 1 on, 0 off
uniform float uFurPile;       // FUR: 0..1 how deep the fibres shade the gaps and catch light
uniform float uFurLength;     // FUR: 0..1 fine flecks (low) to long strands (high)
uniform float uFurFuzz;       // FUR: 0..1 how far the edge frays
uniform float uCumulus;       // CLOUD filter on the dots: 1 on, 0 off
uniform float uCuPuff;        // CLOUD: 0..1 how deep the puffs shade their hollows
uniform float uCuGlow;        // CLOUD: 0..1 warm light bleeding into the cloud
uniform float uCuSoft;        // CLOUD: 0..1 how broad the puffs are
uniform float uBnOn;          // BLEND filter on the dots: 1 on, 0 off
uniform float uBnAmt;         // BLEND: 0..1 how far the soft-light blend goes
uniform float uBnWarm;        // BLEND: 0..1 warm tint from the light
uniform float uBnSoft;        // BLEND: 0..1 how broad the softened copy is
uniform float uGlassGreen;    // GLASS GREEN filter on the dots: 1 on, 0 off
uniform float uGgGloss;       // GLASS GREEN: 0..1 specular glints
uniform float uGgRim;         // GLASS GREEN: 0..1 Fresnel edge and rim lighting
uniform float uGgDepth;       // GLASS GREEN: 0..1 refractive shadow depth in hollows
uniform float uGgBevel;       // GLASS GREEN: 0..1 surface curvature tilt
uniform float uCandy;         // CANDY filter on the dots: 1 on, 0 off
uniform float uCdGloss;       // CANDY: 0..1 specular crest gloss
uniform float uCdGlow;        // CANDY: 0..1 internal translucency / warm body glow
uniform float uCdTone;        // CANDY: 0..1 flavor warmth balance
uniform float uCabr;          // C-ABR filter on the dots: 1 on, 0 off
uniform float uCabrDisp;      // C-ABR: 0..1 chromatic aberration dispersion strength
uniform float uCabrGloss;     // C-ABR: 0..1 obsidian specular crest gloss
uniform float uCabrRim;       // C-ABR: 0..1 spectral Fresnel edge rim light
uniform float uFin;            // PARTICLE FINISH on the dots: 0 off, else 46..50 (see finDispatch)
uniform vec4 uFinA;            // finish sliders A
uniform vec4 uFinB;            // finish sliders B
uniform sampler2D uAtlas;     // glyph atlas (see glyphs.ts): row 3 holds the letters of the SHAKE-MASK word
uniform float uGridA;      // 1 while drawing the resting cells of a cell look (no shimmer, so cells stay edge to edge)
// MUSIC looks: the sound moves the particles themselves (0 = off, 1 EQUALIZER, 2 LISTEN, 3 BLOOM, 4 RIPPLE)
uniform float uMusic;
uniform float uBands[32];  // 32 log-spaced bands of the sound, 0..1, smoothed on the CPU
uniform float uBeat;       // 1 on a beat, decaying
uniform float uLevel;      // overall loudness, 0..1
uniform float uBass;       // bass, 0..1
uniform float uAmt;        // 0..1 how far EQUALIZER, BLOOM and RIPPLE move (the AMOUNT slider and reduced motion applied)
uniform float uMotion;     // MOTION effect: 0 off, 1 STARDUST, 2 BREAKDOWN, 3 DISAPPEAR, 4 COSMIC
uniform float uMotionAmt;  // 0..1 how strong
uniform float uMotionSpeed; // 0.2..2 how fast one cycle runs

out vec3 vCol;

// EMITTERS: the 3 x 3 region weights, blended smoothly across the picture so there are no visible blocks
float regionWeight(vec2 h) {
  vec2 g = vec2(clamp(h.x / max(uHalfW, 1e-3) * 0.5 + 0.5, 0.0, 1.0), clamp(0.5 - h.y, 0.0, 1.0)) * 2.0;
  int x0 = int(min(floor(g.x), 1.0));
  int y0 = int(min(floor(g.y), 1.0));
  vec2 f = g - vec2(float(x0), float(y0));
  int i = y0 * 3 + x0;
  return mix(mix(uEmitW[i], uEmitW[i + 1], f.x), mix(uEmitW[i + 3], uEmitW[i + 4], f.x), f.y);
}

// LOOP: an angular frequency snapped to whole cycles per loop, so frame 0 and frame T match
float tw(float w, float minCycles) {
  if (uLoop <= 0.0) return w;
  float tau = 6.2831853;
  return tau * max(minCycles, floor(w * uLoop / tau + 0.5)) / uLoop;
}

uint hashu(uint x) {
  x ^= x >> 16; x *= 0x7feb352du;
  x ^= x >> 15; x *= 0x846ca68bu;
  x ^= x >> 16;
  return x;
}
float rnd(uint id, uint salt) {
  return float(hashu(id * 747796405u + salt * 2891336453u)) * (1.0 / 4294967296.0);
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 partSat(vec3 c) { return clamp(mix(vec3(luma(c)), c, uPSat), 0.0, 1.0); }

// MUSIC looks. Each dot's own random numbers decide which band or waveform column it follows, so the
// picture itself shows the sound. Positions depend only on uniforms and the dot's id: nothing is stored.
vec2 musicMove(uint id, vec2 h, vec2 p, float r2, float rA, float rB, float rC) {
  float xn = clamp(h.x / max(uHalfW, 1e-3) * 0.5 + 0.5, 0.0, 1.0);
  int col = int(clamp(floor(xn * 32.0), 0.0, 31.0));
  float d = length(h);
  vec2 rad = d > 1e-4 ? h / d : vec2(0.0);
  vec2 q = p;
  if (uMusic < 1.5) {
    // EQUALIZER: each column lifts its own share of dots, a louder band lifts more of them. Height follows AMOUNT.
    float b = uBands[col];
    q.y += step(rA, b) * b * 0.08 * uAmt * (0.4 + 0.6 * r2);
  } else if (uMusic < 2.5) {
    // LISTEN: each dot follows one random band and swells with it
    float b = uBands[int(clamp(floor(rB * 32.0), 0.0, 31.0))];
    q *= 1.0 + b * 0.16;
  } else if (uMusic < 3.5) {
    // BLOOM: on every beat the dots nudge outward, only near their place, and fall back
    float s = uBeat * uAmt * (0.4 + 0.6 * rC) * 0.06 * exp(-d * 1.2);
    q += rad * s;
  } else if (uMusic < 4.5) {
    // RIPPLE: one ring travels out from the middle, moving only the dots it passes
    float ringR = fract(uTime * 0.25) * 1.1;
    float env = smoothstep(0.0, 0.1, ringR) * (1.0 - smoothstep(0.9, 1.1, ringR));
    q += rad * exp(-pow((d - ringR) / 0.07, 2.0)) * env * uLevel * uAmt * 0.05;
  }
  return q;
}

// World position and opacity of one particle; sOff pulls it back along its own path (trail tails).
vec2 place(uint id, vec3 home, float light, float sOff, float shareMul, out float alpha, out float streaming, out vec2 dirOut) {
  float r0 = rnd(id, 1u);
  float r1 = rnd(id, 2u);
  float r2 = rnd(id, 3u);
  float r3 = rnd(id, 4u);
  float r4 = rnd(id, 8u); // path randomness: direction

  // LEAN: the chance to stream depends on where the particle sits across the picture.
  // Lean right: most streamers come from the right side; lean left: from the left. A floor keeps
  // some streamers on the far side, and brightness (lw) still decides the rest.
  float xn = clamp(home.x / max(uHalfW, 1e-3) * 0.5 + 0.5, 0.0, 1.0);
  float origin = (0.12 + exp(uLean * 8.0 * (xn - 0.5))) / 1.12;

  // Bright parts of the picture shed more particles: light weighting
  float lc = min(light, 0.7); // the brightest specks (eyes) do not get to shed more
  float lw = 0.2 + 1.6 * lc * lc;
  float emitK = 1.0;
  if (uEmitOn > 0.5) {
    emitK = regionWeight(home.xy);
    // SPOTS: a few small patches of the picture shed far more, the brighter the patch the more
    ivec2 gc = ivec2(floor(home.xy * 18.0));
    float spot = step(0.88, rnd(uint(gc.x) * 73856093u ^ uint(gc.y) * 19349663u, 21u));
    emitK *= 1.0 + uEmitX.x * 8.0 * spot * smoothstep(0.35, 0.8, light);
  }
  float share = clamp((0.02 + 0.55 * uDrift) * lw * 0.5 * shareMul * origin * emitK, 0.0, 0.95);
  bool streamer = r0 < share;

  vec2 pos = home.xy;
  alpha = 1.0;
  streaming = 0.0;

  if (streamer) {
    float cycle = (5.0 + 5.0 * r2) / max(uSpeed, 0.05);
    // LOOP: whole streamer cycles per loop (1 or more), so the last frame meets the first
    float age = uLoop > 0.0 ? fract(fract(uTime / uLoop * max(1.0, floor(uLoop / cycle + 0.5))) + r1) : fract(uTime / cycle + r1);
    float rest = 0.30;
    float s = clamp((age - rest) / (1.0 - rest) + sOff, 0.0, 1.0);
    float ease = pow(s, 1.4);

    // PATH RANDOMNESS: each streamer turns a little off the drift direction and goes its own distance
    float ang = (r4 - 0.5) * uRandom * 1.2;
    float ca = cos(ang), sa = sin(ang);
    vec2 dir = vec2(uDir.x * ca - uDir.y * sa, uDir.x * sa + uDir.y * ca);
    // Reach also sets the trail: a trail is the same path, a little further back. Max about 2 picture heights at full flow.
    float reach = (0.4 + 1.6 * uDrift) * mix(1.0, 0.45 + 1.1 * r3, uRandom);
    vec2 perp = vec2(-dir.y, dir.x);
    pos += dir * reach * ease;
    // SCATTER: the start of the path is not the exact pixel; each particle leaves from a slightly different place
    pos += (vec2(rnd(id, 13u), rnd(id, 14u)) - 0.5) * uEmitX.y * 0.05 * ease * step(0.5, uEmitOn);
    // Streamlines: the bend depends on where the particle starts, so neighbours curve together
    float flow = dot(home.xy, vec2(5.3, 3.7)) + uTime * tw(0.25, 0.0);
    pos += perp * (sin(s * 4.0 + flow) * 0.05 + sin(s * 9.0 + flow * 1.7) * 0.015) * uDrift * s * (0.6 + r3);

    alpha = smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.35, 1.0, s));
    // Streaks fade out before they leave the picture's neighbourhood
    // Streaks fade only far out, so drifting particles can travel past the canvas edges
    alpha *= 1.0 - smoothstep(1.2, 2.0, length(dir * reach * ease));
    dirOut = normalize(dir);
    streaming = smoothstep(0.0, 0.12, s); // 0 on the picture, 1 once drifting (smooth, so colour blends)
  }

  // Tiny shimmer so the held picture is alive
  pos += 0.0015 * (0.3 + uDrift) * (1.0 - uGridA) * vec2(sin(uTime * tw(0.9, 1.0) + r1 * 40.0), cos(uTime * tw(0.7, 1.0) + r2 * 40.0));

  // TRACK. OLD: repel from the cursor and follow its motion (the earlier behaviour).
  // SOFT: a gentle push (the later behaviour).
  vec2 dq = pos - uPtr;
  float dl = length(dq);
  vec2 away = dq / max(dl, 1e-4);
  if (uHover < 0.5) {
    float f = uPtrOn * smoothstep(0.14, 0.0, dl);
    pos += away * f * f * 0.03;
  } else if (uHover < 1.5) {
    float fall = uPtrOn * exp(-(dl * dl) / 0.0625);
    pos += away * fall * 0.06 + clamp(uPtrVel, -2.0, 2.0) * fall * 0.05;
  } else if (uHover < 2.5) {
    float a = uPtrOn * exp(-(dl * dl) / 0.02) * 3.0;
    pos = uPtr + mat2(cos(a), sin(a), -sin(a), cos(a)) * dq;
  } else if (uHover < 3.5) {
    pos -= dq * uPtrOn * exp(-(dl * dl) / 0.02) * 0.75;
  } else if (uHover < 4.5) {
    pos += away * sin(dl * 70.0 - uTime * 9.0) * exp(-dl * 7.0) * uPtrOn * 0.03;
  } else {
    pos += vec2(r1 - 0.5, r2 - 0.5) * uPtrOn * exp(-(dl * dl) / 0.012) * 0.22;
  }

  // Click burst (BURST scan style): a ring that travels outward and pushes what it passes
  vec2 bq = pos - uBurst.xy;
  float bl = length(bq);
  float ring = (bl - uBurst.z * 0.9) / 0.06;
  pos += bq / max(bl, 1e-4) * uBurst.w * exp(-ring * ring) * 0.05;

  // MUSIC looks (after the other motion, so they act on the final position)
  if (uMusic > 0.5) {
    float rB = rnd(id, 31u);
    pos = musicMove(id, home.xy, pos, r3, r0, rB, r4);
  }

  // MOTION effects: one cycle per loop. STARDUST and BREAKDOWN let a share of the particles or cells go; DISAPPEAR and
  // COSMIC act on all of them. Every look moves, cell looks included.
  if (uMotion > 0.5) {
    float cyc = uLoop > 0.0 ? max(1.0, floor(uLoop * uMotionSpeed * 0.25 + 0.5)) / uLoop : uMotionSpeed * 0.25;
    float ph = fract(uTime * cyc);
    float amt = uMotionAmt;
    vec2 outDir = vec2(cos(r1 * 6.2831853), sin(r1 * 6.2831853));
    float live = 1.0;
    if (uMotion < 1.5) {
      // STARDUST: a share of the particles lifts off, drifts up and out, twinkles, and fades; each on its own cycle
      float pick = step(r0, amt * 0.7) * live;
      float age = fract(ph + r2);
      pos += pick * (outDir * (0.05 + 0.35 * r3) + vec2(0.0, 0.12)) * pow(age, 0.8) * amt;
      alpha *= mix(1.0, (1.0 - age) * (0.55 + 0.45 * sin(uTime * 14.0 + r4 * 50.0)), pick);
      streaming = max(streaming, pick * smoothstep(0.0, 0.1, age));
    } else if (uMotion < 2.5) {
      // BREAKDOWN: a front sweeps across the picture; behind it the particles fall away and fade
      float x01 = clamp(home.x / max(uHalfW, 1e-3) * 0.5 + 0.5, 0.0, 1.0);
      float t = clamp((ph * 1.6 - 0.3 - x01) / 0.35 - r2 * 0.4, 0.0, 1.0) * live;
      float fall = t * t;
      pos += vec2(outDir.x * 0.3 + 0.4 * t, outDir.y * 0.2 - 0.5) * fall * amt;
      alpha *= 1.0 - smoothstep(0.55, 1.0, t);
      streaming = max(streaming, smoothstep(0.0, 0.1, t));
    } else if (uMotion < 3.5) {
      // DISAPPEAR: particles drop out in a random order, then come back
      float tri = abs(ph * 2.0 - 1.0);
      float cut = (1.0 - tri) * amt;
      alpha *= smoothstep(cut - 0.06, cut + 0.06, r2);
    } else {
      // COSMIC: space bends around the middle, a slow swirl and a ripple that travels out
      float d = length(pos);
      float a = amt * 1.2 * exp(-d * 1.8) * sin(6.2831853 * ph);
      float ca2 = cos(a), sa2 = sin(a);
      pos = vec2(pos.x * ca2 - pos.y * sa2, pos.x * sa2 + pos.y * ca2);
      pos *= 1.0 + amt * 0.08 * sin(d * 10.0 - 12.566 * ph) * exp(-d * 0.8);
    }
  }

  return pos;
}

// Tilt the whole picture like a card in 3D: depth pushes near parts toward the viewer.
vec4 toClip(vec2 world, float z) {
  vec3 p = vec3(world, z * 0.45 * uDepth);
  float yaw = uLook.x + uSway.x * 0.14;      // uLook holds the angles (PAN cursor tilt or ORBIT drag)
  float pitch = -(uLook.y + uSway.y * 0.09);
  float cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  vec3 q = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
  float zc = q.z + uDolly;
  float persp = 1.0 / (1.0 - zc * 0.5);
  vec2 px = q.xy * persp * uScale + uOffset;
  return vec4(px / (uView * 0.5), 0.0, 1.0);
}

// Light tint: the picture's bright parts take the chosen colour (same rule as the studio)
vec3 tint(vec3 c) {
  if (uLightOn < 0.5) return c;
  return mix(c, uLightCol, clamp(luma(c) * 0.4, 0.0, 0.55));
}

// PULSE: light glancing off the picture. A light circles the picture; where the surface (the depth map) turns
// to face it and the picture is bright, it flashes, and a soft sheet of light sweeps along the light's direction
// over the bright parts. Dark parts stay dark. Returns 0..1.
float glint(vec2 h, float lum) {
  float lit = smoothstep(0.15, 0.8, lum);
  float a = uTime * tw(0.7, 1.0);
  vec2 ld = vec2(cos(a), sin(a));
  float spec = 0.0;
  if (uHasImg > 0.5) {
    vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
    vec2 e = 2.0 / uTexSize;
    float zx = textureLod(uImg, uv + vec2(e.x, 0.0), 1.0).a - textureLod(uImg, uv - vec2(e.x, 0.0), 1.0).a;
    float zy = textureLod(uImg, uv + vec2(0.0, e.y), 1.0).a - textureLod(uImg, uv - vec2(0.0, e.y), 1.0).a;
    // depth change per picture height, as a slope of the relief (y is flipped: the texture runs downward)
    float k = 0.45 * max(uDepth, 0.3) * uTexSize.y * 0.5 * 0.25;
    vec3 n = normalize(vec3(-zx * k, zy * k, 1.0));
    vec3 l = normalize(vec3(ld * 0.9, 0.75));
    vec3 hv = normalize(l + vec3(0.0, 0.0, 1.0));
    spec = pow(max(dot(n, hv), 0.0), 40.0);
  }
  // The sheet: a band of light moving along the light's direction, only where the picture is bright
  float sheet = pow(0.5 + 0.5 * sin(dot(h, ld) * 5.0 - uTime * tw(1.6, 1.0)), 6.0);
  return clamp(spec * 1.6 + sheet * 0.5, 0.0, 1.0) * lit;
}

// METAL: a chrome finish on the dots. Only the picture makes the surface: its fine detail tilts it (a slope of
// the brightness) and its depth gives the broad curve. Flat areas stay flat, so they keep the picture's colour and
// brightness, and the light catches only edges and details. Black stays black. No cells and no settings.
vec3 chromeFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  // The slope is taken from a softened copy of the picture (mip level 2, wide taps), so a dot's
  // normal follows a feature's shape instead of its single-texel noise: sheets, not speckle.
  vec2 e = 4.0 / uTexSize;   // the fine slope: a feature a few dots wide
  vec2 f = 8.0 / uTexSize;   // the broad curve from depth
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float zx = textureLod(uImg, uv + vec2(f.x, 0.0), 2.0).a - textureLod(uImg, uv - vec2(f.x, 0.0), 2.0).a;
  float zy = textureLod(uImg, uv + vec2(0.0, f.y), 2.0).a - textureLod(uImg, uv - vec2(0.0, f.y), 2.0).a;
  float k = uChromeBevel * 6.0;                                     // BEVEL: how far the slopes tilt the surface
  float kz = uChromeDepth * 2.0;                                    // DEPTH: weight of the broad curve
  vec3 n = normalize(vec3(-(dx + zx * kz) * k, (dy + zy * kz) * k, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.6, 0.66));                       // light from the top left
  float sky = smoothstep(-0.2, 0.9, dot(n, L));
  vec3 hue = c / max(max(c.r, max(c.g, c.b)), 1e-3);
  vec3 steel = mix(vec3(0.02, 0.05, 0.12), vec3(0.36, 0.72, 1.0) * mix(vec3(1.0), hue, 0.5), sky);
  float lum = luma(c);
  // Chrome's bright horizon band: a narrow reflection where the surface turns to the sky line
  float band = exp(-pow((n.y * 0.5 + 0.5 - 0.62) / 0.09, 2.0));
  float hot = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 24.0);
  float glint = (hot + 0.6 * band) * smoothstep(0.05, 0.35, lum);
  vec3 metal = steel * lum * 1.2 + vec3(0.9, 0.95, 1.0) * glint * uChromeShine * 2.0;   // SHINE scales the highlights
  return clamp(metal * smoothstep(0.03, 0.2, lum), 0.0, 1.0);   // near-black picture stays black
}

// PRISMATIC: a starburst of light, from a bright white core at the centre of the picture. Seven sharp rays run out
// from it, each one fading with distance. The red, green and blue rays sit at slightly different angles, so every
// ray fringes into a rainbow. The core size is set by THRESHOLD. It is a light layer over the dots, so the particles
// keep their positions and colour.
vec3 prismaticFinish(vec2 h, vec3 c) {
  float r = length(h);                                    // distance from the centre; the picture is 1 unit tall
  float a = atan(h.y, h.x);
  float fr = uPrismSpread * 0.12;                         // rainbow fringe: how far the colours part, in radians
  float reach = mix(1.5, 6.0, uPrismLen);                 // LENGTH: how far the rays carry before they fade
  float fall = exp(-r * reach);
  vec3 ray = vec3(
    pow(0.5 + 0.5 * cos(7.0 * (a - fr)), 24.0),
    pow(0.5 + 0.5 * cos(7.0 * a), 24.0),
    pow(0.5 + 0.5 * cos(7.0 * (a + fr)), 24.0));
  float core = exp(-r * r / (0.001 + uPrismThr * 0.01));  // white-hot centre
  vec3 light = (ray * fall + vec3(core)) * uPrismGlow * 1.2;
  return clamp(c + light, 0.0, 1.0);
}

// AURA: a figure that glows. The bright parts turn white at the core and throw a soft ice-blue glow over the dark
// ground. The glow reads a blurred copy of the picture, so its reach follows the picture's own shape. Dark stays dark
// away from the picture. A light layer over the dots: positions and count are unchanged.
vec3 auraFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float lum = luma(c);
  float lod = mix(1.0, 6.0, uAuraReach);                       // REACH: a blurrier copy reaches further
  float soft = luma(textureLod(uImg, uv, lod).rgb);
  vec3 ice = mix(vec3(1.0), vec3(0.45, 0.72, 1.0), uAuraTint); // TINT: white to ice blue
  vec3 white = mix(c, vec3(1.0), smoothstep(0.35, 1.0, lum) * uAuraCore);
  vec3 glow = ice * soft * uAuraGlow * 1.5 * (1.0 - lum * 0.5);
  return clamp(white + glow, 0.0, 1.0);
}

// ECSTASY: a translucent blue resin figure. The picture's light is mapped onto a blue ramp: navy shadows, azure mid
// tones and pale white where it is lit most. A blurred copy of the picture glows from inside the body, and only where
// the picture has light, so the ground stays dark. A light layer over the dots: positions and count are unchanged.
vec3 ecstasyFinish(vec2 h, vec3 c) {
  float lum = luma(c);
  float present = smoothstep(0.03, 0.15, lum);
  float s = clamp((lum - 0.5) * (1.0 + 2.0 * uEcsDepth) + 0.5, 0.0, 1.0);  // DEPTH: more contrast, deeper navy
  vec3 navy = vec3(0.02, 0.10, 0.34);
  vec3 azure = vec3(0.05, 0.58, 1.0);
  vec3 pale = vec3(0.88, 0.96, 1.0);
  vec3 resin = mix(mix(navy, azure, smoothstep(0.0, 0.6, s)), pale, smoothstep(0.6, 1.0, s) * uEcsCore);
  vec3 col = mix(c, resin * present, uEcsTint);                            // TINT: the picture's colour to resin
  float inner = lum;
  if (uHasImg > 0.5) {
    vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
    inner = luma(textureLod(uImg, uv, 3.0).rgb);                           // a softened copy: the light inside the body
  }
  vec3 glow = azure * inner * uEcsGlow * 0.8 * present * (1.0 - lum * 0.6);
  return clamp(col + glow, 0.0, 1.0);
}

// CHROMA 2: polished blue steel with a warm key light, like a chrome-plated statue in a dark studio. The picture's form
// (its brightness slopes, and its depth when it has some) tilts every dot into a normal. Surfaces turned to the left take
// cool blue steel, surfaces turned to the right catch an orange-red key light, and the folds between fall to deep navy.
// Narrow white-hot highlights run along the crests, cool on the left and warm on the right. Black stays black.
// Only colour and light change: dots keep their place and count.
vec3 chroma2Finish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  vec2 e = 4.0 / uTexSize;
  vec2 f = 10.0 / uTexSize;
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float zx = textureLod(uImg, uv + vec2(f.x, 0.0), 2.0).a - textureLod(uImg, uv - vec2(f.x, 0.0), 2.0).a;
  float zy = textureLod(uImg, uv + vec2(0.0, f.y), 2.0).a - textureLod(uImg, uv - vec2(0.0, f.y), 2.0).a;
  float lum = luma(c);
  float present = smoothstep(0.012, 0.07, max(c.r, max(c.g, c.b)));
  float k = uC2Bevel * 12.0 + 4.0;
  vec3 n = normalize(vec3(-(dx + zx * 2.5) * k, (dy + zy * 2.5) * k, 1.0));
  // the form: the picture's light through a curve, so a marble-bright body becomes mid steel and its folds go deep
  float form = smoothstep(0.12, 0.92, lum);
  // the side: the key light sits to the right of the picture, and surfaces turned right lean to it as well
  float xpos = clamp(smoothstep(0.25, 0.8, uv.x) + 1.6 * n.x, 0.0, 1.0);
  vec3 Lc = normalize(vec3(-0.55, 0.5, 0.67));
  vec3 Lw = normalize(vec3(0.7, 0.1, 0.7));
  float litC = clamp((dot(n, Lc) - 0.5) * 3.4, 0.0, 1.0);          // contrast on the slopes: shadowed faces fall to navy
  float litW = clamp((dot(n, Lw) - 0.5) * 3.4, 0.0, 1.0);
  vec3 navy = vec3(0.02, 0.035, 0.09);
  vec3 steelBlue = vec3(0.30, 0.46, 0.90);
  vec3 steelGrey = vec3(0.46, 0.50, 0.58);
  vec3 orange = vec3(1.0, 0.36, 0.09);
  vec3 coolCol = mix(steelGrey, steelBlue, uC2Spec);                  // SPECTRUM: neutral steel at zero, full colour at one
  vec3 warmCol = mix(steelGrey, orange, uC2Spec);
  vec3 body = navy + coolCol * litC * (1.0 - xpos) * (0.3 + 0.9 * form) + warmCol * litW * xpos * (0.35 + 1.0 * form);
  // a dim ambient keeps the shadowed side deep blue and the lit side deep red instead of dead black
  body += mix(vec3(0.02, 0.05, 0.14), vec3(0.18, 0.05, 0.02), xpos) * (0.25 + 0.75 * form);
  // glossy highlights: narrow, along the crests where the surface turns to the light
  vec3 H1 = normalize(Lc + vec3(0.0, 0.0, 1.0));
  vec3 H2 = normalize(Lw + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, H1), 0.0), 60.0) * (1.0 - xpos) + pow(max(dot(n, H2), 0.0), 50.0) * xpos;
  float edge = clamp(length(vec2(dx, dy)) * k * 0.5, 0.0, 1.0);
  vec3 glint = mix(vec3(0.80, 0.90, 1.0), vec3(1.0, 0.78, 0.55), xpos);
  body += glint * (spec * 1.4 + smoothstep(0.4, 0.95, edge) * 0.3) * uC2Rim * smoothstep(0.1, 0.5, form + 0.2);
  return clamp(body * present, 0.0, 1.0);
}

// REDMET: polished metal mirroring a red sky. The slopes of the picture's brightness give each dot a tilt: edges
// catch white rim light, and the flat body takes the colour of the red sky above it, deepening to dark at the top.
// Black stays black. Only colour changes: dots keep their place and count.
vec3 redmetFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  vec2 e = 4.0 / uTexSize;
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float edge = clamp(length(vec2(dx, dy)) * uRmBevel * 6.0, 0.0, 1.0);   // BEVEL: how strongly slopes read as edges
  float lum = luma(c);
  float present = smoothstep(0.03, 0.2, lum);
  float sky = clamp(1.0 - uv.y, 0.0, 1.0);                               // the red sky: deep at the top, pale at the bottom
  vec3 red = mix(vec3(0.55, 0.06, 0.03), vec3(1.0, 0.22, 0.10), sky);
  vec3 mirror = red * (0.35 + 0.65 * lum);
  vec3 col = mix(c, mirror, uRmHeat);                                    // HEAT: the metal takes the red sky
  col += vec3(1.0, 0.95, 0.9) * smoothstep(0.1, 0.6, edge) * uRmRim;     // RIM: white light on the edges
  return clamp(col * present, 0.0, 1.0);
}

// CONVULSIONS: the inside of a butterfly wing. The picture is split into irregular cells, like the membrane between
// veins. Each cell edge is a dark vein, heavier where the picture is dark. Inside each cell, fine wavy striations run
// parallel to that cell's own direction, so every membrane has its own grain. JITTER sets how irregular the cells
// are. Paper stays cream. Only colour changes: dots keep their place and count.
vec2 cvHash2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
vec3 convulsionsFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float present = smoothstep(0.015, 0.07, max(c.r, max(c.g, c.b)));
  float dark = 1.0 - smoothstep(0.1, 0.8, luma(textureLod(uImg, uv, 1.0).rgb));
  // Cells: a grid of feature points, 10 cells per picture height. JITTER moves each point off the grid.
  vec2 q = h * 10.0;
  vec2 base = floor(q);
  float d1 = 9.0;
  float d2 = 9.0;
  vec2 f1 = q;
  vec2 id1 = base;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = base + vec2(float(i), float(j));
      vec2 pos = g + mix(vec2(0.5), cvHash2(g), 0.4 + 0.6 * uCvJitter);
      float d = length(q - pos);
      if (d < d1) { d2 = d1; d1 = d; f1 = pos; id1 = g; }
      else if (d < d2) { d2 = d; }
    }
  }
  // Veins: the cell border is where the nearest and second-nearest points are equally far
  float edge = d2 - d1;
  float vw = (0.02 + 0.07 * dark) * (0.4 + uCvLine);                      // darker picture, heavier vein
  float vein = (1.0 - smoothstep(0.0, vw, edge)) * uCvLine * (0.25 + 0.75 * dark);
  // Striations: wavy lines across each cell, at the cell's own angle
  float ang = cvHash2(id1).x * 3.14159;
  vec2 dir = vec2(cos(ang), sin(ang));
  vec2 r = q - f1;
  float s = dot(r, dir) * 16.0 + sin(dot(r, vec2(-dir.y, dir.x)) * 6.0) * (0.3 + uCvJitter * 1.2);
  float sw = 0.12 + 0.3 * dark;                                           // darker membranes, thicker striations
  float stri = (1.0 - smoothstep(0.0, sw, abs(fract(s) - 0.5) * 2.0)) * dark * uCvHatch;
  float ink = clamp(max(vein, stri), 0.0, 1.0);
  vec3 col = mix(vec3(0.94, 0.92, 0.87), vec3(0.06, 0.05, 0.05), ink);
  return col * present;
}

// SOFTWORD: ASCII characters laid on the dots. A fixed grid of characters, twice as tall as wide as in ASCII art, covers
// the picture. Each character is picked by the brightness under it (the CLASSIC ramp, atlas row 0) and drawn in the dot's
// own colour, with a soft glow spreading past its edge. The grid is fixed, not a setting. Only colour changes: dots keep
// their place and count.
float swGlyph(float idx, vec2 f) {
  vec2 q = clamp(f, 0.0, 1.0);
  return textureLod(uAtlas, vec2((idx + mix(0.0625, 0.9375, q.x)) / 16.0, mix(0.03125, 0.96875, 1.0 - q.y) / 4.0), 0.0).r;
}
vec3 softwordFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  const vec2 CH = vec2(0.02, 0.04);
  vec2 wp = vec2(h.x + uHalfW, 0.5 - h.y);
  vec2 cc = floor(wp / CH);
  vec2 fr = fract(wp / CH);
  vec2 cuv = vec2((cc.x + 0.5) * CH.x / (uHalfW * 2.0), (cc.y + 0.5) * CH.y);
  float tone = luma(textureLod(uImg, cuv, 3.0).rgb);
  float idx = floor(clamp(pow(tone, 0.8), 0.0, 0.999) * 10.0);
  float present = smoothstep(0.015, 0.07, max(c.r, max(c.g, c.b)));
  float core = smoothstep(0.2, 0.65, swGlyph(idx, fr));
  // the halo: the same character read a quarter of its width to each side, so the light spreads past the edge
  float halo = (swGlyph(idx, fr + vec2(0.25, 0.0)) + swGlyph(idx, fr - vec2(0.25, 0.0))
              + swGlyph(idx, fr + vec2(0.0, 0.25)) + swGlyph(idx, fr - vec2(0.0, 0.25))) * 0.25;
  float glow = halo * uSwGlow;                                       // GLOW: how far the warm light spreads
  vec3 col = mix(c * 0.12, c * 1.2, core) + c * glow * 0.6 * (1.0 - core);
  return clamp(col, 0.0, 1.0) * present;
}


// BLEND: a dark form dissolved in spray. Its core is near-black; the soft fringe around it turns to saturated colour that
// shifts down the picture (acid lime at the top, orange at the sides, magenta at the foot). The light parts keep a cream
// tone and the pale ground stays pale. Fine grain sits over everything. Only colour changes: dots keep their place and count.
float blHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 blendFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float soft = luma(textureLod(uImg, uv, mix(1.0, 5.0, uBnSoft)).rgb);     // SOFT: how far the spray spreads
  float dark = 1.0 - smoothstep(0.15, 0.45, soft);                          // the dark core: near-black
  float fringe = smoothstep(0.2, 0.5, soft) * (1.0 - smoothstep(0.55, 0.85, soft));   // the coloured spray zone
  float t = clamp(uv.y, 0.0, 1.0);
  vec3 lime = vec3(0.80, 1.00, 0.12);
  vec3 orange = vec3(1.00, 0.55, 0.15);
  vec3 pink = vec3(0.95, 0.42, 0.82);
  vec3 halo = t < 0.4 ? mix(lime, orange, t / 0.4) : mix(orange, pink, (t - 0.4) / 0.6);
  vec3 cream = mix(vec3(0.86, 0.85, 0.90), vec3(1.00, 1.00, 0.94), smoothstep(0.5, 0.9, soft));
  vec3 col = mix(cream, halo, fringe * uBnAmt);                             // AMOUNT: how strong the coloured spray is
  col = mix(col, vec3(0.02, 0.02, 0.03), dark);
  float grain = blHash(floor(h * 520.0)) - 0.5;                             // GRAIN: fine film grain
  col *= 1.0 + grain * 0.30 * uBnWarm;
  return clamp(col, 0.0, 1.0);
}

// GLASS GREEN: emerald green glass with high gloss specular highlights, deep refractive shadows,
// and a vivid lime rim light. The picture's form and depth gradients tilt every dot into a normal.
// Internal light transmission and volumetric absorption create dark obsidian emerald in hollows,
// while sharp specular reflections and Fresnel rim lighting catch curved crests, curls and edges.
vec3 glassGreenFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  vec2 e = 3.0 / uTexSize;
  vec2 f = 8.0 / uTexSize;
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float zx = textureLod(uImg, uv + vec2(f.x, 0.0), 2.0).a - textureLod(uImg, uv - vec2(f.x, 0.0), 2.0).a;
  float zy = textureLod(uImg, uv + vec2(0.0, f.y), 2.0).a - textureLod(uImg, uv - vec2(0.0, f.y), 2.0).a;
  float lum = luma(c);
  float present = smoothstep(0.012, 0.07, max(c.r, max(c.g, c.b)));

  // Surface normal from lighting gradients & depth
  float k = uGgBevel * 12.0 + 4.0;
  vec3 n = normalize(vec3(-(dx + zx * 2.2) * k, (dy + zy * 2.2) * k, 1.0));

  // Form mapping: marble brightness mapped to glass density & hollow absorption.
  // In sculpted glass, hollows and crevices absorb light and fall to dark emerald obsidian.
  float crevice = smoothstep(0.10, 0.82, lum);
  float form = pow(crevice, 1.3 + uGgDepth * 1.5);

  // Dual key lights:
  // Key light 1 from upper-left (lights forehead, left cheek, left shoulder and toga)
  vec3 L1 = normalize(vec3(-0.52, 0.58, 0.62));
  // Key light 2 from right (accent fill and right contour)
  vec3 L2 = normalize(vec3(0.72, 0.22, 0.66));

  float dot1 = clamp((dot(n, L1) - 0.20) * 1.6, 0.0, 1.0);
  float dot2 = clamp((dot(n, L2) - 0.20) * 1.6, 0.0, 1.0);

  // Specular reflections: high-gloss glints on curved crests
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float spec1 = pow(max(dot(n, H1), 0.0), 55.0);
  float spec2 = pow(max(dot(n, H2), 0.0), 40.0);
  float spec = (spec1 * 1.6 + spec2 * 1.0) * uGgGloss;

  // Fresnel edge and contour rim lighting:
  // Concentrated along silhouettes, creases, and laurel leaves
  float fresnel = pow(1.0 - max(dot(n, V), 0.0), 2.2);
  float edge = clamp(length(vec2(dx, dy)) * k * 0.45, 0.0, 1.0);
  float rim = (fresnel * 0.88 + smoothstep(0.20, 0.75, edge) * 0.68) * uGgRim;

  // Pure calibrated emerald color ramps (calibrated for screen blending stack):
  vec3 deepShadow = vec3(0.005, 0.045, 0.007);
  vec3 midEmerald = vec3(0.040, 0.260, 0.040);
  vec3 litEmerald = vec3(0.100, 0.480, 0.085);
  vec3 limeRim = vec3(0.380, 0.760, 0.200);
  vec3 glintCore = vec3(0.800, 0.950, 0.720);

  // Composite body:
  vec3 body = mix(deepShadow, midEmerald, form);
  body += litEmerald * (dot1 * 0.72 + dot2 * 0.28) * form;

  // Rims and glints on crested surfaces
  float formGate = smoothstep(0.05, 0.40, form);
  body += limeRim * rim * (0.25 + 0.75 * formGate);
  body += glintCore * spec * (0.20 + 0.80 * formGate);

  return clamp(body * present, 0.0, 1.0);
}

// BLIGHT: black ink on paper, as a wash spreads. The dark masses print as ink with a speckled, ragged edge, a grey
// haze bleeds out from them (a blurred copy of the picture), and the lights stay paper. Only colour changes: dots keep
// their place and count, and dots where the picture has no light stay empty.
// CANDY: glossy translucent orange candy with slick specular highlights, deep amber shadows,
// and warm internal subsurface transmission. The picture's form and depth gradients tilt every dot into a normal.
// Internal volume scattering illuminates thin features like curls and draped folds, while crisp specular
// glints and curved Fresnel highlights catch high crests and edges.
vec3 candyFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  vec2 e = 4.0 / uTexSize;
  vec2 f = 10.0 / uTexSize;
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float zx = textureLod(uImg, uv + vec2(f.x, 0.0), 2.0).a - textureLod(uImg, uv - vec2(f.x, 0.0), 2.0).a;
  float zy = textureLod(uImg, uv + vec2(0.0, f.y), 2.0).a - textureLod(uImg, uv - vec2(0.0, f.y), 2.0).a;
  float lum = luma(c);
  float present = smoothstep(0.012, 0.07, max(c.r, max(c.g, c.b)));

  float k = 10.0;
  vec3 n = normalize(vec3(-(dx + zx * 2.5) * k, (dy + zy * 2.5) * k, 1.0));

  // Internal translucent light transmission (subsurface scattering / soft copy):
  float inner = luma(textureLod(uImg, uv, 3.5).rgb);

  // Candy Orange Palette:
  // tone shifts from deep caramelized blood-orange (0.0) through vivid tangerine (0.5) to golden peach candy (1.0)
  vec3 darkAmber   = mix(vec3(0.24, 0.04, 0.01), vec3(0.36, 0.07, 0.01), uCdTone);
  vec3 deepOrange  = mix(vec3(0.65, 0.12, 0.02), vec3(0.85, 0.22, 0.02), uCdTone);
  vec3 brightCandy = mix(vec3(0.98, 0.36, 0.02), vec3(1.00, 0.52, 0.05), uCdTone);
  vec3 goldAmber   = mix(vec3(1.00, 0.60, 0.08), vec3(1.00, 0.78, 0.20), uCdTone);
  vec3 glowCol     = mix(vec3(1.00, 0.44, 0.04), vec3(1.00, 0.70, 0.14), uCdTone);

  // Form mapping: smooth, continuous gelatinous volume
  float form = smoothstep(0.06, 0.92, lum);
  float candyBody = pow(form, 1.15);

  vec3 body = mix(darkAmber, deepOrange, smoothstep(0.0, 0.4, candyBody));
  body = mix(body, brightCandy, smoothstep(0.4, 0.85, candyBody));
  body = mix(body, goldAmber, smoothstep(0.85, 1.0, candyBody));

  // Internal volume translucency / subsurface scattering:
  body += glowCol * inner * uCdGlow * 0.85 * (1.0 - form * 0.35);

  // Lighting: Key lights from top-left and top-right
  vec3 L1 = normalize(vec3(-0.55, 0.55, 0.65));
  vec3 L2 = normalize(vec3(0.70, 0.30, 0.60));
  float lit1 = clamp((dot(n, L1) - 0.25) * 2.2, 0.0, 1.0);
  float lit2 = clamp((dot(n, L2) - 0.25) * 2.2, 0.0, 1.0);
  body += brightCandy * (lit1 * 0.45 + lit2 * 0.30) * form;

  // Specular highlights: high-gloss slick reflections on curved crests
  vec3 H1 = normalize(L1 + vec3(0.0, 0.0, 1.0));
  vec3 H2 = normalize(L2 + vec3(0.0, 0.0, 1.0));
  float spec1 = pow(max(dot(n, H1), 0.0), 65.0);
  float spec2 = pow(max(dot(n, H2), 0.0), 45.0);
  float spec = (spec1 * 1.6 + spec2 * 0.9) * uCdGloss;

  // Fresnel edge and contour rim lighting:
  float fresnel = pow(1.0 - max(dot(n, vec3(0.0, 0.0, 1.0)), 0.0), 2.8);
  float edge = clamp(length(vec2(dx, dy)) * k * 0.5, 0.0, 1.0);
  float rim = (fresnel * 0.8 + smoothstep(0.35, 0.9, edge) * 0.7) * uCdGloss;

  // Glint highlights: bright white-gold cores on specular peaks and rims
  vec3 glintCol = mix(vec3(1.0, 0.92, 0.82), vec3(1.0, 1.0, 1.0), 0.7);
  body += glintCol * spec * 1.5 * smoothstep(0.08, 0.45, form + 0.15);
  body += mix(goldAmber, glintCol, 0.6) * rim * 0.6 * smoothstep(0.05, 0.4, form + 0.1);

  return clamp(body * present, 0.0, 1.0);
}

// C-ABR: dark obsidian glass with chromatic aberration caustics, prismatic spectral dispersion,
// and slick high-gloss specular crests. Wavelength-dependent refractive dispersion splits internal
// caustics across curved crests into vivid rainbow spectral bands (electric cyan, amber-yellow, neon magenta,
// and deep cobalt), while razor-sharp specular glints catch high ridges on a deep smoked obsidian glass volume.
vec3 cabrSpectrum(float h) {
  // Pure spectral rainbow: 0=Red, 0.17=Yellow, 0.33=Green, 0.5=Cyan, 0.67=Blue, 0.83=Magenta
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(vec3(h) + K.xyz) * 6.0 - vec3(K.w));
  return clamp(p - vec3(1.0), 0.0, 1.0);
}

vec3 cabrFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  vec2 e = 3.5 / uTexSize;
  vec2 f = 9.0 / uTexSize;
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float zx = textureLod(uImg, uv + vec2(f.x, 0.0), 2.0).a - textureLod(uImg, uv - vec2(f.x, 0.0), 2.0).a;
  float zy = textureLod(uImg, uv + vec2(0.0, f.y), 2.0).a - textureLod(uImg, uv - vec2(0.0, f.y), 2.0).a;
  float lum = luma(c);
  float present = smoothstep(0.012, 0.07, max(c.r, max(c.g, c.b)));

  float k = 8.0;
  vec3 n = normalize(vec3(-(dx + zx * 2.5) * k, (dy + zy * 2.5) * k, 1.0));
  float edgeGrad = length(vec2(dx, dy));
  float depthGrad = length(vec2(zx, zy));

  // Deep obsidian smoked glass base:
  float form = smoothstep(0.08, 0.90, lum);
  vec3 obsidian = vec3(0.012, 0.014, 0.020);
  float innerLuma = luma(textureLod(uImg, uv, 3.5).rgb);
  obsidian += vec3(0.022, 0.026, 0.038) * innerLuma;
  vec3 body = obsidian;

  // Key lighting: soft subtle directional shading to define volume
  vec3 L1 = normalize(vec3(-0.48, 0.52, 0.65));
  vec3 L2 = normalize(vec3(0.68, 0.28, 0.68));
  float lit1 = clamp((dot(n, L1) - 0.20) * 1.8, 0.0, 1.0);
  float lit2 = clamp((dot(n, L2) - 0.20) * 1.8, 0.0, 1.0);
  body *= (0.6 + 0.4 * lit1 + 0.2 * lit2);

  // PROTECT FACE & CHEST PLATE:
  // Face mask in normalized bust coordinates:
  float faceRegion = smoothstep(-0.02, 0.06, h.y) * (1.0 - smoothstep(0.26, 0.34, h.y)) * (1.0 - smoothstep(0.12, 0.18, abs(h.x)));
  float faceMask = faceRegion * smoothstep(0.55, 0.85, n.z);
  // Chest plate (pectoral mass on right side of viewer): smooth surface facing camera
  float chestRegion = smoothstep(-0.16, -0.04, h.y) * (1.0 - smoothstep(0.02, 0.12, h.y)) * smoothstep(-0.25, -0.05, h.x) * (1.0 - smoothstep(0.05, 0.15, h.x));
  float chestMask = chestRegion * smoothstep(0.70, 0.92, n.z);

  // CHROMATIC ABERRATION DISPERSION (Strictly Selective Refractive Caustics):
  // 1. Toga drapery folds (chest & shoulder sweep: h.y in [-0.28, 0.08])
  // Only deep creases and ridges trigger the prism effect
  float draperyZone = smoothstep(-0.28, -0.20, h.y) * (1.0 - smoothstep(0.04, 0.12, h.y));
  float foldSteepness = smoothstep(0.042, 0.11, depthGrad * 2.2 + edgeGrad * 0.9);
  float foldRainbow = draperyZone * foldSteepness;

  // 2. Pedestal bottom torus ring ONLY (strictly h.y < -0.37)
  // Protects the column flutes from rainbow contamination
  float baseRing = smoothstep(-0.45, -0.41, h.y) * (1.0 - smoothstep(-0.38, -0.35, h.y));
  float ringRainbow = baseRing * smoothstep(0.02, 0.07, edgeGrad + depthGrad);

  // 3. Laurel leaves on head crown (h.y > 0.30)
  float crownZone = smoothstep(0.30, 0.36, h.y);
  float leafRainbow = crownZone * smoothstep(0.05, 0.11, edgeGrad);

  float totalRainbow = clamp(foldRainbow * 1.3 + ringRainbow * 1.1 + leafRainbow * 0.95, 0.0, 1.0);
  // Zero out rainbow on face and smooth chest plate!
  totalRainbow *= (1.0 - faceMask) * (1.0 - chestMask * 0.9);

  // Physically oriented prismatic dispersion across fold slopes:
  // Slopes facing upper-left light catch warm golden/amber spectrum;
  // Slopes facing away catch cool cyan/blue/magenta spectrum.
  float foldAngle = dot(n.xy, normalize(vec2(-0.7, 0.7))) * 0.5 + 0.5;
  float foldPhase = foldAngle * 0.85 + (zx * 2.5 - zy * 1.8) + h.x * 0.35;
  vec3 spectralColor = cabrSpectrum(fract(foldPhase));
  body += spectralColor * totalRainbow * 0.52 * uCabrDisp;

  // HIGH-GLOSS SPECULAR CRESTS:
  // Razor-sharp white hairline reflections along curved crests (exponent 90..120)
  vec3 H1 = normalize(L1 + vec3(0.0, 0.0, 1.0));
  vec3 H2 = normalize(L2 + vec3(0.0, 0.0, 1.0));
  float spec1 = pow(max(dot(n, H1), 0.0), 95.0);
  float spec2 = pow(max(dot(n, H2), 0.0), 65.0);
  float spec = (spec1 * 2.0 + spec2 * 1.0) * uCabrGloss;
  vec3 specColor = vec3(0.95, 0.98, 1.0);
  body += specColor * spec * 0.65 * smoothstep(0.08, 0.40, form);

  // Column shaft vertical flutes highlight:
  float columnShaft = smoothstep(-0.38, -0.34, h.y) * (1.0 - smoothstep(-0.20, -0.16, h.y));
  float fluteSpec = pow(max(dot(n, H2), 0.0), 45.0) * columnShaft * uCabrGloss;
  body += vec3(0.9, 0.95, 1.0) * fluteSpec * 0.45;

  // FRESNEL RIM LIGHTING (SILHOUETTE GRAZING EDGES ONLY):
  // Steep grazing falloff (power 4.5) prevents rim wash from invading face/body
  float grazing = pow(1.0 - max(dot(n, vec3(0.0, 0.0, 1.0)), 0.0), 4.5);
  float rim = grazing * smoothstep(0.02, 0.08, edgeGrad) * uCabrRim * (1.0 - faceMask * 0.7);
  // Ice-cyan on left silhouette, warm amber on right silhouette
  vec3 rimColor = mix(vec3(0.25, 0.85, 1.0), vec3(1.0, 0.55, 0.25), clamp(n.x * 0.5 + 0.5, 0.0, 1.0));
  body += mix(rimColor, vec3(1.0), 0.5) * rim * 0.35;

  return clamp(body * present, 0.0, 1.0);
}
float blightHash(vec2 p) { return fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453); }
vec3 blightFinish(vec2 h, vec3 c) {
  float present = smoothstep(0.015, 0.07, max(c.r, max(c.g, c.b)));
  float soft = luma(c);
  if (uHasImg > 0.5) {
    vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
    soft = luma(textureLod(uImg, uv, mix(0.5, 5.0, uBlSpread)).rgb);   // SPREAD: how far the grey bleeds
  }
  float g = blightHash(floor(h * 360.0));
  float rag = (g - 0.5) * 0.35 * uBlGrain;                              // ragged edge of the ink
  float ink = 1.0 - smoothstep(mix(0.22, 0.55, uBlInk) + rag, mix(0.30, 0.65, uBlInk) + rag, soft);   // INK: how dark it goes
  float wash = (1.0 - smoothstep(0.1, 0.9, soft)) * uBlHaze;           // HAZE: the grey wash between ink and paper
  vec3 col = mix(vec3(0.96, 0.96, 0.94), vec3(0.55), clamp(wash, 0.0, 1.0) * (1.0 - ink));
  col = mix(col, vec3(0.03), ink);
  float speck = step(0.9, blightHash(floor(h * 620.0) + 3.0));          // paper speckle, grey on the paper only
  col = mix(col, vec3(0.2), speck * uBlGrain * 0.5 * (1.0 - ink));
  return col * present;
}

// LINED: the dots gather into vertical lines on a fixed pitch. A line grows wider where the picture is brighter and
// thins to nothing where it is dark, so the picture reads as line weight, like a moire print. A dot keeps its own
// colour; only the dots between the lines go dark. Positions and count are unchanged: it only masks the colour.
vec3 linedFinish(vec2 h, vec3 c) {
  float tone = luma(c);
  if (uHasImg > 0.5) {
    vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
    tone = luma(textureLod(uImg, uv, 1.5).rgb);   // a softened copy, so the width changes smoothly along a line
  }
  float present = smoothstep(0.03, 0.15, tone);          // black stays empty: no lines where the picture has no light
  tone = clamp((tone - 0.5) * (1.0 + 3.0 * uLinedContrast) + 0.5, 0.0, 1.0);
  float d = abs(fract(h.x * uLinedCount) - 0.5) * 2.0;   // 0 on a line's centre, 1 halfway to the next line
  float half_ = 0.1 + tone * uLinedWeight * 1.3;         // every lit area keeps a hairline; brighter parts grow it wider
  float m = (1.0 - smoothstep(half_ - 0.18, half_ + 0.18, d)) * present;
  return clamp(c * m * 1.4, 0.0, 1.0);
}

// BLOOD SHADOW: a two-ink screenprint on cream paper. The picture's dark masses print in black ink; a second, red plate
// of the same picture is printed slightly off register (down and to the left), so red fringes the black and floods
// the mid tones, with a ragged dry-brush edge and paper speckle. The lights stay paper. Only colour changes: dots keep
// their place and count, and dots where the picture has no light stay empty.
float bloodHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 bloodFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float present = smoothstep(0.015, 0.07, max(c.r, max(c.g, c.b)));
  float g = bloodHash(floor(h * 420.0));
  float rag = (g - 0.5) * 0.22 * uBloodGrain;                       // ragged plate edges
  float T = luma(textureLod(uImg, uv, 1.0).rgb);
  vec2 off = vec2(-0.7, 0.55) * 0.03 * uBloodShift;                 // the red plate: down and to the left, in picture uv
  float Tr = luma(textureLod(uImg, uv + off, 1.0).rgb);
  float ink = 1.0 - smoothstep(0.12 + rag, 0.28 + rag, T);          // black plate: only the deepest masses
  float reach = mix(0.45, 0.75, uBloodBleed);
  float redPlate = 1.0 - smoothstep(reach - 0.22 + rag, reach + rag, Tr);   // red plate: darks and mids, shifted
  float red = redPlate * (1.0 - ink);                               // red shows where the black plate is not on top
  vec3 paper = vec3(1.0, 0.97, 0.88);
  vec3 col = paper * mix(vec3(1.0), vec3(0.82, 0.20, 0.22), red) * mix(vec3(1.0), vec3(0.12, 0.10, 0.11), ink);
  col *= mix(0.6, 1.0, smoothstep(0.35, 0.95, T));                  // the lights keep a little of the picture's gradation
  col *= 1.0 - uBloodGrain * 0.35 * step(0.88, g) * (ink + red);    // paper speckle through the ink
  return col * present;
}

// SHAKE-MASK: a shaken-camera photo with a word showing through in patches. The dots carry the picture smeared sideways;
// the dots that fall inside a letter take the letter's colour, pale over dark parts and dark over light parts. The letters
// are a fixed grid of glyphs laid on the picture and read from the atlas, so the dots themselves draw the letters.
// Only colour changes: dots keep their place and count.
float shHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float shNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(shHash(i), shHash(i + vec2(1.0, 0.0)), f.x), mix(shHash(i + vec2(0.0, 1.0)), shHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 shakeFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  // the photo smeared sideways over five taps; the dot keeps the Effects tab by adding only the smear's difference
  float len = uShSmear * 0.07;
  float lod = 1.0 + 2.0 * uShSmear;
  vec3 sm = vec3(0.0);
  for (int k = -2; k <= 2; k++) sm += (3.0 - abs(float(k))) * textureLod(uImg, uv + vec2(float(k) * 0.5 * len, 0.0), lod).rgb;
  vec3 base = clamp(c + sm / 9.0 - textureLod(uImg, uv, lod).rgb, 0.0, 1.0);
  // the letter grid: each glyph is twice as tall as it is wide
  const vec2 LET = vec2(0.02, 0.04);
  vec2 wp = vec2(h.x + uHalfW, 0.5 - h.y);
  vec2 cc = floor(wp / LET);
  vec2 fr = fract(wp / LET);
  vec2 cuv = vec2((cc.x + 0.5) * LET.x / (uHalfW * 2.0), (cc.y + 0.5) * LET.y);
  float Lc = luma(textureLod(uImg, cuv, 4.0).rgb);
  float detail = clamp(abs(Lc - luma(textureLod(uImg, cuv, 6.0).rgb)) * 5.0, 0.0, 1.0);
  // patches: smooth noise, long sideways, gathering where the picture has structure
  vec2 pos = vec2(cc.x * 0.5, cc.y * 2.0) / mix(2.0, 12.0, uShPatch);
  float field = 0.65 * shNoise(pos) + 0.35 * shNoise(pos * 2.7 + 9.0);
  float score = field * (0.4 + 0.9 * (0.35 + 0.65 * detail)) + (shHash(cc + 3.7) - 0.5) * 0.12;
  float show = step(mix(0.95, 0.35, uShCover), score);
  show = max(show, step(1.0 - 0.03 * uShCover, shHash(cc + 41.3)));   // a few lone letters in the clear
  // one word along each row, every row starting at a different letter
  float idx = mod(cc.x + floor(shHash(vec2(0.0, cc.y)) * 9.0), 9.0);
  vec2 g = vec2((idx + mix(0.0625, 0.9375, fr.x)) / 16.0, (3.0 + mix(0.03125, 0.96875, fr.y)) / 4.0);
  float m = smoothstep(0.2, 0.65, textureLod(uAtlas, g, 0.0).r) * show;
  vec3 lc = mix(vec3(0.97, 0.97, 0.95), vec3(0.07), smoothstep(0.38, 0.62, Lc));   // pale over dark, dark over light
  return mix(base, lc, m * 0.95);
}

// CLOUD: a puffy white cumulus. The cloud is built here: a billowing height field (warped noise, rounded tops, creased
// between them) lit from above with wrapped light, white on the tops and blue-grey in the hollows, with a faint warm
// glow through the thin parts. The picture decides how much cloud there is (its brightness) and so where the edges feather.
// Warm light in the picture (a bolt, a sunset) bleeds into the cloud near it. Black stays black. Only colour changes:
// dots keep their place and count.
float cuHeight(vec2 h, float sc, float body) {
  vec2 p = h * sc;
  p += 0.9 * vec2(shNoise(p * 0.7 + 3.0), shNoise(p * 0.7 + 9.0));   // warp: the puffs curl instead of lining up
  float f = 0.5 * shNoise(p) + 0.28 * shNoise(p * 2.1 + 5.0) + 0.14 * shNoise(p * 4.3 + 1.0) + 0.08 * shNoise(p * 8.7 + 8.0);
  float billow = 1.0 - abs(2.0 * f - 1.0);                            // rounded tops, creased between them
  return billow * (0.4 + 0.6 * smoothstep(0.0, 0.5, body));
}
vec3 cumulusFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float present = smoothstep(0.015, 0.07, max(c.r, max(c.g, c.b)));
  float body = luma(textureLod(uImg, uv, 1.5).rgb);                   // the picture's brightness is how much cloud there is
  float sc = mix(16.0, 5.0, uCuSoft);                                 // SOFT: broad puffs (high) or fine (low)
  vec2 e = vec2(0.004, 0.0);
  float hc = cuHeight(h, sc, body);
  float hx = cuHeight(h + e.xy, sc, body) - cuHeight(h - e.xy, sc, body);
  float hy = cuHeight(h + e.yx, sc, body) - cuHeight(h - e.yx, sc, body);
  float k = 4.0 + 14.0 * uCuPuff;                                     // PUFF: how far the puffs tilt
  vec3 n = normalize(vec3(-hx * k, -hy * k, 1.0));
  float lit = dot(n, normalize(vec3(-0.35, 0.65, 0.7))) * 0.5 + 0.5; // wrapped light: clouds never go black
  vec3 hollow = vec3(0.50, 0.59, 0.76);                               // blue-grey in the shadowed hollows
  vec3 cloud = mix(hollow, vec3(1.0, 0.995, 0.98), smoothstep(0.32, 0.88, lit));
  cloud += vec3(1.0, 0.82, 0.62) * pow(clamp(lit, 0.0, 1.0), 5.0) * 0.12;   // light through the thin tops
  // wispy edge: thin cloud breaks up where the picture fades, so the outline feathers instead of cutting off
  float mass = smoothstep(0.14, 0.7, body * (0.55 + 0.9 * hc));
  vec3 wv = textureLod(uImg, uv, 4.0).rgb;
  float warm = smoothstep(0.03, 0.25, wv.r - wv.b) * smoothstep(0.15, 0.6, luma(wv));
  vec3 bleed = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.78, 0.5), luma(wv)) * warm * uCuGlow;   // GLOW: warm light bleeding in
  return clamp(cloud * mass + bleed * mass, 0.0, 1.0) * present;
}

// ARANCIA: a citrus skin. Fine dimpled pores darken the surface in small cells; a pale pith web, the edges of a cracked
// cell net, crosses the picture in patches and reads as the white membrane over the pulp; the bright parts take a soft
// wet gloss. The picture keeps its colour. Only colour changes: dots keep their place and count.
vec2 arVor(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      float d = length(g + vec2(shHash(i + g), shHash(i + g + 19.1)) - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return vec2(d1, d2);
}
float arSkin(vec2 h, float zone) {
  vec2 pv = arVor(h * 95.0);
  float pit = smoothstep(0.0, 0.5, pv.x);                            // a bowl: low in the middle of each pore
  vec2 wp = h * 26.0 + 0.8 * vec2(shNoise(h * 38.0), shNoise(h * 38.0 + 5.0));
  vec2 wv = arVor(wp);
  float net = 1.0 - smoothstep(0.0, 0.16, wv.y - wv.x);              // the web: ridges along the cell edges
  float ves = smoothstep(0.0, 0.7, arVor(h * 70.0 + 11.0).x);        // juicy vesicles in the pulp
  return mix(pit * 0.7, 0.25 * ves + 0.75 * net, zone);
}
vec3 aranciaFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float present = smoothstep(0.015, 0.07, max(c.r, max(c.g, c.b)));
  float L = luma(c);
  // the picture gives the form (how light falls over it); the skin is built here, in orange
  float form = pow(clamp(L * 1.4, 0.0, 1.0), 1.25);
  // PEEL or PULP: broad patches, pulp where the picture is lit
  float zone = smoothstep(0.42, 0.6, shNoise(uv * 3.0 + 2.0) + 0.35 * (L - 0.5)) * uArWeb;
  vec2 e = vec2(0.0035, 0.0);
  // height: pits in the peel; raised pith ridges between juicy vesicles in the pulp
  float hc = arSkin(h, zone);
  float hx = arSkin(h + e.xy, zone) - arSkin(h - e.xy, zone);
  float hy = arSkin(h + e.yx, zone) - arSkin(h - e.yx, zone);
  float k = 7.0 + 9.0 * uArPores;
  vec3 n = normalize(vec3(-hx * k, -hy * k, 1.0));
  vec3 Ld = normalize(vec3(-0.5, 0.6, 0.62));
  float diff = clamp(dot(n, Ld) * 0.8 + 0.3, 0.0, 1.3);
  float spec = pow(clamp(dot(n, normalize(Ld + vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 38.0) * uArGloss;
  // colours: deep red-orange in shade, bright orange lit, amber on the highlights; the pith is cream
  vec3 peel = mix(vec3(0.46, 0.10, 0.01), vec3(1.0, 0.50, 0.06), smoothstep(0.05, 0.6, form));
  peel = mix(peel, vec3(1.0, 0.70, 0.22), smoothstep(0.65, 1.0, form) * 0.7);
  vec3 pulp = mix(vec3(0.62, 0.17, 0.02), vec3(1.0, 0.46, 0.04), smoothstep(0.05, 0.6, form));
  float ridge = smoothstep(0.55, 0.9, hc) * zone;                    // the raised pith
  vec3 alb = mix(peel, pulp, zone);
  alb = mix(alb, vec3(1.0, 0.93, 0.80) * (0.7 + 0.4 * form), ridge * 0.9);
  vec3 col = alb * (0.35 + 1.0 * diff) * (0.2 + 1.25 * form) + vec3(1.0, 0.95, 0.8) * spec * (0.3 + 0.7 * form);
  return clamp(col, 0.0, 1.0) * present;
}

// ROCK: dark carved stone, like a weathered granite bust. The picture's form (brightness slopes and depth when it has some)
// is lit from the upper left: faces turned to the light take warm grey, the rest falls to near-black charcoal. Crests
// catch pale highlights. The stone is flecked with mineral specks, pale and dark, strongest on the lit planes. Edges
// where planes meet chip pale, and cracks run dark with a pale chipped lip, gathering along those edges and in patches.
// Only colour and light change: dots keep their place and count.
float rkRough(vec2 h) { return 0.6 * shNoise(h * 120.0) + 0.4 * shNoise(h * 310.0 + 2.0); }
vec3 rockFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float present = smoothstep(0.012, 0.07, max(c.r, max(c.g, c.b)));
  float L = luma(c);
  // the form: the picture's light through a steep curve, so a pale marble becomes dark stone with its folds black
  float form = pow(smoothstep(0.28, 0.95, L), 1.45);
  // the lit side: slopes from brightness and depth, light from the upper left
  vec2 e = 4.0 / uTexSize;
  vec2 f = 10.0 / uTexSize;
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float zx = textureLod(uImg, uv + vec2(f.x, 0.0), 2.0).a - textureLod(uImg, uv - vec2(f.x, 0.0), 2.0).a;
  float zy = textureLod(uImg, uv + vec2(0.0, f.y), 2.0).a - textureLod(uImg, uv - vec2(0.0, f.y), 2.0).a;
  float k = 5.0 + 9.0 * uRkWear;
  vec3 n = normalize(vec3(-(dx + zx * 2.0) * k, (dy + zy * 2.0) * k, 1.0));
  float lit = clamp((dot(n, normalize(vec3(-0.55, 0.5, 0.67))) - 0.45) * 3.0, 0.0, 1.0);
  // the stone: black in shadow, charcoal, warm grey where lit, pale on the crests
  vec3 stone = mix(vec3(0.016, 0.016, 0.018), vec3(0.118, 0.120, 0.126), smoothstep(0.0, 0.45, form * (0.4 + 0.8 * lit)));
  stone = mix(stone, vec3(0.43, 0.44, 0.455), smoothstep(0.28, 0.85, form * (0.4 + 0.9 * lit)));
  float crest = smoothstep(0.55, 1.0, lit) * smoothstep(0.35, 0.9, form);
  stone = mix(stone, vec3(0.62, 0.63, 0.65), crest * 0.28);   // matte rock: only a soft pale crest, no polish
  // mottling: broad cloudy variation in the stone itself
  stone *= 0.55 + 0.95 * shNoise(h * 55.0 + 7.0) * (0.45 + 0.55 * shNoise(h * 170.0 + 3.0));   // rough, uneven stone, not a smooth metal sweep
  // mineral flecks: pale and dark specks, strongest on the lit planes and on the plinth-like flat areas
  float gr = shHash(floor(h * 560.0));
  float fleck = uRkGrain * (0.25 + 0.75 * smoothstep(0.1, 0.7, form * (0.5 + lit)));
  stone *= 1.0 + (gr - 0.5) * 1.5 * fleck;
  stone += vec3(0.33, 0.33, 0.34) * step(0.88, gr) * fleck * (0.3 + 0.7 * smoothstep(0.15, 0.6, form));
  stone *= 1.0 - 0.6 * step(gr, 0.06) * fleck;
  // pockmarks: small dark pits
  vec2 pc = h * 150.0;
  vec2 pf = fract(pc);
  vec2 po = vec2(shHash(floor(pc) + 1.0), shHash(floor(pc) + 2.0)) * 0.5 + 0.25;
  float pit = step(0.92 - 0.06 * uRkWear, shHash(floor(pc))) * (1.0 - smoothstep(0.05, 0.2, length(pf - po)));
  stone *= 1.0 - 0.7 * pit;
  // chipped edges: where the picture changes brightness fast, planes meet and break pale
  float ed = abs(L - luma(textureLod(uImg, uv, 3.0).rgb));
  float edgeZone = smoothstep(0.03, 0.2, ed);
  float chip = edgeZone * step(0.32, shNoise(h * 90.0)) * (0.3 + 0.7 * uRkWear);
  stone = mix(stone, vec3(0.50, 0.50, 0.51) * (0.4 + 0.6 * form), chip * 0.55);
  // cracks: a warped cell net's edges, thin and jagged; a finer net branches off. They gather along edges and in patches.
  vec2 cp = h * 7.0 + 0.9 * vec2(shNoise(h * 17.0), shNoise(h * 17.0 + 4.0)) + 0.25 * vec2(shNoise(h * 53.0), shNoise(h * 53.0 + 9.0));
  vec2 v1 = arVor(cp);
  vec2 v2 = arVor(h * 19.0 + 0.5 * vec2(shNoise(h * 41.0), shNoise(h * 41.0 + 6.0)) + 3.0);
  float d1 = min(v1.y - v1.x, (v2.y - v2.x) * 1.5);
  float core = 1.0 - smoothstep(0.0, 0.026, d1);                      // the fissure: black
  float lip = (1.0 - smoothstep(0.0, 0.07, d1)) - core;               // its chipped lip: pale
  float zn = 0.7 * shNoise(uv * 4.0 + 7.0) + 0.3 * shNoise(uv * 12.0 + 1.0);
  float zone = clamp(smoothstep(0.64 - 0.35 * uRkCracks, 0.8 - 0.35 * uRkCracks, zn) + edgeZone * uRkCracks * 0.9, 0.0, 1.0);
  stone = mix(stone, vec3(0.46, 0.46, 0.47) * (0.35 + 0.65 * form), clamp(lip, 0.0, 1.0) * zone * 0.8);
  stone = mix(stone, vec3(0.008), core * zone * 0.95);
  return clamp(stone, 0.0, 1.0) * present;
}

// FUR: a short felt pile, like a tennis ball. Fine fibres lie in coherent swirls; their tips catch light and the gaps between
// them fall into shade, so the surface keeps the picture's colour but reads as fuzzy. Bright edges against dark fray into
// loose fibres. Only colour changes: dots keep their place and count.
float furStrand(vec2 h, vec2 dir) {
  vec2 per = vec2(-dir.y, dir.x);
  float u = dot(h, per) * 230.0;
  float v = dot(h, dir) * 80.0 * mix(1.0, 0.28, uFurLength);
  float id = floor(u);
  float off = shHash(vec2(id, 3.1)) * 9.0;
  float cell = floor(v + off);
  float t = fract(v + off);
  float here = step(0.22, shHash(vec2(id, cell)));                  // some strands are missing
  float body = 1.0 - abs(fract(u) * 2.0 - 1.0);                     // round across its width
  float lenAlong = 0.45 + 0.5 * shHash(vec2(id, cell + 7.0));
  float along = smoothstep(0.0, 0.25, t) * (1.0 - smoothstep(lenAlong, lenAlong + 0.1, t));
  return here * smoothstep(0.0, 0.5, body) * along * (0.6 + 0.4 * t);
}
vec3 furFinish(vec2 h, vec3 c) {
  if (uHasImg < 0.5) return c;
  vec2 uv = vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y);
  float ang = (shNoise(uv * 4.0) + 0.5 * shNoise(uv * 9.0 + 4.0)) * 4.2;   // the way the fibres lie, a smooth flow
  vec2 dir = vec2(cos(ang), sin(ang));
  // a strand is a thin streak along dir; its tip is brighter, some strands are missing, so the pile has depth
  float s0 = furStrand(h, dir);
  vec2 lv = normalize(vec2(-0.5, 0.6)) * 0.004;
  float sl = furStrand(h + lv, dir);
  float lit = clamp(0.55 + 5.0 * (s0 - sl), 0.0, 1.6);              // a strand facing the light is bright, its far side dark
  float L = luma(c);
  vec3 under = c * 0.32;                                            // the shaded undercoat between the fibres
  vec3 tipc = mix(c, vec3(1.0), 0.1) * (1.0 + 0.4 * L);            // the tips pick up light
  vec3 col = mix(under, tipc, clamp(s0 * lit, 0.0, 1.0) * (0.5 + 0.5 * uFurPile) + (1.0 - uFurPile) * 0.45);
  // the frayed edge: where the picture is brighter than its surroundings, loose fibres break the outline
  float edge = smoothstep(0.02, 0.25, L - luma(textureLod(uImg, uv, 4.0).rgb));
  float drop = step(shHash(floor(h * 700.0) + 13.0), uFurFuzz * 0.6 * edge);
  col = mix(col, col * 0.1, drop);
  return clamp(col, 0.0, 1.0);
}
`;

// Levels, curve, hue, saturation and black & white: the studio's Effects tab, applied to the picture only
const FX = `
uniform vec4 uFx1;   // black, white, gamma, contrast
uniform vec2 uFx2;   // hue (radians), saturation
uniform float uBW;

vec3 hueRotate(vec3 c, float a) {
  float cs = cos(a), sn = sin(a);
  mat3 m = mat3(
    0.213 + cs * 0.787 - sn * 0.213, 0.213 - cs * 0.213 + sn * 0.143, 0.213 - cs * 0.213 - sn * 0.787,
    0.715 - cs * 0.715 - sn * 0.715, 0.715 + cs * 0.285 + sn * 0.140, 0.715 - cs * 0.715 + sn * 0.715,
    0.072 - cs * 0.072 + sn * 0.928, 0.072 - cs * 0.072 - sn * 0.283, 0.072 + cs * 0.928 + sn * 0.072);
  return m * c;
}

vec3 effects(vec3 c) {
  c = clamp((c - uFx1.x) / max(uFx1.y - uFx1.x, 1e-3), 0.0, 1.0);
  c = pow(c, vec3(1.0 / uFx1.z));
  c = clamp(0.5 + (c - 0.5) * (1.0 + uFx1.w), 0.0, 1.0);
  c = clamp(hueRotate(c, uFx2.x), 0.0, 1.0);
  c = clamp(mix(vec3(luma(c)), c, uFx2.y), 0.0, 1.0);
  if (uBW > 0.5) c = vec3(luma(c));
  return c;
}
// ---- PARTICLE FINISHES: per-dot looks, the dot's colour is re-lit from the picture's own data (uImg),
// ---- so they sit on the particles, not on a filtered picture. Ids: 46 NEON TUBE, 47 STIPPLE INK,
// ---- 48 REFRACT GLASS, 49 CRYSTAL, 50 CROSS HALO. A = four sliders, B = four more (see WebEngine.finishValues).
vec2 finUV(vec2 h) { return vec2(h.x / (uHalfW * 2.0) + 0.5, 0.5 - h.y); }
vec3 finHue(float x) { return clamp(abs(fract(x + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }
float finBg(vec2 p) {
  float b = 0.42 + 0.28 * (1.0 - p.y) + 0.12 * p.x;
  b += 0.55 * exp(-pow((p.x - 0.12) / 0.05, 2.0)) + 0.55 * exp(-pow((p.x - 0.88) / 0.05, 2.0));
  b += 0.3 * exp(-pow((p.y - 0.88) / 0.035, 2.0));
  return b;
}
vec3 finNeon(vec2 h, vec3 c, vec4 A, vec4 B) {
  if (uHasImg < 0.5) return c;
  vec2 uv = finUV(h);
  vec2 e = 2.0 / uTexSize;
  float gx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 1.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 1.0).rgb);
  float gy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 1.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 1.0).rgb);
  float edge = smoothstep(0.02 / max(A.y, 0.05), 0.12 / max(A.y, 0.05), length(vec2(gx, gy)));
  vec3 col = mix(finHue(A.w), finHue(B.x), uv.y);        // top colour to bottom colour
  vec3 tube = mix(col, vec3(1.0), 0.45 * edge);          // white-hot core
  return clamp(tube * edge * A.z * (0.8 + 0.7 * A.x) + col * 0.03, 0.0, 1.0);   // GLOW, DETAIL, WIDTH
}
vec3 finStipple(vec2 h, vec3 c, vec4 A) {
  float lum = luma(c);
  float r = shHash(floor(h * 260.0 * max(A.x, 0.2)));    // DENSITY: dot grid
  float keep = step(r, A.y * pow(lum, max(A.z, 0.2)));    // DOT SIZE, CONTRAST: which dots survive
  vec3 paper = vec3(0.9 + 0.05 * A.w, 0.93 - 0.05 * A.w, 1.0 - 0.12 * A.w);   // WARMTH
  return paper * keep;
}
vec3 finGlass(vec2 h, vec3 c, vec4 A) {
  if (uHasImg < 0.5) return c;
  vec2 uv = finUV(h);
  vec2 e = 4.0 / uTexSize;
  vec2 f = 8.0 / uTexSize;
  float dx = luma(textureLod(uImg, uv + vec2(e.x, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(e.x, 0.0), 2.0).rgb);
  float dy = luma(textureLod(uImg, uv + vec2(0.0, e.y), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.0, e.y), 2.0).rgb);
  float zx = textureLod(uImg, uv + vec2(f.x, 0.0), 2.0).a - textureLod(uImg, uv - vec2(f.x, 0.0), 2.0).a;
  float zy = textureLod(uImg, uv + vec2(0.0, f.y), 2.0).a - textureLod(uImg, uv - vec2(0.0, f.y), 2.0).a;
  vec3 n = normalize(vec3(-(dx + zx * 2.0) * 6.0, (dy + zy * 2.0) * 6.0, 1.0));
  float bg = finBg(uv - n.xy * A.x * 0.12);               // REFRACT: the backdrop bends through the body
  float shade = 0.85 + 0.3 * luma(c);
  float fres = pow(1.0 - n.z, 2.0);
  vec3 body = vec3(bg * 0.88, bg, bg * 1.1) * shade;
  body += fres * vec3(0.7, 0.88, 0.95) * A.w;             // RIM
  return clamp(hueRotate(body, A.z * 6.2831), 0.0, 1.0);  // HUE
}
vec3 finCrystal(vec2 h, vec3 c, vec4 A) {
  vec2 v = arVor(h * 6.0 * max(A.x, 0.2));                // FACETS: cell size
  float edge = 1.0 - smoothstep(0.0, 0.03, v.y - v.x);
  float lum = clamp(0.5 + (luma(c) - 0.5) * A.w, 0.0, 1.0);   // CONTRAST
  vec3 ice = mix(vec3(0.02, 0.05, 0.14), vec3(0.16, 0.34, 0.62), smoothstep(0.0, 0.35, lum));
  ice = mix(ice, vec3(0.62, 0.82, 0.97), smoothstep(0.35, 0.7, lum));
  ice = mix(ice, vec3(1.0), smoothstep(0.7, 1.0, lum));
  return clamp(hueRotate(ice + edge * A.y * 0.4, A.z * 6.2831), 0.0, 1.0);   // BEVEL, HUE
}
vec3 finCross(vec2 h, vec3 c, vec4 A, vec4 B) {
  if (uHasImg < 0.5) return c;
  vec2 uv = finUV(h);
  float sp = (1.0 + 3.0 * A.x) / uTexSize.x;              // LENGTH: spacing of the trail samples
  float acc = 0.0;
  for (int k = 0; k < 14; k++) {
    float fk = float(k);
    float l = smoothstep(0.55, 0.95, luma(textureLod(uImg, uv - vec2(fk * sp * 4.0, 0.0), 1.0).rgb));
    acc += l * pow(0.82, fk);                             // light from the left streams right
  }
  vec3 col = finHue(0.02 + 0.5 * uv.y + A.w);             // band colour: warm top, cyan bottom
  float lum = luma(c);
  vec3 body = c * 0.18 * B.z;                             // SUBJECT: the figure stays dark
  return clamp(body + col * acc * A.y * 0.5 + col * acc * B.x * 0.25 + vec3(B.y * lum * 0.2), 0.0, 1.0);   // LASERS, BLOOM, HAZE
}
// GLASS LINE (id 51): vertical refracted light streaks. Columns of varying width, each a translucent band,
// wave-bent by a slow sine over height; the picture's own luminance at the bent position keeps the structure.
// Palette: icy blue, lavender, pale cyan, warm champagne. Grain and glow are per-dot.
float lsHash(float x) { return fract(sin(x * 127.1) * 43758.5453); }
vec3 lsPalette(float t) {
  vec3 blue = vec3(0.55, 0.68, 0.95);
  vec3 lav = vec3(0.72, 0.62, 0.92);
  vec3 cyan = vec3(0.70, 0.92, 0.95);
  vec3 champ = vec3(1.0, 0.9, 0.74);
  t = fract(t);
  if (t < 0.33) return mix(blue, lav, t / 0.33);
  if (t < 0.66) return mix(lav, cyan, (t - 0.33) / 0.33);
  return mix(cyan, champ, (t - 0.66) / 0.34);
}
vec3 finLine(vec2 h, vec3 c, vec4 A, vec4 B) {
  if (uHasImg < 0.5) return c;
  vec2 uv = finUV(h);
  // refraction: the picture's own light bends the streaks, on top of the slow wave
  float lx = luma(textureLod(uImg, uv + vec2(0.015, 0.0), 2.0).rgb) - luma(textureLod(uImg, uv - vec2(0.015, 0.0), 2.0).rgb);
  float wave = A.x * 0.035 * sin(uv.y * 14.0 + sin(uv.y * 5.0) * 2.0) + lx * 0.05 * (0.3 + A.x);   // WAVE: bends the streaks
  float xw = uv.x + wave;
  float cols = mix(8.0, 36.0, A.y);                                         // STREAKS: how many bands
  float soft = mix(0.3, 0.9, B.z);                                          // SOFT: blurred edges
  // the picture's light at the bent position: the structure stays readable through the glass
  float L = luma(textureLod(uImg, vec2(clamp(xw, 0.0, 1.0), uv.y), 2.0).rgb);
  vec3 acc = vec3(0.0);
  float tintPal = 0.0;
  // two layers of streaks, a broad one and a finer one at another phase, so the glass has depth
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float cx = xw * cols * (1.0 + 1.3 * fk) + 0.41 * fk;
    float id = floor(cx);
    float f = fract(cx);
    float rnd = lsHash(id + 1.0 + 17.0 * fk);
    float width = mix(0.45, 0.95, lsHash(id * 3.7 + 2.0 + fk));             // varying widths, broad bands
    float d = abs(f - 0.5);
    float streak = 1.0 - smoothstep(width * 0.5, width * 0.5 + soft, d);
    float pal = rnd * 0.8 + uv.y * 0.35 + B.y + 0.31 * fk;                  // HUE: slides the palette
    tintPal += pal * (1.0 - 0.5 * fk);
    // dispersion: red, green and blue read the palette a little apart, like light through glass
    vec3 tint = vec3(lsPalette(pal + 0.03).r, lsPalette(pal).g, lsPalette(pal - 0.03).b);
    vec3 band = tint * (0.35 + 0.75 * L) * (0.55 + 0.45 * rnd);
    // a bright rim where the streak turns over, like a bevel catching light
    float rim = smoothstep(width * 0.5 - 0.12, width * 0.5, d) * (1.0 - smoothstep(width * 0.5, width * 0.5 + 0.1, d));
    float wk = 1.0 - 0.55 * fk;
    acc += (band * streak + vec3(1.0, 0.97, 0.92) * rim * (0.12 + 0.25 * L)) * wk;
  }
  vec3 tint0 = lsPalette(tintPal * 0.6);
  // translucent layering: a second, offset band that blends with the first
  float f2 = fract(xw * cols * 0.5 + 0.37);
  vec3 band2 = lsPalette(tintPal * 0.6 + 0.25) * (1.0 - abs(f2 - 0.5) * 1.6) * 0.35;
  vec3 col = acc * 0.8 + band2 * (0.4 + 0.6 * L);
  // glow: a soft lift of the whole column field
  col += tint0 * B.x * 0.18 * (0.4 + L);
  // grain: a fine per-dot film noise
  float g = (shHash(floor(h * 480.0)) - 0.5) * A.z * 0.25;
  col = clamp(col + g, 0.0, 1.0);
  // translucent field: a pale lift under every dot, so no black holes in the streaks
  col = max(col, tint0 * 0.28 + 0.1);
  return clamp(mix(c, col, A.w), 0.0, 1.0);                                  // AMOUNT
}

vec3 finDispatch(vec2 h, vec3 c, float id, vec4 A, vec4 B) {
  int i = int(id + 0.5);
  if (i == 46) return finNeon(h, c, A, B);
  if (i == 47) return finStipple(h, c, A);
  if (i == 48) return finGlass(h, c, A);
  if (i == 49) return finCrystal(h, c, A);
  if (i == 50) return finCross(h, c, A, B);
  if (i == 51) return finLine(h, c, A, B);
  return c;
}

`;

const POINTS = `
void main() {
  // MORPH: the dot moves from its place in the old picture to its place in the new one.
  uint id = uint(gl_VertexID);
  float morphing = step(2.5, uRole);
  float e = clamp(uMorph + (rnd(id, 9u) - 0.5) * 0.4, 0.0, 1.0);
  e = smoothstep(0.0, 1.0, e) * morphing;
  vec3 home = mix(aHome, aHome2, e);
  vec3 mc = mix(aMeta.rgb, aMeta2.rgb, e);

  float alpha, streaming;
  vec2 dirP;
  vec2 w = place(id, home, luma(mc), 0.0, 1.0, alpha, streaming, dirP);
  gl_Position = toClip(w, home.z);

  // IMAGE dots get the Effects tab. DRIFTING dots get particle saturation instead.
  // streaming is 0 on the picture and 1 on the drifting particles, so the two blend smoothly.
  vec3 c = tint(mix(effects(mc), partSat(mc), streaming));
  // METAL: the chrome finish on the picture's dots (drifting dots keep their colour)
  if (uChrome > 0.5) c = mix(c, hueRotate(chromeFinish(home.xy, c), uChromeHue), 1.0 - streaming);
  if (uPrism > 0.5) c = mix(c, prismaticFinish(home.xy, c), 1.0 - streaming);
  if (uAura > 0.5) c = mix(c, auraFinish(home.xy, c), 1.0 - streaming);
  if (uEcstasy > 0.5) c = mix(c, ecstasyFinish(home.xy, c), 1.0 - streaming);
  if (uBlight > 0.5) c = mix(c, blightFinish(home.xy, c), 1.0 - streaming);
  if (uRedmet > 0.5) c = mix(c, redmetFinish(home.xy, c), 1.0 - streaming);
  if (uC2On > 0.5) c = mix(c, chroma2Finish(home.xy, c), 1.0 - streaming);
  if (uConv > 0.5) c = mix(c, convulsionsFinish(home.xy, c), 1.0 - streaming);
  if (uSoftword > 0.5) c = mix(c, softwordFinish(home.xy, c), 1.0 - streaming);
  if (uLined > 0.5) c = mix(c, linedFinish(home.xy, c), 1.0 - streaming);
  if (uBlood > 0.5) c = mix(c, bloodFinish(home.xy, c), 1.0 - streaming);
  if (uShake > 0.5) c = mix(c, shakeFinish(home.xy, c), 1.0 - streaming);
  if (uFur > 0.5) c = mix(c, furFinish(home.xy, c), 1.0 - streaming);
  if (uAr > 0.5) c = mix(c, aranciaFinish(home.xy, c), 1.0 - streaming);
  if (uRock > 0.5) c = mix(c, rockFinish(home.xy, c), 1.0 - streaming);
  if (uCumulus > 0.5) c = mix(c, cumulusFinish(home.xy, c), 1.0 - streaming);
  if (uBnOn > 0.5) c = mix(c, blendFinish(home.xy, c), 1.0 - streaming);
  if (uGlassGreen > 0.5) c = mix(c, glassGreenFinish(home.xy, c), 1.0 - streaming);
  if (uCandy > 0.5) c = mix(c, candyFinish(home.xy, c), 1.0 - streaming);
  if (uCabr > 0.5) c = mix(c, cabrFinish(home.xy, c), 1.0 - streaming);
  if (uFin > 0.5) c = mix(c, finDispatch(home.xy, c, uFin, uFinA, uFinB), 1.0 - streaming);
  float lum = luma(c);

  // PULSE scan: a wave of light travels through the depth, front to back, and lights the dots it passes
  float pulse = 0.0;
  if (uScanOn > 0.5 && uScanMode > 5.5) {
    pulse = glint(home.xy, lum) * (uScanLevel / 3.0);
    c = clamp(c + (uLightOn > 0.5 ? uLightCol : vec3(1.0)) * pulse * (0.22 + 0.4 * lum), 0.0, 1.0);
  } else if (uScanOn > 0.5) {
    vec2 ld = normalize(uDir + vec2(1e-4, 0.0));
    float g = scanBand(w, ld, uScan, uScanMode, uScanCenter, home.z, uZScale, lum);
    c += (uLightOn > 0.5 ? uLightCol : vec3(1.0)) * g * (0.12 + 0.4 * lum);
  }
  // TRAIL SIZE: drifting dots are sized by it. The pulse makes the lit dots bigger.
  gl_PointSize = mix(uPointPx, max(1.0, uPointPx * uTrailSize), streaming) + pulse * 0.8;
  if (uCabr > 0.5) gl_PointSize = max(gl_PointSize, uPointPx * 1.7);

  // Screen blending k overlapping dots gives 1-(1-o)^k; pick o so the stack lands on the source colour
  vec3 cb = clamp(c * uBright, 0.0, 1.0);
  vec3 o = 1.0 - pow(1.0 - cb, vec3(aMeta.a * 5.0 / max(uCover, 0.25)));
  float opacity = mix(uOpacity, 1.0, streaming); // OPACITY is for the image only
  vCol = o * alpha * (1.0 - 0.3 * streaming) * opacity * (1.0 + pulse * 0.3);
}
`;

const TRAILS = `
void main() {
  // One trail per particle: a fixed length back along the drift direction, so trails show at any FLOW,
  // not only near the maximum. Live they are GL lines (always 1 px). An export at a larger size draws them
  // as quads uLineW wide, so the trails grow with the picture like the dots do (4 vertices: head, head, tail, tail).
  bool strip = uLineW > 1.25;
  bool tail = strip ? gl_VertexID >= 2 : gl_VertexID == 1;
  float side = (gl_VertexID & 1) == 0 ? -1.0 : 1.0;
  uint id = uint(gl_InstanceID);
  // TRAIL AMOUNT: 0..2, where 1 keeps half of the particles
  // EMITTERS: the trails shed by region too. A region with weight 0 has no trails; 2 has up to twice the share.
  float regionK = uEmitOn > 0.5 ? clamp(regionWeight(aHome.xy), 0.0, 2.0) : 1.0;
  if (rnd(id, 6u) > uTrailAmount * 0.5 * regionK) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vCol = vec3(0.0);
    return;
  }
  // LENGTH VARIETY (EMITTERS): 1 = no two streaks the same length, 0 = all the same
  float lenVar = mix(1.0, 0.4 + rnd(id, 5u), uEmitOn > 0.5 ? uEmitX.z : 1.0);
  float luminance = luma(aMeta.rgb);

  float alpha, streaming;
  vec2 dirT;
  vec2 head = place(id, aHome, luminance, 0.0, 1.0, alpha, streaming, dirT);
  if (streaming < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vCol = vec3(0.0);
    return;
  }
  // TRAIL DIRECTION: turn the tail away from the drift path by uTrailAngle
  // Positive length: the tail runs back along the particle's own path and stops at its home pixel.
  // Negative length: the tail runs forward along the drift direction.
  float L = uTrailLen * lenVar;
  vec2 disp = head - aHome.xy;
  vec2 back = L >= 0.0 ? -normalize(disp + vec2(1e-6)) * min(L, length(disp)) : -dirT * L;
  // TURN (EMITTERS): each trail leans a tiny random angle off the common direction
  float turn = uEmitOn > 0.5 ? (rnd(id, 12u) - 0.5) * uEmitX.w * 0.35 : 0.0;
  float ca = cos(uTrailAngle + turn), sa = sin(uTrailAngle + turn);
  vec2 tailW = head + vec2(back.x * ca - back.y * sa, back.x * sa + back.y * ca);
  gl_Position = toClip(tail ? tailW : head, aHome.z);
  if (strip) {
    // Push the two vertices of each end apart, across the trail, by half the width in px
    vec2 a = toClip(head, aHome.z).xy * uView * 0.5;
    vec2 b = toClip(tailW, aHome.z).xy * uView * 0.5;
    vec2 d = b - a;
    vec2 dir = d / max(length(d), 1e-4);
    gl_Position.xy += vec2(-dir.y, dir.x) * side * (uLineW * 0.43) / (uView * 0.5); // 0.43 = half of 0.86: matches a 1 px GL line's coverage
  }
  // Trails carry no Effects: only particle saturation and the light tint. Head bright, tail tapers with detail.
  // Thinner than 1.25 px they stay 1 px lines, so the brightness drops with the width instead.
  float tailK = mix(0.22, 0.04, uTrailDetail);
  float gain = strip ? 1.0 : min(uLineW, 1.25);
  vCol = tint(partSat(aMeta.rgb)) * alpha * (tail ? tailK : 0.3) * uTrailGain * gain * uTrailFade;
}
`;

const FRAG = `#version 300 es
precision mediump float;
in vec3 vCol;
out vec4 o;
void main() { o = vec4(vCol, 1.0); }
`;

// CELL LOOKS: one instance per grid cell (HALFTONE, MOSAIC, DITHER, ASCII). A cell is treated as
// a particle (place()), so flow, pointer, burst, scan and pulse all act on it, but its colour and tone come
// from the picture under the whole cell, so every cell is one clean value.
const CELLS = `
uniform vec4 uGrid;         // nx, ny, cell width, cell height (world units)
uniform float uGap;         // cell looks: share of each cell left empty between the particles
uniform float uGridAng;     // radians, the grid turned about the picture centre
uniform float uLayer;       // 0 the picture, 1 the cells that have drifted off it
uniform vec2 uLv;           // AUTO LEVELS: brightness range stretched to 0..1
uniform float uColorMode;   // 0 SOURCE, 1 MONO, 2 DUO
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uInvert;
uniform float uStyle;       // 1 HALFTONE, 2 MOSAIC, 3 DITHER, 4 ASCII
uniform vec4 uSP;           // settings of the look
uniform vec4 uSP2;          // ASCII glyph count, HALFTONE RING edge tint, GLASS palette levels
uniform vec4 uMix;          // HALFTONE RING colour weights: green, yellow, white, grey

out vec2 vUv;               // 0..1 across the cell
out vec3 vInk;

// THERMAL and ACID colour the cell from its brightness (colour modes 3 and 4)
vec3 thermalRamp(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.0, 0.0, 0.18), vec3(0.45, 0.0, 0.55), smoothstep(0.0, 0.3, t));
  c = mix(c, vec3(0.95, 0.15, 0.1), smoothstep(0.25, 0.55, t));
  c = mix(c, vec3(1.0, 0.85, 0.1), smoothstep(0.5, 0.8, t));
  return mix(c, vec3(1.0), smoothstep(0.78, 1.0, t));
}
vec3 acidRamp(float t) {
  return 0.5 + 0.5 * cos(6.28318 * (t * 1.1 + vec3(0.0, 0.33, 0.67)));
}
vec3 rampColour(float t, float mode) {
  return mode < 3.5 ? thermalRamp(t) : acidRamp(t);
}
// BEAD RAMP: brightness through the colours of the reference mosaic (near black, indigo, lavender, periwinkle, ice white),
// with soft patches of pink, blue and cyan and a few rare glints, so any picture takes on the same light and colour.
const vec3 BR_C[10] = vec3[10](vec3(0.071, 0.067, 0.075), vec3(0.157, 0.137, 0.231), vec3(0.243, 0.212, 0.369), vec3(0.380, 0.302, 0.451), vec3(0.439, 0.392, 0.569),
                               vec3(0.537, 0.494, 0.686), vec3(0.576, 0.620, 0.820), vec3(0.651, 0.812, 0.894), vec3(0.812, 0.843, 0.898), vec3(0.86, 0.87, 0.92));
const float BR_T[10] = float[10](0.0, 0.12, 0.24, 0.34, 0.44, 0.54, 0.64, 0.76, 0.88, 1.0);
float beadNoise(vec2 p, uint salt) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  uint b = uint(i.x) + uint(i.y) * 2048u;
  return mix(mix(rnd(b, salt), rnd(b + 1u, salt), f.x), mix(rnd(b + 2048u, salt), rnd(b + 2049u, salt), f.x), f.y);
}
vec3 beadRamp(float tone, ivec2 ij, uint id) {
  vec2 g = vec2(ij);
  float t = clamp(tone + (rnd(id, 11u) - 0.5) * 0.07, 0.0, 1.0);          // a little sparkle from cell to cell
  t = floor(t * 13.0 + 0.5) / 13.0;                                        // flat steps: each bead is one clean colour of the ramp, not a smooth blend
  vec3 c = BR_C[9];
  for (int k = 0; k < 9; k++) {
    if (t <= BR_T[k + 1]) { c = mix(BR_C[k], BR_C[k + 1], (t - BR_T[k]) / (BR_T[k + 1] - BR_T[k])); break; }
  }
  float pink = smoothstep(0.56, 0.68, beadNoise(g / 6.0, 21u)) * smoothstep(0.22, 0.4, t) * (1.0 - smoothstep(0.82, 0.96, t));
  c = mix(c, mix(vec3(0.722, 0.439, 0.580), vec3(0.812, 0.682, 0.733), smoothstep(0.5, 0.85, t)), pink);
  float blue = smoothstep(0.55, 0.67, beadNoise(g / 7.0 + 31.0, 22u)) * smoothstep(0.25, 0.4, t) * (1.0 - smoothstep(0.55, 0.75, t));
  c = mix(c, vec3(0.349, 0.459, 0.769), blue);
  float cyan = smoothstep(0.58, 0.7, beadNoise(g / 5.0 + 57.0, 23u)) * smoothstep(0.5, 0.68, t) * (1.0 - smoothstep(0.93, 1.0, t));
  c = mix(c, mix(vec3(0.392, 0.753, 0.898), vec3(0.62, 0.92, 0.95), smoothstep(0.75, 0.95, t)), cyan);
  float glint = step(rnd(id, 12u), 0.012 * t * t);                      // rare yellow and magenta glints on the bright parts
  c = mix(c, rnd(id, 13u) < 0.5 ? vec3(0.95, 0.88, 0.35) : vec3(0.93, 0.25, 0.63), glint);
  float lc = dot(c, vec3(0.299, 0.587, 0.114));
  return clamp(mix(vec3(lc), c, 1.35), 0.0, 1.0);                          // punchier: the reference beads are saturated, not milky
}
out vec3 vBg;
out float vTone;
out float vFade;
out float vRnd;             // a random number per cell, for work that should differ a little from cell to cell
out vec4 vEdge;             // MOSAIC outline: left, right, bottom, top border a cell of another brightness
flat out ivec2 vCell;

float toneOf(vec3 c) {
  float t = clamp((luma(c) - uLv.x) / max(uLv.y - uLv.x, 0.05), 0.0, 1.0);
  return mix(t, 1.0 - t, uInvert);
}
float toneAt(vec2 uv, float lod) { return toneOf(effects(textureLod(uImg2, uv, lod).rgb)); }
void main() {
  int nx = int(uGrid.x + 0.5);
  int id = gl_InstanceID;
  ivec2 ij = ivec2(id % nx, id / nx);
  vec2 cw = uGrid.zw;
  float ca = cos(uGridAng), sa = sin(uGridAng);
  mat2 R = mat2(ca, sa, -sa, ca);
  // The grid is laid so the middle of the picture is the middle of a cell: with a cell boundary exactly on the centre line a 1 px dark seam
  // ran down the picture on some window sizes and cell sizes
  vec2 evenShift = 0.5 * (vec2(1.0) - mod(floor(uGrid.xy + 0.5), 2.0));
  vec2 local = (vec2(ij) + 0.5 + evenShift - 0.5 * uGrid.xy) * cw;
  vec2 c = R * local;
  float aspect = uHalfW * 2.0;
  vCell = ij;
  vUv = vec2(0.0);
  vInk = vec3(0.0);
  vBg = vec3(0.0);
  vTone = 0.0;
  vFade = 0.0;
  vEdge = vec4(0.0);

  // Outside the picture
  if (abs(c.x) > uHalfW + 0.5 * cw.x || abs(c.y) > 0.5 + 0.5 * cw.y) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  // The picture under the whole cell (mip level = cell size in texels), mixed old to new during a morph
  // BRICKS (GLASS tiles): neighbouring cells join into random multi-cell bricks. A brick takes the colour at its centre.
  // The grid is cut into blocks of 4 x 2 cells, each block into 2 x 2 halves, each half into 2 x 1 or 1 x 2 pieces, by hash.
  vec2 cs = c;
  vec4 join = vec4(0.0);                                  // left, right, bottom, top: the side touches the same brick
  if (uStyle > 53.5 && uStyle < 54.5 && uMix.x > 0.0) {
    uint seed = uint(uMix.z + 0.5) * 16u;
    ivec2 lc = ivec2(ij.x & 3, ij.y & 1);
    ivec2 b4 = ivec2(ij.x >> 2, ij.y >> 1);
    ivec2 o = ij;
    ivec2 sz = ivec2(1, 1);
    if (rnd(uint(b4.x + b4.y * 1024), seed + 1u) < uMix.x * 0.12) {
      o = ivec2(b4.x * 4, b4.y * 2);
      sz = ivec2(4, 2);
    } else {
      ivec2 b2 = ivec2(b4.x * 2 + (lc.x >> 1), b4.y);
      uint k2 = uint(b2.x + b2.y * 2048);
      if (rnd(k2, seed + 2u) < uMix.x * 0.5) {
        o = b2 * 2;
        sz = ivec2(2, 2);
      } else if (rnd(k2, seed + 3u) < uMix.x) {
        if (rnd(k2, seed + 4u) < 0.5) { o = ivec2(b2.x * 2, ij.y); sz = ivec2(2, 1); }
        else { o = ivec2(ij.x, b2.y * 2); sz = ivec2(1, 2); }
      }
    }
    if (sz.x * sz.y > 1) {                                // a brick only joins cells of one colour; otherwise it falls back to single tiles
      float lq = log2(max(0.5 * (cw.x + cw.y) * uTexSize.y, 1.0)) * 0.4;
      vec3 first = vec3(0.0);
      bool same = true;
      for (int dy = 0; dy < 2; dy++) {
        for (int dx = 0; dx < 4; dx++) {
          if (dx < sz.x && dy < sz.y) {
            vec2 cp = R * ((vec2(o + ivec2(dx, dy)) + 0.5 - 0.5 * uGrid.xy) * cw);
            vec3 cl = textureLod(uImg, vec2(cp.x / aspect + 0.5, 0.5 - cp.y), lq).rgb;
            if (dx == 0 && dy == 0) first = cl; else if (distance(cl, first) > 0.15) same = false;
          }
        }
      }
      if (!same) { o = ij; sz = ivec2(1, 1); }
    }
    ivec2 pi = ij - o;
    join = vec4(float(pi.x > 0), float(pi.x < sz.x - 1), float(pi.y > 0), float(pi.y < sz.y - 1));
    cs = c + R * ((vec2(o) + 0.5 * vec2(sz) - vec2(ij) - 0.5) * cw);
  }
  // TILE PATTERNS: neighbouring tiles of nearly the same light join into one bigger tile (4 x 4, else 2 x 2 cells), so a flat area is a few large tiles, not many small ones.
  // The block takes its light at its centre; its pattern is drawn across the whole block in the fragment.
  ivec2 tlO = ij;
  int tlN = 1;
  if (uStyle > 54.5 && uStyle < 55.5 && uMix.x > 0.0) {
    float tlq = log2(max(0.5 * (cw.x + cw.y) * uTexSize.y, 1.0)) * 0.4;
    float thr = mix(0.03, 0.22, uMix.x);
    for (int tn = 4; tn >= 2; tn -= 2) {
      if (tlN == 1) {
        ivec2 o4 = (ij / tn) * tn;
        if (o4.x + tn <= int(uGrid.x + 0.5) && o4.y + tn <= int(uGrid.y + 0.5)) {
          float lo = 1e3;
          float hi = -1e3;
          for (int dy = 0; dy < 4; dy++) {
            for (int dx = 0; dx < 4; dx++) {
              if (dx < tn && dy < tn) {
                vec2 cp = R * ((vec2(o4 + ivec2(dx, dy)) + 0.5 - 0.5 * uGrid.xy) * cw);
                float ll = luma(textureLod(uImg, vec2(cp.x / aspect + 0.5, 0.5 - cp.y), tlq).rgb);
                lo = min(lo, ll);
                hi = max(hi, ll);
              }
            }
          }
          if (hi - lo < thr) { tlN = tn; tlO = o4; }
        }
      }
    }
    if (tlN > 1) cs = c + R * ((vec2(tlO) + 0.5 * float(tlN) - vec2(ij) - 0.5) * cw);
  }
  vec4 tlE = vec4(vec2(ij - tlO), float(tlN), 0.0);
  vec2 uv = vec2(cs.x / aspect + 0.5, 0.5 - cs.y);
  float lod = log2(max(0.5 * (cw.x + cw.y) * uTexSize.y, 1.0));
  if (tlN > 1) lod += log2(float(tlN));                    // a joined tile reads the picture over its whole area
  if (int(uStyle + 0.5) == 52) lod = max(lod - 1.3, 0.0);   // STITCH: a thread takes the colour near the middle of its cell, so flat areas stay crisp
  float morphing = step(2.5, uRole);
  float e = smoothstep(0.0, 1.0, clamp(uMorph + (rnd(uint(id), 9u) - 0.5) * 0.4, 0.0, 1.0)) * morphing;
  float lodS = (uStyle > 53.5 && uStyle < 54.5 && uSP2.w > 0.5) ? lod * 0.4 : lod;   // a palette look reads the picture sharply, so a rim does not blend into a third colour
  vec4 t = mix(textureLod(uImg, uv, lodS), textureLod(uImg2, uv, lodS), e);
  vec3 mc = t.rgb;
  float z = t.a - 0.5;

  float alpha, streaming;
  vec2 dirP;
  vec2 w = place(uint(id), vec3(c, z), luma(mc), 0.0, uLayer, alpha, streaming, dirP);
  if (uLayer > 0.5 && streaming < 0.02) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec3 col = tint(mix(effects(mc), partSat(mc), streaming));
  float lum = luma(col);
  float pulse = 0.0;
  if (uScanOn > 0.5 && uScanMode > 5.5) {
    pulse = glint(c, lum) * (uScanLevel / 3.0);
    col = clamp(col + (uLightOn > 0.5 ? uLightCol : vec3(1.0)) * pulse * (0.22 + 0.4 * lum), 0.0, 1.0);
  } else if (uScanOn > 0.5) {
    vec2 ld = normalize(uDir + vec2(1e-4, 0.0));
    float g = scanBand(w, ld, uScan, uScanMode, uScanCenter, z, uZScale, lum);
    col += (uLightOn > 0.5 ? uLightCol : vec3(1.0)) * g * (0.12 + 0.4 * lum);
  }
  vec3 cb = clamp(col * uBright, 0.0, 1.0);
  if (int(uStyle + 0.5) == 52 && dot(cb, vec3(0.299, 0.587, 0.114)) < uSP2.y) {   // STITCH: a cell as dark as the empty background gets no stitch and no cloth
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float tone = toneOf(col);
  float opacity = mix(uOpacity, 1.0, streaming);
  vFade = alpha * (1.0 - 0.3 * streaming) * opacity * (1.0 + pulse * 0.3);
  if (int(uStyle + 0.5) == 52) vFade *= 1.0 - smoothstep(0.02, 0.15, streaming);   // STITCH: a stitch stays on its cloth square; no cell drifts off
  vTone = tone;
  vRnd = rnd(uint(id), 11u);
  if (int(uStyle + 0.5) == 55) vRnd = rnd(uint(tlO.x + tlO.y * 4096), 11u);   // TILE PATTERNS: one random number for the whole joined tile
  // The gap: the quad shrinks inside its cell and the shape fills the quad, so empty space shows between particles
  cw *= 1.0 - uGap;

  // Ink: the cell's colour at full value (the shape carries the brightness), or the chosen ink
  vec3 hue = cb / max(max(cb.r, cb.g), max(cb.b, 1e-3));
  vInk = uColorMode < 0.5 ? hue : uInk;
  if (uColorMode > 2.5) vInk = rampColour(tone, uColorMode);   // THERMAL, ACID: the colour comes from the brightness
  vBg = (uColorMode > 1.5 && uColorMode < 2.5) ? uPaper : vec3(0.0);

  int st = int(uStyle + 0.5);
  if (st == 22 || st == 8 || st == 52 || st == 53 || st == 54) vInk = cb;    // PIXEL ART, GLASS and STITCH: the true colour of the cell
  if (st == 54) vEdge = join;
  if (st == 55) vEdge = tlE;
  if (st == 8 && uMix.x > 0.0) {                     // BEAD TILES COLOUR POP: saturation and contrast pushed
    float lb = dot(vInk, vec3(0.299, 0.587, 0.114));
    vec3 pk = clamp(mix(vec3(lb), vInk, 1.0 + 1.1 * uMix.x), 0.0, 1.0);
    vInk = clamp((pk - 0.5) * (1.0 + 0.45 * uMix.x) + 0.5, 0.0, 1.0);
  }
  if (st == 8 && uSP2.z < 31.5) vInk = floor(cb * (uSP2.z - 1.0) + 0.5) / (uSP2.z - 1.0);   // PALETTE: levels per colour channel, 32 keeps every colour
  if (st == 52 && uSP2.z < 31.5) {                   // STITCH: floss shades. The brightness snaps to a few steps and the hue stays, so cream stays cream
    float lc = dot(cb, vec3(0.299, 0.587, 0.114));
    float lq = floor(lc * (uSP2.z - 1.0) + 0.5) / (uSP2.z - 1.0);
    vInk = clamp(cb * (lq / max(lc, 1e-3)), 0.0, 1.0);
  }
  if (st == 53) {
    // RAMP: a picture with colour keeps its own hues (punched up, then snapped to the reference palette in the fragment);
    // a grey or flat picture takes the reference's colours by brightness
    vec3 rc = beadRamp(tone, ij, uint(id));
    float chroma = max(max(cb.r, cb.g), cb.b) - min(min(cb.r, cb.g), cb.b);
    vec3 pc = clamp(mix(vec3(luma(cb)), cb, uMix.y), 0.0, 1.0);   // COLOUR: saturation of the bead
    vInk = mix(rc, pc, smoothstep(0.004, 0.02, chroma));
  }
  if (st == 1 && uSP.x > 7.5) {
    // HALFTONE RING: dark to light ink through a saturated mid, so a mono ramp keeps its colour in the mid tones.
    // Cells beside a darker neighbour (the subject's rim) take an orange edge tint, EDGE TINT amount.
    vec3 lo = uPaper;
    vec3 hi = uInk;
    vec3 mid = mix(lo, hi, 0.5);
    mid = vec3(0.30, 0.80, 0.10);                    // REFERENCE colours: a pure green in the mid tones
    float tt = pow(clamp(tone, 0.0, 1.0), 2.2);      // a bright picture still spends most cells in the dark and mid greens
    // WEIGHTS: the tone range is shared out between green, yellow and white in the ratio of their sliders
    float wsum = max(uMix.x + uMix.y + uMix.z, 1e-3);
    float p1 = 0.03 + 0.82 * uMix.x / wsum;
    float p2 = 0.03 + 0.82 * (uMix.x + uMix.y) / wsum;
    vec3 col2 = mix(lo, mid, smoothstep(0.03, p1 + 1e-3, tt));
    col2 = mix(col2, vec3(1.0, 0.90, 0.05), smoothstep(p1, p2 + 1e-3, tt));
    vInk = mix(col2, vec3(1.0), smoothstep(p2, p2 + 0.15, tt));   // pure white in the lights
    // GREY: this share of the lighter cells loses its colour
    vInk = mix(vInk, vec3(luma(vInk) * 1.05), step(rnd(uint(id), 5u), uMix.w * smoothstep(0.15, 0.8, tt)));
    vBg = vec3(0.0);
    if (uSP2.y > 0.0) {
      float reach = 1.0 + 3.0 * uSP2.y;               // ORANGE slider: how many cells away a darker neighbour still counts
      vec2 dx = R * vec2(cw.x * reach, 0.0);
      vec2 dy = R * vec2(0.0, cw.y * reach);
      vec2 ux = vec2(dx.x / aspect, -dx.y);
      vec2 uy = vec2(dy.x / aspect, -dy.y);
      vec4 dark = step(0.22, tone - vec4(toneAt(uv - ux, lod), toneAt(uv + ux, lod), toneAt(uv - uy, lod), toneAt(uv + uy, lod)));
      float tc = clamp(tone, 0.0, 1.0);
      vInk = mix(vInk, mix(vec3(1.0, 0.42, 0.05), vec3(1.0, 0.7, 0.1), tc * tc * tc * 0.6) * (0.45 + 0.55 * tc), max(max(dark.x, dark.y), max(dark.z, dark.w)));
    }
  }
  if (st == 1 && uSP.x > 7.5 && uSP2.x > 0.5) vInk = clamp(cb, 0.0, 1.0);   // RING colours FROM THE IMAGE: each ring keeps the picture's colour
  if (st == 2) {
    // MOSAIC: flat colour, optionally limited to a few levels per channel
    float lv = uSP.x;
    bool smooth_ = lv >= 31.5;
    vec3 q = smooth_ ? cb : floor(cb * (lv - 1.0) + 0.5) / (lv - 1.0);
    if (uInvert > 0.5) q = 1.0 - q;
    float qt = smooth_ ? tone : floor(tone * (lv - 1.0) + 0.5) / (lv - 1.0);
    vInk = uColorMode < 0.5 ? q : (uColorMode < 1.5 ? uInk * qt : (uColorMode < 2.5 ? mix(uPaper, uInk, qt) : rampColour(qt, uColorMode)));
    if (uSP.w > 0.0) {
      vec2 dx = R * vec2(cw.x, 0.0);
      vec2 dy = R * vec2(0.0, cw.y);
      vec2 ux = vec2(dx.x / aspect, -dx.y);
      vec2 uy = vec2(dy.x / aspect, -dy.y);
      vEdge = step(0.12, abs(vec4(toneAt(uv - ux, lod), toneAt(uv + ux, lod), toneAt(uv - uy, lod), toneAt(uv + uy, lod)) - tone));
    }
  } else if (st == 21) {
    // STIPPLE: the light of each quarter of the cell, so every quarter can hold a dot of its own grey
    vec2 dx = R * vec2(cw.x * 0.25, 0.0);
    vec2 dy = R * vec2(0.0, cw.y * 0.25);
    vec2 ux = vec2(dx.x / aspect, -dx.y);
    vec2 uy = vec2(dy.x / aspect, -dy.y);
    float ql = max(lod - 1.0, 0.0);
    vEdge = vec4(toneAt(uv - ux - uy, ql), toneAt(uv + ux - uy, ql), toneAt(uv - ux + uy, ql), toneAt(uv + ux + uy, ql));
  } else if (st == 22) {
    // PIXEL ART outline: a cell with a brighter neighbour sits on the dark side of an edge and is drawn in a dark shade
    vec2 dx = R * vec2(cw.x, 0.0);
    vec2 dy = R * vec2(0.0, cw.y);
    vec2 ux = vec2(dx.x / aspect, -dx.y);
    vec2 uy = vec2(dy.x / aspect, -dy.y);
    vEdge = step(0.3, vec4(toneAt(uv - ux, lod), toneAt(uv + ux, lod), toneAt(uv - uy, lod), toneAt(uv + uy, lod)) - tone);
  }

  // Corners of the cell, a little oversize so neighbours overlap; the fragment keeps only its own cell
  int v = gl_VertexID;
  vec2 corner = vec2(float(v & 1), float(v >> 1));
  vec2 q = (corner - 0.5) * 1.06;
  vUv = q + 0.5;
  gl_Position = toClip(w + R * (q * cw), z);
}
`;

const CELL_FRAG = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
in vec3 vInk;
in vec3 vBg;
in float vTone;
in float vFade;
in float vRnd;
in vec4 vEdge;
flat in ivec2 vCell;
uniform float uStyle;
uniform float uColorMode;
uniform vec4 uSP;
uniform vec3 uPalArt[24];   // PIXEL ART palette
uniform vec4 uSP2;
uniform vec4 uMix;                // GLASS tiles: bricks, stud, shuffle, empty field
uniform vec4 uGrid;     // nx, ny, cell width, cell height: the RINGS pattern needs the cell's place on the grid
uniform sampler2D uAtlas;   // ASCII glyphs: 16 columns, one row per ramp, each glyph 16 x 32 px
out vec4 o;

float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// Triangular remap of a uniform value to [0,1], centred on 0.5: removes the banding of a plain threshold (Wronski)
float triRemap(float u) { return u < 0.5 ? sqrt(u * 0.5) : 1.0 - sqrt((1.0 - u) * 0.5); }

// Oklab, Ottosson's matrices: lightness that tracks the eye, so ramps and nearest-colour tests stay even
vec3 srgbToLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 linToSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 toOklab(vec3 c) {
  vec3 v = srgbToLin(c);
  vec3 lms = pow(vec3(dot(v, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
                      dot(v, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
                      dot(v, vec3(0.0883024619, 0.2817188376, 0.6299787005))), vec3(1.0 / 3.0));
  return vec3(dot(lms, vec3(0.2104542553, 0.7936177850, -0.0040720468)),
              dot(lms, vec3(1.9779984951, -2.4285922050, 0.4505937099)),
              dot(lms, vec3(0.0259040371, 0.7827717662, -0.8086757660)));
}
vec3 fromOklab(vec3 o) {
  vec3 lms = vec3(o.x + 0.3963377774 * o.y + 0.2158037573 * o.z,
                  o.x - 0.1055613458 * o.y - 0.0638541728 * o.z,
                  o.x - 0.0894841775 * o.y - 1.2914855480 * o.z);
  lms = lms * lms * lms;
  return linToSrgb(vec3(dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
                        dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
                        dot(lms, vec3(-0.0041960863, -0.7034186147, 1.7076147010))));
}

// DISSOLVE ramp: six sRGB stops from black (no ink, so the cell adds nothing) through navy and teal to pink and hot white
vec3 dissolveStop(int i) {
  if (i <= 0) return vec3(0.0);
  if (i == 1) return vec3(0.070, 0.110, 0.200);
  if (i == 2) return vec3(0.122, 0.353, 0.431);
  if (i == 3) return vec3(0.498, 0.722, 0.769);
  if (i == 4) return vec3(0.910, 0.471, 0.561);
  return vec3(1.0, 0.941, 0.902);
}

// CGA 16-colour palette 1 in mode 4: black, cyan, magenta, light grey, and the bright cyan, magenta, white [CGA, Wikipedia]
vec3 cgaColour(int i) {
  if (i == 0) return vec3(0.0);
  if (i == 1) return vec3(0.0, 0.667, 0.667);
  if (i == 2) return vec3(0.667, 0.0, 0.667);
  if (i == 3) return vec3(0.667);
  if (i == 4) return vec3(0.333, 1.0, 1.0);
  if (i == 5) return vec3(1.0, 0.333, 1.0);
  return vec3(1.0);
}
// The nearest colour of the PIXEL ART palette in Oklab
vec3 palArt(vec3 src) {
  vec3 so = toOklab(src);
  float best = 1e9;
  vec3 pick = uPalArt[0];
  for (int i = 0; i < 24; i++) {
    vec3 e = so - toOklab(uPalArt[i]);
    float d = dot(e, e);
    if (d < best) { best = d; pick = uPalArt[i]; }
  }
  return pick;
}
// The nearest CGA colour in Oklab; the second nearest where the Bayer threshold b falls under the mix amount
vec3 cgaPick(vec3 src, float b, float amt) {
  vec3 so = toOklab(src);
  float d1 = 1e9; float d2 = 1e9; int i1 = 0; int i2 = 0;
  for (int i = 0; i < 7; i++) {
    vec3 e = so - toOklab(cgaColour(i));
    float d = dot(e, e);
    if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; }
    else if (d < d2) { d2 = d; i2 = i; }
  }
  float frac = clamp(2.0 * amt * d1 / (d1 + d2 + 1e-6), 0.0, 1.0);   // 0.5 between the two, so amt sets the full mix
  return cgaColour(frac > b ? i2 : i1);
}

// Ordered dither threshold built from bits, no texture. Rows y, columns x, M2 = [[0,2],[3,1]]/4.
float bayer(ivec2 cell, int n) {        // n = 2 gives 4x4, n = 3 gives 8x8
  ivec2 p = cell & ((1 << n) - 1);
  int a = p.x ^ p.y;
  int v = 0;
  for (int k = 0; k < 3; k++) {
    if (k < n) v += (((a >> k) & 1) << (2 * (n - 1 - k) + 1)) + (((p.y >> k) & 1) << (2 * (n - 1 - k)));
  }
  return (float(v) + 0.5) / float(1 << (2 * n));
}

// One thread of a stitch: how lit it is at distance d from its edge (negative inside), along and across it. Strands twist round it; the ends dip into the cloth.
float threadLit(float d, float w, float along, float across, float shade, float endDark) {
  float r = clamp(-d / w, 0.0, 1.0);                                 // 1 along the middle, 0 at the edge
  float strand = 0.5 + 0.5 * sin(across / w * 5.0 + along * 26.0);   // twisted strands
  float lit = 0.55 + 0.5 * pow(r, 0.65) * shade + (1.0 - shade) * 0.3;
  lit *= 0.9 + 0.2 * strand * shade;
  lit *= 0.62 + 0.38 * smoothstep(0.0, 0.2, endDark);
  return lit;
}

float tlOut(float d, float w) { return smoothstep(-w, w, d); }   // 0 inside (d < 0), 1 outside
// TILE PATTERNS: the blue share of tile pattern k (0 solid blue, then patterns of less and less blue, 9 blank), q is 0 to 1 across the tile
float tlPat(int k, vec2 q, float aa) {
  vec2 u = q - 0.5;
  if (k <= 0) return 1.0;
  if (k == 1) { vec2 g = fract(q * 4.0) - 0.5; return tlOut(length(g) - 0.17, aa * 4.0); }                                      // white dots on blue
  if (k == 2) { vec2 g = fract(q * 2.0) - 0.5; return tlOut(abs(g.x) + abs(g.y) - 0.3, aa * 3.0); }                              // white diamonds on blue
  if (k == 3) { vec2 g = fract(q * 4.0); return 1.0 - tlOut(g.x + g.y - 1.0, aa * 5.0); }                                       // small triangles
  if (k == 4) {                                                                                                                  // an X of bands inside a border
    float d1 = min(abs(u.x - u.y), abs(u.x + u.y)) * 0.7071;
    return max(1.0 - tlOut(d1 - 0.07, aa), tlOut(max(abs(u.x), abs(u.y)) - 0.4, aa));
  }
  if (k == 5) {                                                                                                                  // a plus with corner squares
    float plus = 1.0 - tlOut(min(abs(u.x), abs(u.y)) - 0.07, aa);
    float corner = 1.0 - tlOut(max(0.34 - abs(u.x), 0.34 - abs(u.y)), aa);
    return max(plus, corner);
  }
  if (k == 6) {                                                                                                                  // a checker of small squares
    vec2 g = floor(q * 4.0); vec2 f = fract(q * 4.0) - 0.5;
    return (mod(g.x + g.y, 2.0) < 0.5 ? 1.0 : 0.0) * (1.0 - tlOut(max(abs(f.x), abs(f.y)) - 0.3, aa * 4.0));
  }
  if (k == 7) return 1.0 - tlOut(length(abs(u) - 0.25) - 0.09, aa * 1.5);                                                        // four dots
  if (k == 8) return 1.0 - tlOut(abs(u.x) + abs(u.y) - 0.09, aa * 1.5);                                                          // one small diamond
  return 0.0;
}

void main() {
  // The oversize quad overlaps its neighbours; each pixel belongs to exactly one cell
  if (vUv.x < 0.0 || vUv.x >= 1.0 || vUv.y < 0.0 || vUv.y >= 1.0) discard;
  vec2 fw = fwidth(vUv);
  float aa = max(0.5 * (fw.x + fw.y), 1e-3);
  float tone = vTone;
  vec3 col = vBg;
  int st = int(uStyle + 0.5);
  vec2 p = vUv - 0.5;

  if (st == 1) {                                   // HALFTONE
    aa = aa * (1.0 + uSP.z * 14.0);                // SOFT EDGE
    float ht = clamp((tone - 0.5) * (1.0 + uSP.w) + 0.5, 0.0, 1.0);   // CONTRAST
    float area = pow(ht, 1.0 / (1.0 + uSP.y));
    float sq = sqrt(area);
    float m;
    if (uSP.x < 0.5)      m = 1.0 - smoothstep(sq * 0.7072 - aa, sq * 0.7072 + aa, length(p));   // ROUND: the newsprint dot
    else if (uSP.x < 1.5) m = 1.0 - smoothstep(sq * 0.5 - aa, sq * 0.5 + aa, max(abs(p.x), abs(p.y)));   // SQUARE
    else if (uSP.x < 2.5) m = 1.0 - smoothstep(sq * 0.7072 - aa, sq * 0.7072 + aa, abs(p.x) + abs(p.y));   // DIAMOND
    else if (uSP.x < 3.5) m = (1.0 - smoothstep(area * 0.5 - aa, area * 0.5 + aa, min(abs(p.x), abs(p.y)))) * step(max(abs(p.x), abs(p.y)), 0.5);   // CROSS
    else if (uSP.x < 4.5) m = 1.0 - smoothstep(area * 0.5 - aa, area * 0.5 + aa, abs(p.y));   // LINE
    else if (uSP.x < 5.5) {                                                                   // DASH: short diagonal strokes
      float across = 1.0 - smoothstep(area * 0.35 - aa, area * 0.35 + aa, abs(p.x + p.y) * 0.7072);
      float along = 1.0 - smoothstep(0.42 - aa, 0.42 + aa, abs(p.x - p.y) * 0.7072);
      m = across * along;
    } else if (uSP.x < 6.5) {                                                                 // STAR: three strokes through the cell, a hexagon net
      float d = min(abs(p.x * 0.0 + p.y), min(abs(p.x * 0.8660 - p.y * 0.5), abs(p.x * 0.8660 + p.y * 0.5)));
      m = 1.0 - smoothstep(area * 0.25 - aa, area * 0.25 + aa, d);
    } else if (uSP.x > 7.5) {                                                                 // RING: a hollow ring per cell, the stroke thicker where brighter
      float ro = 0.16 + 0.32 * sq;
      float sw = max(0.045, ro * area * 0.6);
      float d = length(p);
      m = (1.0 - smoothstep(ro - aa, ro + aa, d)) * smoothstep(ro - sw - aa, ro - sw + aa, d);
    } else {                                                                                  // RINGS: rings about the picture centre, thicker where brighter
      vec2 w = (vec2(vCell) + 0.5 + 0.5 * (vec2(1.0) - mod(floor(uGrid.xy + 0.5), 2.0)) - 0.5 * uGrid.xy) * uGrid.zw + p * uGrid.zw;
      float band = abs(fract(length(w) / uGrid.z * 0.3) - 0.5);
      m = 1.0 - smoothstep(area * 0.5 - aa, area * 0.5 + aa, band);
    }
    m *= step(0.003, area);
    col = mix(col, vInk, m);
  } else if (st == 2) {                            // MOSAIC
    float half_ = 0.5 - uSP.y * 0.5;
    float r = uSP.z * half_;
    float d = length(max(abs(p) - (half_ - r), 0.0)) - r;
    float m = 1.0 - smoothstep(0.0, aa, d);
    float edge = max(max(vEdge.x * smoothstep(0.14, 0.0, vUv.x), vEdge.y * smoothstep(0.14, 0.0, 1.0 - vUv.x)),
                     max(vEdge.z * smoothstep(0.14, 0.0, vUv.y), vEdge.w * smoothstep(0.14, 0.0, 1.0 - vUv.y)));
    col = mix(col, vInk * (1.0 - uSP.w * 0.85 * edge), m);
  } else if (st == 3 || st == 13 || st == 17) {    // DITHER, SCAN and PALETTE
    float b;
    if (st == 3) {
      b = uSP.x < 0.5 ? bayer(vCell, 2) : (uSP.x < 1.5 ? bayer(vCell, 3) : ign(vec2(vCell)));
    } else if (st == 13) {                         // SCAN: rows alternate dense and sparse, so lines of light show
      b = 0.5 * bayer(vCell, 2) + 0.5 * (((vCell.y & 1) == 0) ? 0.2 : 0.8);
    } else {                                       // PALETTE
      b = bayer(vCell, 3);
    }
    float L = uSP.y;
    float tt = clamp(pow(tone, 0.75) + uSP.z, 0.0, 1.0); // a lift, so dark pictures keep their shape
    if (st == 17) {                                // PALETTE: four colours, dithered between neighbours
      float f = tt * 3.0;
      int i0 = int(floor(f));
      int idx = clamp(i0 + ((f - float(i0)) > b ? 1 : 0), 0, 3);
      col = idx == 0 ? vec3(0.04, 0.04, 0.05) : (idx == 1 ? vec3(0.11, 0.25, 0.58) : (idx == 2 ? vec3(1.0, 0.54, 0.12) : vec3(0.89, 0.89, 0.54)));
    } else {
      float v = clamp(floor(tt * (L - 1.0) + b) / (L - 1.0), 0.0, 1.0);
      col = mix(col, vInk, v);
    }
  } else if (st == 56) {                           // BAYER: one bit, an ordered threshold per cell, one ink on paper
    float bb = uSP.x < 0.5 ? bayer(vCell, 2) : bayer(vCell, 3);
    float tb = clamp(pow(tone, 0.75) + uSP.z * smoothstep(0.0, 0.15, tone), 0.0, 1.0);   // BRIGHTNESS SHIFT, with a lift so dark pictures keep their shape; true black stays empty
    col = mix(col, vInk, clamp(floor(tb + bb), 0.0, 1.0));
  } else if (st == 18) {                           // INK: one ink on paper, a per-pixel noise threshold
    float n = triRemap(ign(gl_FragCoord.xy));
    col = mix(vBg, vInk, step(uSP.y + (n - 0.5) * uSP.x, tone));
  } else if (st == 19) {                           // DISSOLVE: the brightness through the ramp, dithered per cell so it breaks into dots
    float tn = clamp((clamp(tone, 0.0, 1.0) - 0.5) * uSP.y + 0.5, 0.0, 1.0);   // CONTRAST
    float f = tn * 5.0;
    float fl = floor(f);
    float thr = bayer(vCell, 2) + (hash21(vec2(vCell)) - 0.5) * uSP.x;         // NOISE
    col = dissolveStop(int(fl) + int(step(thr, f - fl)));
  } else if (st == 27) {                           // X-RAY: black where the picture is dark, blue scan in the middle, pale bone where bright
    float t = clamp(tone, 0.0, 1.0);
    vec3 deep = vec3(0.0, 0.10, 0.30);
    vec3 blue = vec3(0.04, 0.45, 0.95);
    vec3 bone = vec3(0.62, 0.92, 1.0);
    vec3 ramp = t < 0.2 ? mix(vec3(0.0), deep, smoothstep(0.02, 0.2, t))
              : t < 0.55 ? mix(deep, blue, smoothstep(0.2, 0.55, t))
              : mix(blue, bone, smoothstep(0.55, 0.85, t));
    float r = length(p);
    float body = 1.0 - smoothstep(uSP.x * 0.5, uSP.x, r);                      // SCAN WIDTH
    float glow = exp(-r * r * 5.0) * uSP.y * smoothstep(0.55, 0.9, t);  // BLOOM: soft glow off the bright bone cells
    col = ramp * (0.6 + 0.4 * body) + vec3(0.2, 0.7, 1.0) * glow;
    float xh = uSP.z * 6.2831853;                                          // COLOUR: turn the scan round the colour wheel
    vec3 kx = vec3(0.57735);
    col = col * cos(xh) + cross(kx, col) * sin(xh) + kx * dot(kx, col) * (1.0 - cos(xh));
  } else if (st == 22) {                           // PIXEL ART: each cell one colour of the fixed palette
    // one palette colour per cell; an outline cell takes the dark shade of its own colour
    float edge = max(max(vEdge.x, vEdge.y), max(vEdge.z, vEdge.w));
    col = edge > 0.5 ? palArt(vInk * uSP.x) : palArt(vInk);                  // EDGE SHADE
  } else if (st == 20) {                           // CGA: the source colour snapped to the CGA palette, dithered per pixel
    col = cgaPick(vInk * clamp(tone, 0.0, 1.0), bayer(ivec2(gl_FragCoord.xy), 3), uSP.x);
  } else if (st == 21) {                           // STIPPLE: four sub-cells per cell, each with its own light and its own dot
    vec2 qd = step(0.0, p);                                                     // which quarter: 0 or 1 on each axis
    float ti = qd.y < 0.5 ? (qd.x < 0.5 ? vEdge.x : vEdge.y) : (qd.x < 0.5 ? vEdge.z : vEdge.w);
    ti = clamp(mix(tone, ti, uSP.z), 0.0, 1.0);                                 // DETAIL: 0 reads one grey per cell, 1 one per quarter
    vec2 lp = p - (qd - 0.5) * 0.5;                                             // the place inside the quarter, -0.25 to 0.25
    vec2 sc = vec2(vCell) * 2.0 + qd;
    vec2 h = vec2(hash21(sc), hash21(sc + 17.3));
    float g = pow(ti, 0.65);                                                   // a lift, so the mid and dark greys still hold dots
    float r = uSP.y * 0.25 * (0.3 + 0.7 * sqrt(g));                             // the grey sets the dot size: mid greys show mid dots
    float keep = step(h.x, clamp(uSP.x * 1.15 * g, 0.0, 1.0));                  // and the chance of a dot: dense in the lights, sparse in the greys
    float room = max(0.25 - r, 0.0);
    float m = keep * (1.0 - smoothstep(r - aa, r + aa, length(lp - (h - 0.5) * 2.0 * room)));
    col = mix(vBg, vInk, m);
  } else if (st == 4) {                            // ASCII
    float N = uSP2.x;
    float idx = floor(clamp(pow(tone, 0.8), 0.0, 0.999) * N);
    vec2 g = vec2((idx + mix(0.0625, 0.9375, vUv.x)) / 16.0, (uSP.x + mix(0.03125, 0.96875, 1.0 - vUv.y)) / 4.0);
    float m = smoothstep(0.2, 0.65, texture(uAtlas, g).r);
    vec3 bg = uColorMode > 1.5 ? vBg : vInk * uSP.y * tone;
    col = mix(bg, vInk, m);
  } else if (st == 7) {                            // WIRE: the grid as lines; brighter parts draw thicker lines
    float w = uSP.x * (0.35 + 0.65 * tone);
    float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float m = 1.0 - smoothstep(w - aa, w + aa, edge);
    if (uSP.y > 0.5) {
      m = max(m, 1.0 - smoothstep(w - aa, w + aa, abs(vUv.x - vUv.y) * 0.7071));
    }
    if (uSP.y > 1.5) {
      m = max(m, 1.0 - smoothstep(w - aa, w + aa, abs(vUv.x + vUv.y - 1.0) * 0.7071));
    }
    col = mix(vBg + vInk * uSP.z * tone, vInk, m);
  } else if (st == 55) {                           // TILE PATTERNS: glazed square tiles, blue on white; the light picks the pattern, heavy blue to blank
    float c = uMix.w > 0.5 ? 1.0 - tone : tone;
    c = clamp(c + (uSP.z - 0.5) * 0.7, 0.0, 1.0);
    float h1 = hash21(vec2(vRnd * 91.3, 7.7));
    int k = int(clamp(floor((1.0 - c) * 9.0 + 0.5 + (h1 - 0.5) * uSP.y * 1.7), 0.0, 9.0));
    float nb = max(vEdge.z, 1.0);                                            // a joined tile is nb x nb cells: the pattern is drawn across all of it
    float aaq = aa / nb;
    vec2 uq = (vEdge.xy + vUv) / nb - 0.5;
    int rot = int(floor(fract(vRnd * 57.3) * 4.0));
    for (int r = 0; r < 3; r++) { if (r < rot && uSP.y > 0.3) uq = vec2(-uq.y, uq.x); }
    vec2 q = uq + 0.5;
    float m = tlPat(k, q, aaq);
    int pi = int(uSP2.x + 0.5);
    vec3 blueC = pi == 1 ? vec3(0.10, 0.27, 0.62) : (pi == 2 ? vec3(0.05, 0.09, 0.42) : vec3(0.08, 0.25, 0.66));
    vec3 paperC = pi == 1 ? vec3(0.95, 0.89, 0.79) : vec3(0.96, 0.97, 0.98);
    float nz = hash21(floor(q * 7.0) + vec2(vRnd * 131.0, vRnd * 71.0));
    float glaze = 0.84 + 0.3 * (0.5 * nz + 0.5 * smoothstep(0.0, 1.0, q.x * 0.6 + q.y * 0.4 + 0.25 * fract(vRnd * 13.1)));
    blueC *= mix(1.0, glaze, uSP.w) * (1.0 + (fract(vRnd * 23.7) - 0.5) * 0.18 * uSP.w);
    vec3 face = mix(paperC * (0.97 + 0.03 * nz), blueC, m);
    float edge = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y));
    float gq = uSP.x / nb;
    float gr = (1.0 - smoothstep(gq - aaq, gq + aaq, edge)) * step(0.001, uSP.x);
    col = mix(face, paperC * 0.8, gr * 0.85);
  } else if (st == 54) {                           // BRICKS: rounded tiles lit from the top left, joined into bricks, with a stud and a spot
    float gap = uSP.w * 0.5;
    vec2 jn = vEdge.xz;                            // joined to the left, to the bottom
    vec2 jp = vEdge.yw;                            // joined to the right, to the top
    vec2 lo = vec2(-0.5 + gap * (1.0 - jn.x), -0.5 + gap * (1.0 - jn.y));
    vec2 hi = vec2(0.5 - gap * (1.0 - jp.x), 0.5 - gap * (1.0 - jp.y));
    vec2 cc = 0.5 * (lo + hi);
    vec2 hf = 0.5 * (hi - lo);
    vec2 pq = p - cc;
    vec2 q = abs(pq);
    float jx = pq.x > 0.0 ? jp.x : jn.x;
    float jy = pq.y > 0.0 ? jp.y : jn.y;
    float rad = (jx > 0.5 || jy > 0.5) ? 0.0 : 0.2;   // only the brick's outer corners are rounded
    vec2 hb = hf - rad;
    vec2 o = max(q - hb, 0.0);
    float e = rad - (length(o) + min(max(q.x - hb.x, q.y - hb.y), 0.0));   // distance in from the brick's edge
    float inside = smoothstep(0.0, aa, e);
    bool xSide = q.x - hb.x > q.y - hb.y;
    float sideJoined = xSide ? jx : jy;
    float bev = (1.0 - smoothstep(0.0, max(uSP.x, 0.02), e)) * (1.0 - sideJoined);
    vec2 nrm = (o.x > 0.0 || o.y > 0.0) ? normalize(o) * sign(pq) : (xSide ? vec2(sign(pq.x), 0.0) : vec2(0.0, sign(pq.y)));
    vec2 L = normalize(vec2(-0.6, 0.8));
    vec3 base = uSP2.w > 0.5 ? palArt(vInk) : vInk;                       // PALETTE: the nearest colour of the chosen palette
    if (uMix.w > 0.5 && uSP2.w > 0.5 && (distance(base, uPalArt[0]) < 0.02 || (uMix.w > 1.5 && distance(base, uPalArt[1]) < 0.02))) discard;   // EMPTY FIELD: the first colour (1) or two (2) of the palette are left blank
    vec3 lit = base * (1.0 + uSP.y * bev * dot(nrm, L) * 1.2);            // bevel light and shade
    lit *= 1.0 + 0.3 * dot(p, L);                                         // a soft dome: brighter to the top left
    lit *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.06, e)) * step(0.0, -dot(nrm, L)) * (1.0 - sideJoined);   // the shaded rim sits darker
    float rs = 0.16 + 0.22 * uMix.y;                                      // STUD: a round stud in the middle of every cell
    float sd = length(p);
    float on = step(0.001, uMix.y);
    float stud = (1.0 - smoothstep(rs - aa, rs + aa, sd)) * on;
    float sring = smoothstep(rs - 0.07, rs, sd) * (1.0 - smoothstep(rs, rs + aa * 2.0, sd)) * on;
    lit = mix(lit, lit * (1.12 + 0.3 * dot(normalize(p + 1e-4), L) * smoothstep(0.0, rs, sd)), stud);
    lit *= 1.0 - 0.3 * sring;
    float spot = 1.0 - smoothstep(0.03, 0.085, length(p - vec2(-0.16, 0.18)));
    float haze = exp(-length(p - vec2(-0.2, 0.2)) * 6.0);
    lit += vec3(1.0) * (spot * 0.6 + haze * 0.18) * uSP.z * (0.45 + 0.55 * dot(base, vec3(0.299, 0.587, 0.114)));
    col = mix(vBg, clamp(lit, 0.0, 1.0), inside);
  } else if (st == 8 || st == 53) {                // GLASS and GLOW BEADS: rounded beads lit from the top left, with a crisp bright spot
    float gap = uSP.w * 0.5;
    float rad = 0.2;
    vec2 q = abs(p);
    vec2 hb = vec2(0.5 - gap - rad);
    vec2 o = max(q - hb, 0.0);
    float e = rad - (length(o) + min(max(q.x - hb.x, q.y - hb.y), 0.0));   // distance in from the bead's rounded edge
    float inside = smoothstep(0.0, aa, e);
    float bev = 1.0 - smoothstep(0.0, max(uSP.x, 0.02), e);
    vec2 nrm = (o.x > 0.0 || o.y > 0.0) ? normalize(o) * sign(p) : (q.x > q.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y)));
    vec2 L = normalize(vec2(-0.6, 0.8));
    vec3 base = uSP2.w > 0.5 ? palArt(vInk) : vInk;                       // PALETTE: the nearest colour of the chosen palette
    vec3 lit = base * (1.0 + uSP.y * bev * dot(nrm, L) * 1.2);            // bevel light and shade
    lit *= 1.0 + 0.3 * dot(p, L);                                         // a soft dome: brighter to the top left
    lit *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.06, e)) * step(0.0, -dot(nrm, L));   // the shaded rim sits darker
    float spot = 1.0 - smoothstep(0.03, 0.085, length(p - vec2(-0.16, 0.18)));
    float haze = exp(-length(p - vec2(-0.2, 0.2)) * 6.0);
    lit += vec3(1.0) * (spot * 0.6 + haze * 0.18) * uSP.z * (0.45 + 0.55 * dot(base, vec3(0.299, 0.587, 0.114)));
    col = mix(vBg, clamp(lit, 0.0, 1.0), inside);
    if (st == 53 && uSP2.y > 0.0) {                // WEAVE: a bright dot above the middle, dots on the left and right edges and a faint dash between them, like woven thread
      vec2 w1 = p + 0.5;
      float dA = length(w1 - vec2(0.5, 0.27));
      float dB = length(vec2(min(w1.x, 1.0 - w1.x), w1.y - 0.77));
      float wdots = 1.0 - smoothstep(0.07, 0.11 + aa, min(dA, dB));
      float wdash = (1.0 - smoothstep(0.03, 0.06 + aa, abs(w1.y - 0.77))) * smoothstep(0.12, 0.3, w1.x) * (1.0 - smoothstep(0.7, 0.88, w1.x)) * 0.45;
      float wm = max(wdots, wdash) * inside * uSP2.y;
      col = mix(col, max(col * 1.08, vec3(0.34)), wm * 0.9);
    }
  } else if (st == 52) {                           // STITCH: embroidery on cream cloth. An X in the mid tones, a star in the shadows, a French knot in the highlights
    vec2 q = abs(p);
    float lt0 = dot(vInk, vec3(0.299, 0.587, 0.114));
    vec3 clothC = vec3(0.96, 0.90, 0.77);
    vec3 cloth = clothC * (0.95 + 0.05 * (0.5 + 0.5 * sin(p.x * 20.0) * sin(p.y * 20.0)));       // a faint weave
    cloth = mix(cloth, vec3(0.42, 0.32, 0.22), 0.9 * (1.0 - smoothstep(0.05, 0.12, length(q - 0.5))));   // a small hole at each cell corner
    vec3 thread = vInk;
    thread = clamp((mix(vec3(lt0), thread, 1.0 + 0.7 * uSP.w) - 0.5) * (1.0 + 0.35 * uSP.w) + 0.5, 0.0, 1.0);   // PUNCH: richer, more contrasty thread
    float satC = max(max(vInk.r, vInk.g), vInk.b) - min(min(vInk.r, vInk.g), vInk.b);
    float onCloth = 1.0 - smoothstep(0.04, 0.22, length(thread - clothC));
    onCloth = max(onCloth, 0.85 * smoothstep(0.6, 0.76, lt0) * (1.0 - smoothstep(0.12, 0.3, satC)));   // pale thread on cream cloth: mostly the cloth shows
    thread = mix(thread, cloth, onCloth);
    float rj = vRnd;                                                                             // each stitch is a little different, like hand work
    float ang = (rj - 0.5) * 0.14;
    vec2 pr = vec2(cos(ang) * p.x - sin(ang) * p.y, sin(ang) * p.x + cos(ang) * p.y);
    float w = (0.07 + 0.12 * uSP.x) * (0.92 + 0.16 * fract(rj * 7.13));                          // half the thread width
    vec2 a = vec2(pr.x + pr.y, pr.x - pr.y) * 0.70710678;                                        // along the rising and the falling diagonal
    float dT = length(vec2(max(abs(a.x) - 0.5, 0.0), a.y)) - w;                                  // the top thread, rising
    float dB = length(vec2(max(abs(a.y) - 0.5, 0.0), a.x)) - w;                                  // the bottom thread, falling
    float dH = length(vec2(max(abs(pr.x) - 0.42, 0.0), pr.y)) - w * 0.8;                         // star: a flat thread across
    float dV = length(vec2(max(abs(pr.y) - 0.42, 0.0), pr.x)) - w * 0.8;                         // star: a flat thread up and down
    float hd = length(q - 0.5);
    float mT = 1.0 - smoothstep(-aa, aa, dT);
    float mB = 1.0 - smoothstep(-aa, aa, dB);
    float mH = 1.0 - smoothstep(-aa, aa, dH);
    float mV = 1.0 - smoothstep(-aa, aa, dV);
    float litT = threadLit(dT, w, a.x, a.y, uSP.y, hd * 1.6);
    float litB = threadLit(dB, w, a.y, a.x, uSP.y, hd * 1.6) * (1.0 - 0.4 * smoothstep(w * 1.6, 0.0, dT) * uSP.y);   // the top thread shades the one beneath
    float litH = threadLit(dH, w * 0.8, pr.x, pr.y, uSP.y, (0.5 - abs(pr.x)) * 4.0) * 0.8;
    float litV = threadLit(dV, w * 0.8, pr.y, pr.x, uSP.y, (0.5 - abs(pr.y)) * 4.0) * 0.8;
    litT = mix(litT, 1.0, onCloth * 0.9);                                                        // a thread the colour of the cloth is not lit
    litB = mix(litB, 1.0, onCloth * 0.9);
    litH = mix(litH, 1.0, onCloth * 0.9);
    litV = mix(litV, 1.0, onCloth * 0.9);
    // the threads cast a soft shadow on the cloth, down and to the right
    vec2 ps = pr - vec2(0.035, -0.045);
    vec2 as = vec2(ps.x + ps.y, ps.x - ps.y) * 0.70710678;
    float dsT = length(vec2(max(abs(as.x) - 0.5, 0.0), as.y)) - w;
    float dsB = length(vec2(max(abs(as.y) - 0.5, 0.0), as.x)) - w;
    vec3 clothS = cloth * (1.0 - 0.3 * uSP.y * (1.0 - smoothstep(-0.02, w * 1.2, min(dsT, dsB))));
    vec3 base = clothS * uSP.z;
    // the X: the cross-stitch
    vec3 colX = mix(base, clamp(thread * litB, 0.0, 1.0), mB);
    colX = mix(colX, clamp(thread * litT, 0.0, 1.0), mT);
    // the star: two flat threads under the X
    vec3 colS = mix(base, clamp(thread * litV, 0.0, 1.0), mV);
    colS = mix(colS, clamp(thread * litH, 0.0, 1.0), mH);
    colS = mix(colS, clamp(thread * litB, 0.0, 1.0), mB);
    colS = mix(colS, clamp(thread * litT, 0.0, 1.0), mT);
    // the French knot: a round raised bead of wound thread
    float kr = 0.26 + 0.06 * fract(rj * 3.7);
    float mK = 1.0 - smoothstep(-aa, aa, length(p) - kr);
    float kh = sqrt(max(1.0 - dot(p, p) / (kr * kr), 0.0));
    vec3 kn = normalize(vec3(p / kr, kh));
    float diff = clamp(dot(kn, normalize(vec3(-0.5, 0.6, 0.65))), 0.0, 1.0);
    float wind = 0.5 + 0.5 * sin(atan(p.y, p.x) * 3.0 + length(p) * 40.0);
    vec3 knotC = clamp(thread * (0.45 + 0.75 * diff) * (0.9 + 0.2 * wind * uSP.y) + pow(diff, 14.0) * 0.35 * uSP.y, 0.0, 1.0);
    vec3 colK = cloth * uSP.z * (1.0 - 0.3 * uSP.y * (1.0 - smoothstep(-0.02, 0.1, length(p - vec2(0.04, -0.05)) - kr)));
    colK = mix(colK, mix(knotC, cloth, onCloth), mK);
    // which stitch: by the cell's tone, a little jittered so there is no hard contour
    float jit = (fract(rj * 13.37) - 0.5) * 0.1;
    float wS = (1.0 - smoothstep(0.22, 0.34, lt0 + jit)) * uSP2.x;
    float satK = max(max(vInk.r, vInk.g), vInk.b) - min(min(vInk.r, vInk.g), vInk.b);
    float wH = smoothstep(0.62, 0.78, lt0 + jit) * smoothstep(0.28, 0.46, satK) * (1.0 - onCloth) * uSP2.x;   // a bright, saturated colour: the amber glow, a coral lantern
    col = mix(colX, colS, wS);
    col = mix(col, colK, wH);
  } else if (st == 9) {                            // CRT: a red, a green and a blue bar per cell, and a scan line
    vec3 c = vInk * (0.25 + 0.95 * tone);
    float k = floor(vUv.x * 3.0);
    float fx = fract(vUv.x * 3.0) - 0.5;
    float bar = 1.0 - smoothstep(uSP.x * 0.5 - aa * 3.0, uSP.x * 0.5 + aa * 3.0, abs(fx));
    vec3 phos = k < 0.5 ? vec3(1.0, 0.0, 0.0) : (k < 1.5 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));
    float scan = 1.0 - uSP.y * pow(abs(p.y) * 2.0, 4.0);
    col = clamp(c * phos * bar * scan * uSP.z * 1.6, 0.0, 1.0);
  } else if (st == 10) {                           // BARS: a little 3D block per cell, taller where it is brighter
    float gp = uSP.z * 0.5;
    float lean = uSP.y;
    float h = 0.08 + 0.85 * tone * uSP.x;
    float bx0 = gp + 0.02;
    float bx1 = 1.0 - lean - gp;
    float fy0 = gp;
    vec2 q = vUv;
    float inFront = step(bx0, q.x) * step(q.x, bx1) * step(fy0, q.y) * step(q.y, fy0 + h);
    float ty = (q.y - fy0 - h) / max(lean, 1e-3);
    float inTop = step(0.0, ty) * step(ty, 1.0) * step(bx0 + ty * lean, q.x) * step(q.x, bx1 + ty * lean);
    float sx = (q.x - bx1) / max(lean, 1e-3);
    float inSide = step(0.0, sx) * step(sx, 1.0) * step(fy0 + sx * lean, q.y) * step(q.y, fy0 + h + sx * lean);
    vec3 baseC = vInk * (0.45 + 0.55 * tone);
    col = vBg;
    col = mix(col, baseC * 0.55, inSide);
    col = mix(col, baseC * 1.1, inTop);
    col = mix(col, baseC * 0.8, inFront);
  } else if (st == 11) {                           // STICKER: a glossy tile with a white border and a drop shadow
    float r = uSP.z;
    vec2 qd = abs(p) - vec2(0.38 - r) ;
    float d = length(max(qd, 0.0)) + min(max(qd.x, qd.y), 0.0) - r;
    vec2 ps = p - vec2(0.03, -0.045);
    vec2 qs = abs(ps) - vec2(0.38 - r);
    float ds = length(max(qs, 0.0)) + min(max(qs.x, qs.y), 0.0) - r;
    col = mix(col, vec3(0.0), smoothstep(0.06, -0.01, ds) * 0.55 * uSP.y);
    float body = 1.0 - smoothstep(0.0, aa * 1.5, d);
    float inner = 1.0 - smoothstep(0.0, aa * 1.5, d + uSP.x);
    float shine = smoothstep(0.25, -0.05, (p.y - 0.12) + (p.x + 0.12) * 0.35) * 0.18 * inner;
    col = mix(col, vec3(1.0), body);
    col = mix(col, clamp(vInk * (0.5 + 0.6 * tone) + shine, 0.0, 1.0), inner);
  }
  o = vec4(clamp(col * vFade, 0.0, 1.0), 1.0);
}
`;

export const CELL_VERT = VERSION + LIFECYCLE_GLSL + DECLS + FX + CELLS;
export const CELL_FRAG_SRC = CELL_FRAG;

// The studio's scan bands come from LIFECYCLE_GLSL (which also declares uScanLevel).
export const POINT_VERT = VERSION + LIFECYCLE_GLSL + DECLS + FX + POINTS;
export const TRAIL_VERT = VERSION + LIFECYCLE_GLSL + DECLS + FX + TRAILS;
export const FRAG_SRC = FRAG;

// EQUALIZER: particles beside the picture, one point per dot, in the picture's colours. Stateless like the picture's
// dots: each dot's place is a function of its id, the column levels, the waveform and the time. Styles (uEqStyle):
// 1 DOTS: LED columns mirrored about the middle, unlit dots as faint ghosts. 2 CROSS: the waveform as two lines crossing.
// 3 SPARKS: dots rising from the middle line and fading.
// Layout: side (2) x half (2) x column (12) x row (20).
export const EQ_VERT = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform float uScale;
uniform vec2 uOffset;
uniform float uHalfW;
uniform float uTime;
uniform float uEqSize;      // dot size, device px
uniform float uEqStyle;     // 1 DOTS, 2 CROSS, 3 SPARKS
uniform float uEqLevel[12]; // level of each column, 0..1, column 0 nearest the picture
uniform float uEqWave[12];  // the waveform in 12 columns, -1..1
uniform vec3 uEqCol[5];     // the picture's colours
out vec3 vCol;
const int COLS = 12;
const int ROWS = 20;
float hash1(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  int id = gl_VertexID;
  int row = id % ROWS;
  int rest = id / ROWS;
  int col = rest % COLS;
  rest = rest / COLS;
  int half_ = rest % 2;
  int side = rest / 2;
  float fr = float(row) + 0.5;
  float lvl = uEqLevel[col];
  float r = hash1(float(id) * 1.7);
  float xs = side == 0 ? -1.0 : 1.0;
  float ys = half_ == 0 ? 1.0 : -1.0;
  float x = xs * (uHalfW + 0.05 + float(col) * 0.04);
  float y = 0.0;
  float size = uEqSize;
  bool show = true;
  vec3 colour = uEqCol[col % 5];
  if (uEqStyle < 1.5) {
    // DOTS
    bool lit = fr < lvl * float(ROWS);
    y = ys * (0.012 + fr / float(ROWS) * 0.36); // tall range: a loud column still has room above it
    if (lit) y += ys * sin(uTime * (2.0 + 3.0 * r) + r * 30.0) * 0.012 * (0.4 + lvl);
    colour = lit ? colour : colour * 0.12;
    size *= lit ? 1.0 : 0.7;
  } else if (uEqStyle < 2.5) {
    // CROSS: the waveform as two lines of dots crossing along the margin, one flipped and one column along
    float along = float(col * ROWS + row) / float(COLS * ROWS); // 0 next to the picture, 1 at the outer edge
    x = xs * (uHalfW + 0.05 + along * 0.5);
    y = half_ == 0 ? uEqWave[col] * 0.3 : -uEqWave[(col + 6) % COLS] * 0.3;
    y += (r - 0.5) * 0.006;
    size *= 0.9;
  } else {
    // SPARKS: each dot rises from the middle line, fades as it goes, and starts again. Louder columns
    // send up more dots, and the dots climb higher.
    float life = fract(uTime * (0.15 + 0.25 * r) + r * 17.0);
    show = fr < lvl * float(ROWS);
    x += (hash1(float(id) * 3.1) - 0.5) * 0.12 * xs; // a spray, not a grid: each dot strays sideways
    y = ys * (0.012 + life * (0.08 + 0.4 * lvl));
    colour = colour * (1.0 - 0.8 * life);
    size *= 0.9;
  }
  if (!show) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vCol = vec3(0.0);
    gl_PointSize = 1.0;
    return;
  }
  vec2 px = vec2(x, y) * uScale + uOffset;
  gl_Position = vec4(px / (uView * 0.5), 0.0, 1.0);
  vCol = colour;
  gl_PointSize = size;
}
`;
