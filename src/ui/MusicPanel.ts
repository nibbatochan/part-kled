// src/ui/MusicPanel.ts
// The MUSIC section: pick where the sound comes from, show the bars, and each frame hand the engine the
// small offsets the sound produces. It runs its own frame loop, so the app's loop stays as it was.
import { AudioFeed, type AudioSource } from '../audio/AudioFeed';
import { AudioMapper } from '../audio/AudioMap';
import AudioMotionAnalyzer, { type Options } from 'audiomotion-analyzer';
import { Wave } from '@foobar404/wave';
import { cssRgb, paletteFrom, type Rgb } from '../audio/palette';
import type { AudioFeatures } from '../audio/features';
import type { WebEngine } from '../web/WebEngine';
import { desktopApi } from '../desktop';
import { paintSlider } from './controls';

const SOURCE_LABEL: Record<AudioSource, string> = { file: 'FILE', tab: 'TAB SOUND' };

// Styles 1-3 are the particle equalizers (DOTS, CROSS, SPARKS). 4-9 are audioMotion-analyzer, 10-19 are Wave.js.
const MOTION_FROM = 4;
const WAVE_FROM = 10;
// Wave.js styles that are already symmetric about their own middle. Every other drawn style is mirrored up and down, as DOTS is.
const ROUND = new Set(['Arcs', 'Circles', 'Flower', 'Glob', 'Shine', 'Square', 'Turntable']);
const EQ_STYLES: Options[] = [
  { mode: 6 },                       // BARS
  { mode: 5, ledBars: true },        // LED
  { mode: 5, lumiBars: true },       // LUMI
  { mode: 4, mirror: 1 },            // MIRROR
  { mode: 10, lineWidth: 2, fillAlpha: 0.25 }, // LINE
  { mode: 2 },                       // THIN
];
const WAVE_NAMES = ['Arcs', 'Circles', 'Cubes', 'Flower', 'Glob', 'Lines', 'Shine', 'Square', 'Turntable', 'Wave'] as const;
const COLOURS = [[], ['#ff2a6d', '#ffd319', '#05ffa1', '#01cdfe', '#b967ff'], ['#2bd94a', '#ffd319', '#ff3b30'], ['#ff004c', '#ff8a00', '#ffe600', '#00d26a', '#0091ff', '#8c2bff'],
  ['#ff5f6d','#ff9966','#ffc371','#c86dd7','#6a3093'], ['#00f5d4','#00bbf9','#4361ee','#3a0ca3','#90f1ef'], ['#ff71ce','#b967ff','#01cdfe','#05ffa1','#fffb96'], ['#fff3b0','#ffba08','#f48c06','#dc2f02','#6a040f'], ['#d8f3dc','#95d5b2','#52b788','#2d6a4f','#b7e4c7']];

const ICON = { play: 'M7 4l13 8-13 8z', pause: 'M6 4h4v16H6zM14 4h4v16h-4z' };

export class MusicPanel {
  feed = new AudioFeed();
  map = new AudioMapper();
  private palSample: unknown = undefined;
  private palT = 0;
  private eq: AudioMotionAnalyzer | null = null;
  private eqNode: AudioNode | null = null;
  private eqKey = '';
  private eqSrc = document.getElementById('eq-src');
  private sides = [document.getElementById('eq-l'), document.getElementById('eq-r')] as (HTMLCanvasElement | null)[];
  private waveCanvas = document.createElement('canvas');
  private wave: Wave | null = null;
  private waveAn: AnalyserNode | null = null;
  private waveNode: AudioNode | null = null;
  private pal: Rgb[] = [];
  private eqMean = new Float32Array(12).fill(-30); // particle styles: each column's recent level in dB
  private reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  private last = 0;
  private silentFor = 0;
  private beatVis = 0;
  private status = document.getElementById('mu-status') as HTMLElement | null;
  private player = document.getElementById('mu-player');
  private playBtn = document.getElementById('mu-play');
  private seek = document.getElementById('mu-seek') as HTMLInputElement | null;
  private timeOut = document.getElementById('mu-time');
  private bars = new Map<string, HTMLElement>();
  private summary = document.querySelector<HTMLElement>('section[data-collapse="music"] .sec-summary');
  private fileInput = document.getElementById('mu-file-input') as HTMLInputElement | null;

  constructor(private engine: WebEngine) {
    document.querySelectorAll<HTMLElement>('#mu-meter i[data-b]').forEach((i) => this.bars.set(i.dataset.b ?? '', i));

    const on = (id: string, fn: () => void) => document.getElementById(id)?.addEventListener('click', fn);
    on('mu-file', () => this.fileInput?.click());
    on('mu-tab', () => this.start('tab', () => this.feed.useTab()));
    on('mu-stop', () => this.stop());
    on('mu-remove', () => this.stop());
    on('mu-play', () => {
      const el = this.feed.player;
      if (el?.paused) void el.play();
      else el?.pause();
    });
    this.seek?.addEventListener('input', () => {
      const el = this.feed.player;
      if (el && Number.isFinite(el.duration)) el.currentTime = (Number(this.seek!.value) / 1000) * el.duration;
    });
    this.fileInput?.addEventListener('change', () => {
      const f = this.fileInput?.files?.[0];
      if (f) void this.start('file', () => this.feed.useFile(f));
      if (this.fileInput) this.fileInput.value = ''; // the same file can be picked again
    });
    this.feed.onEnded = () => {
      this.setState();
      this.say('SHARING STOPPED');
    };

    // Desktop app: no sound capture while paused (locked, minimised, asleep, full-screen app)
    let resumeTab = false;
    desktopApi()?.onPause((p) => {
      if (p && this.feed.kind === 'tab') {
        resumeTab = true;
        this.stop();
      } else if (!p && resumeTab) {
        resumeTab = false;
        void this.start('tab', () => this.feed.useTab());
      }
    });
    // Desktop app: the system sound follows the wallpaper switch
    desktopApi()?.onWallpaper((on) => {
      if (on) void this.start('tab', () => this.feed.useTab());
      else this.stop();
    });

    this.setState();
    (window as unknown as { __music: MusicPanel }).__music = this; // for checks from the console, like __engine
    requestAnimationFrame(this.tick);
  }

  private async start(kind: AudioSource, open: () => Promise<void>): Promise<void> {
    this.say('OPENING ' + SOURCE_LABEL[kind] + '...');
    try {
      await open();
      this.silentFor = 0;
      this.say('LISTENING');
    } catch (e) {
      const err = e as Error;
      // Permission refusals are normal: say it plainly instead of showing a stack
      const denied = err.name === 'NotAllowedError' || err.name === 'SecurityError';
      this.say(denied ? 'BLOCKED: ALLOW IT IN THE BROWSER' : (err.message || 'COULD NOT OPEN').toUpperCase().slice(0, 40));
    }
    this.setState();
  }

  private stop(): void {
    this.feed.stop();
    this.say('NO SOUND YET');
    this.setState();
  }

  private say(text: string): void {
    if (this.status) this.status.textContent = text;
  }

  /** Lights the chosen source button and writes the closed-section summary. */
  private setState(): void {
    for (const [kind, id] of [['file', 'mu-file'], ['tab', 'mu-tab']] as const) {
      document.getElementById(id)?.classList.toggle('active', this.feed.kind === kind);
    }
    if (this.summary) this.summary.textContent = this.feed.kind ? SOURCE_LABEL[this.feed.kind] : 'OFF';
  }

  private showPlayer(): void {
    const el = this.feed.player;
    if (this.player) this.player.hidden = !el;
    if (!el || !this.seek || !this.playBtn || !this.timeOut) return;
    const d = Number.isFinite(el.duration) ? el.duration : 0;
    const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const icon = el.paused ? ICON.play : ICON.pause;
    if (this.playBtn.dataset.icon !== icon) {
      this.playBtn.dataset.icon = icon;
      this.playBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="${icon}"/></svg>`;
      this.playBtn.setAttribute('aria-label', el.paused ? 'Play' : 'Pause');
    }
    this.seek.value = String(d ? Math.round((el.currentTime / d) * 1000) : 0);
    paintSlider(this.seek);
    this.timeOut.textContent = `${clock(el.currentTime)} / ${clock(d)}`;
  }

  private tick = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;

    const st = this.engine.getAudioSettings();
    // Reduced motion in the system settings: the sound is allowed only a quarter of its strength
    const reduce = this.reduce.matches ? 0.25 : 1;
    this.map.settings.amount = st.amount * reduce;

    const f = this.feed.step(dt);
    const { mod } = this.map.step(f, dt);
    // The music moves the picture's particles (the looks) and the equalizer together
    this.engine.setAudioMod(mod);
    this.engine.setMusic({ ...f, amount: st.amount * reduce });
    this.drawEq(st, f, dt);

    this.meter(f, dt);
    this.showPlayer();
    requestAnimationFrame(this.tick);
  };

  /** DOTS, CROSS, SPARKS: particles beside the picture. Columns in three groups: bass notes, drum hits, melody. */
  private feedParticles(f: AudioFeatures, dt: number, style: number, size: number): void {
    const levels = new Float32Array(12);
    const wave = new Float32Array(12);
    for (let k = 0; k < 12; k++) {
      const b0 = Math.floor((k * 32) / 12);
      const b1 = Math.floor(((k + 1) * 32) / 12);
      let sum = 0;
      for (let i = b0; i < b1; i++) sum += f.bands[i];
      const db = 20 * Math.log10(Math.max(sum / (b1 - b0), 1e-4));
      this.eqMean[k] += (db - this.eqMean[k]) * (1 - Math.exp(-dt / 4));
      const stem = [f.bassline, f.drums, f.melody][Math.floor(k / 4)];
      levels[k] = f.active ? 0.3 * Math.min(1, Math.max(0, 0.5 + (db - this.eqMean[k]) / 12)) + 0.35 * stem : 0;
      wave[k] = f.active ? f.wave[Math.floor((k * 32) / 12)] : 0;
    }
    const { colour, opacity } = this.engine.getAudioSettings();
    const cols = colour ? COLOURS[colour].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb) : this.pal;
    this.engine.setEqualizer(style, levels, wave, cols, size, opacity);
  }

  /**
   * The drawn styles: one hidden source (audioMotion-analyzer, AGPL-3.0, Henrique Vianna; or Wave.js, MIT, Austin Michaud),
   * copied to both sides of the picture. The left copy is flipped, so the low notes sit next to the picture on both sides.
   */
  private drawEq(st: ReturnType<WebEngine['getAudioSettings']>, f: AudioFeatures, dt: number): void {
    this.palT += dt;
    const pic = this.engine.getPicture();
    if (pic !== this.palSample) {
      this.palSample = pic;
      this.pal = paletteFrom(pic?.grid);
      this.eqKey = '';
    }
    const graph = this.feed.graph;
    this.feedParticles(f, dt, st.eq < MOTION_FROM ? st.eq : 0, st.eqSize);

    const rect = this.engine.getPicRect();
    const [left, right] = this.sides;
    const src = this.eqSrc;
    if (!left || !right || !src) return;
    const stageW = src.parentElement!.clientWidth;
    const w = rect ? Math.floor(Math.min(rect.x, stageW - rect.x - rect.w) - 28) : 0;
    const on = st.eq >= MOTION_FROM && !!graph && !!rect && w > 40;
    left.hidden = right.hidden = !on;
    if (!on) {
      this.eq?.stop();
      this.wave?.clearAnimations();
      this.eqKey = '';
      return;
    }
    const h = 2 * Math.round(rect.h * st.height * 0.25); // half the old height
    const top = Math.round((src.parentElement!.clientHeight - h) / 2); // centred on the whole canvas
    const waveOn = st.eq >= WAVE_FROM;
    const mirrored = !waveOn || !ROUND.has(WAVE_NAMES[st.eq - WAVE_FROM]);
    const srcH = mirrored ? h / 2 : h;
    left.style.opacity = right.style.opacity = String(st.opacity);
    const key = [st.eq, st.colour, st.height, st.gain, st.space, st.smooth, w, h].join();
    if (key !== this.eqKey) {
      this.eqKey = key;
      Object.assign(left.style, { left: `${rect.x - 14 - w}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
      Object.assign(right.style, { left: `${rect.x + rect.w + 14}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
      for (const c of [left, right]) {
        c.width = w;
        c.height = h;
      }
      this.waveCanvas.width = w;
      this.waveCanvas.height = srcH;
      src.style.width = `${w}px`;
      src.style.height = `${srcH}px`;
      const stops = st.colour
        ? [...COLOURS[st.colour]] // a copy: audioMotion rewrites the array it is given
        : this.pal.map((c) => {
            const k = 255 / Math.max(1, ...c);
            return cssRgb([Math.round(c[0] * k), Math.round(c[1] * k), Math.round(c[2] * k)]);
          });
      if (stops.length < 2) stops.push('#ffffff');
      if (waveOn) this.startWave(st, graph, stops);
      else this.startMotion(st, graph, stops);
    }
    const source = waveOn ? this.waveCanvas : this.eq?.canvas;
    if (!source || !source.width) return;
    for (const [canvas, flip] of [[right, 1], [left, -1]] as const) {
      const g = canvas.getContext('2d')!;
      g.setTransform(flip, 0, 0, 1, flip < 0 ? w : 0, 0);
      g.clearRect(0, 0, w, h);
      g.drawImage(source, 0, 0, w, srcH);
      if (!mirrored) continue;
      g.setTransform(flip, 0, 0, -1, flip < 0 ? w : 0, h); // the same picture, hanging below the middle line
      g.drawImage(source, 0, 0, w, srcH);
    }
  }

  private startMotion(st: ReturnType<WebEngine['getAudioSettings']>, graph: { ctx: AudioContext; node: AudioNode }, stops: string[]): void {
    this.wave?.clearAnimations();
    this.eq ??= new AudioMotionAnalyzer(this.eqSrc!, { audioCtx: graph.ctx, connectSpeakers: false });
    if (this.eqNode !== graph.node) {
      this.eq.disconnectInput();
      this.eq.connectInput(graph.node);
      this.eqNode = graph.node;
    }
    this.eq.registerGradient('set', { colorStops: stops });
    this.eq.setOptions({
      ledBars: false, lumiBars: false, mirror: 0, lineWidth: 0, fillAlpha: 1, showPeaks: true,
      overlay: true, showBgColor: false, bgAlpha: 0, showScaleX: false, showScaleY: false,
      gradient: 'set', barSpace: st.space, smoothing: st.smooth, minDecibels: -85, maxDecibels: -10 - st.gain * 35,
      ...EQ_STYLES[st.eq - MOTION_FROM],
    });
    this.eq.start();
  }

  /** Wave.js gets its own analyser: it changes the FFT size, which the particle features must not see. */
  private startWave(st: ReturnType<WebEngine['getAudioSettings']>, graph: { ctx: AudioContext; node: AudioNode }, stops: string[]): void {
    this.eq?.stop();
    this.waveAn ??= graph.ctx.createAnalyser();
    if (this.waveNode !== graph.node) {
      graph.node.connect(this.waveAn);
      this.waveNode = graph.node;
    }
    this.wave ??= new Wave(this.waveAn, this.waveCanvas);
    this.waveAn.smoothingTimeConstant = st.smooth;
    this.waveAn.maxDecibels = -10 - st.gain * 35;
    const Anim = this.wave.animations[WAVE_NAMES[st.eq - WAVE_FROM]];
    this.wave.clearAnimations();
    this.wave.addAnimation(new Anim({
      lineColor: { gradient: stops }, fillColor: { gradient: stops }, lineWidth: 2,
      count: Math.round(48 - st.space * 40),
    } as never));
  }

  private meter(f: AudioFeatures, dt: number): void {
    if (this.feed.kind) {
      this.silentFor = f.active ? 0 : this.silentFor + dt;
      if (this.silentFor > 5) this.say('NO SOUND ARRIVING');
      else if (this.status && this.status.textContent === 'NO SOUND ARRIVING') this.say('LISTENING');
    }
    this.beatVis = f.beat ? 1 : this.beatVis * Math.exp(-dt / 0.15);
    const set = (k: string, v: number) => {
      const el = this.bars.get(k);
      if (el) el.style.transform = `scaleY(${Math.max(0.04, Math.min(1, v)).toFixed(3)})`;
    };
    set('bass', f.bass);
    set('mid', f.mid);
    set('high', f.high);
    set('beat', this.beatVis);
  }
}
