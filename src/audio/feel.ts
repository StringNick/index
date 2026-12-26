// Pure TypeScript WebAudio port of:
// - zrowui-blood/pkg/feel/{sound,render,cues,mixer}.blood
// - zrow3/packages/ui_settings/cues.blood

export type FeelMode = 'more' | 'minimal' | 'off';
export type Pace = 'calm' | 'quick';

const STORAGE_KEY = 'zrowui:feel-mode';
const RATE = 44100;
const FLOOR = 0.0001;
const TAU = Math.PI * 2;
const CUT = 0.0008;
const LONGEST_S = 1.6;
const FADE_S = 0.003;
const SWEEP_EVERY = 32;

const GLASS = 2.76;
const SILK = 2.34;
const WOOD = 1.82;

const HOVER_EVERY_MS = 28;
const SAME_EVERY_MS = 40;
const RUSH_MS = 65;
const RUSH_MOST = 6;
const ROW_MS = 350;

// D major pentatonic from D5 (zrow3/packages/ui_settings/cues.blood)
const ONBOARDING_SCALE = [587.33, 659.26, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98];

type Voice = 'sine' | 'triangle' | 'band' | 'low' | 'struck';

interface Tick {
  voice: Voice;
  at: number;
  gain: number;
  freq: number;
  q: number;
  attack: number;
  decay: number;
  glideTo: number;
  glideTime: number;
  soft: boolean;
  ratio: number;
  index: number;
}

interface Shimmer {
  delay: number;
  feedback: number;
  wet: number;
  lowpass: number;
}

interface Sound {
  ticks: Tick[];
  shimmer: Shimmer | null;
}

interface CueDef {
  kind: 'hover' | 'control' | 'notice';
  sound: string;
  rate: number;
  db: number;
  takes: number;
  paced: boolean;
}

function tone(at: number, gain: number, freq: number, attack: number, decay: number): Tick {
  return {
    voice: 'sine',
    at,
    gain,
    freq,
    q: 0,
    attack,
    decay,
    glideTo: 0,
    glideTime: 0,
    soft: false,
    ratio: 0,
    index: 0,
  };
}

function breath(
  voice: 'band' | 'low',
  at: number,
  gain: number,
  freq: number,
  q: number,
  attack: number,
  decay: number,
): Tick {
  return { ...tone(at, gain, freq, attack, decay), voice, q };
}

function glide(t: Tick, to: number, time: number): Tick {
  return { ...t, glideTo: to, glideTime: time };
}

function tri(t: Tick): Tick {
  return { ...t, voice: 'triangle' };
}

function dropOf(gain: number, from: number, to: number, time: number, attack: number, decay: number): Tick {
  return { ...glide(tone(0, gain, from, attack, decay), to, time), soft: true };
}

function air(gain: number, from: number, to: number, q: number, attack: number, decay: number): Tick {
  return { ...glide(breath('band', 0, gain, from, q, attack, decay), to, attack + decay), soft: true };
}

function struck(
  at: number,
  gain: number,
  from: number,
  to: number,
  ratio: number,
  index: number,
  time: number,
): Tick {
  return { ...glide(tone(at, gain, from, 0.002, time), to, time), voice: 'struck', soft: true, ratio, index };
}

function dry(ticks: Tick[]): Sound {
  return { ticks, shimmer: null };
}

function wet(ticks: Tick[], delay: number, feedback: number, level: number, lowpass: number): Sound {
  return { ticks, shimmer: { delay, feedback, wet: level, lowpass } };
}

const SOUNDS: Record<string, Sound> = {
  chime: wet([tone(0, 0.36, 1046.5, 0.006, 0.226), tone(0.09, 0.32, 1568.0, 0.006, 0.266)], 0.12, 0.25, 0.18, 4000),
  sparkle: wet(
    [
      tone(0, 0.18, 1760, 0.003, 0.093),
      tone(0.045, 0.16, 2217, 0.003, 0.093),
      tone(0.09, 0.152, 2637, 0.003, 0.103),
      tone(0.135, 0.128, 3520, 0.003, 0.123),
    ],
    0.07,
    0.35,
    0.22,
    6000,
  ),
  droplet: wet([glide(tone(0, 0.3, 1200, 0.004, 0.204), 550, 0.14)], 0.09, 0.2, 0.15, 3000),
  bloom: wet([tone(0, 0.24, 528, 0.06, 0.38), tone(0, 0.2, 531.67, 0.06, 0.4)], 0.15, 0.2, 0.12, 2500),
  whisper: dry([breath('low', 0, 0.16, 1600, 0.7, 0.025, 0.155), glide(tone(0.01, 0.1, 880, 0.012, 0.152), 660, 0.14)]),
  tick: dry([breath('band', 0, 0.56, 5400, 1.8, 0.001, 0.019), tone(0, 0.072, 2600, 0.001, 0.013)]),
  press: dry([breath('band', 0, 0.52, 1700, 1.4, 0.001, 0.021)]),
  release: dry([breath('band', 0, 0.48, 4600, 1.8, 0.001, 0.017), tone(0.006, 0.08, 3200, 0.001, 0.051)]),
  toggle: dry([breath('band', 0, 0.48, 2200, 1.6, 0.001, 0.017), breath('band', 0.024, 0.4, 3800, 1.6, 0.001, 0.021)]),
  success: wet(
    [tone(0, 0.24, 880, 0.004, 0.094), tone(0.06, 0.24, 1108.73, 0.004, 0.104), tone(0.12, 0.28, 1318.51, 0.004, 0.184)],
    0.1,
    0.22,
    0.16,
    4500,
  ),
  error: dry([
    breath('band', 0, 0.52, 850, 1.1, 0.001, 0.036),
    tri(tone(0.025, 0.18, 440, 0.004, 0.094)),
    tri(tone(0.1, 0.16, 349.23, 0.004, 0.144)),
  ]),
  page: dry([
    breath('low', 0, 0.44, 1800, 0.7, 0.006, 0.086),
    breath('band', 0.04, 0.32, 4200, 1.2, 0.004, 0.069),
    tone(0.075, 0.08, 2400, 0.002, 0.047),
  ]),
  loading: wet([breath('low', 0, 0.14, 1400, 0.6, 0.035, 0.175), glide(tone(0, 0.2, 420, 0.025, 0.205), 630, 0.18)], 0.11, 0.18, 0.12, 2800),
  ready: wet(
    [
      breath('band', 0, 0.44, 3600, 1.8, 0.001, 0.021),
      tri(glide(tone(0.012, 0.22, 330, 0.004, 0.164), 660, 0.12)),
      tone(0.13, 0.24, 990, 0.004, 0.224),
    ],
    0.1,
    0.16,
    0.1,
    4200,
  ),
  pulse: dry([breath('band', 0, 0.32, 2600, 2.4, 0.001, 0.023), tri(glide(tone(0, 0.22, 620, 0.002, 0.087), 1240, 0.07))]),
  scan: wet([tone(0, 0.2, 740, 0.002, 0.057), tone(0.045, 0.18, 1110, 0.002, 0.057), tone(0.09, 0.16, 1665, 0.002, 0.072)], 0.065, 0.16, 0.1, 4200),
  arrival: wet(
    [
      breath('low', 0, 0.14, 900, 0.8, 0.05, 0.29),
      glide(tone(0, 0.22, 220, 0.04, 0.38), 440, 0.32),
      tone(0.12, 0.16, 659.25, 0.045, 0.365),
      tone(0.19, 0.128, 987.77, 0.045, 0.385),
    ],
    0.16,
    0.28,
    0.18,
    3200,
  ),
  open: dry([air(0.07, 2100, 3400, 1.0, 0.003, 0.038), struck(0, 0.12, 440, 659.25, SILK, 0.65, 0.075)]),
  close: dry([air(0.065, 2800, 1600, 1.0, 0.003, 0.032), struck(0, 0.11, 659.25, 440, SILK, 0.58, 0.068)]),
  on: dry([air(0.1, 1800, 3400, 1.0, 0.002, 0.022), dropOf(0.09, 440, 700, 0.04, 0.002, 0.06)]),
  off: dry([air(0.1, 3400, 1600, 1.0, 0.002, 0.022), dropOf(0.09, 700, 340, 0.04, 0.002, 0.06)]),
  up: dry([air(0.11, 4000, 0, 1.4, 0.001, 0.014), dropOf(0.11, 440, 587.33, 0.03, 0.001, 0.038)]),
  down: dry([air(0.11, 2400, 0, 1.4, 0.001, 0.014), dropOf(0.11, 587.33, 440, 0.03, 0.001, 0.038)]),
  note: dry([air(0.05, 3200, 2200, 1.3, 0.001, 0.01), struck(0, 0.12, 622.25, 622.25, GLASS, 0.5, 0.05)]),
  put: dry([air(0.12, 3400, 0, 1.4, 0.001, 0.018), struck(0, 0.13, 523.25, 523.25, GLASS, 1.0, 0.042)]),
  deny: dry([
    air(0.11, 1300, 0, 1.2, 0.001, 0.022),
    struck(0, 0.12, 220, 196, WOOD, 0.95, 0.045),
    struck(0.038, 0.1, 196, 174.61, WOOD, 0.85, 0.05),
  ]),
};

function makeCue(
  kind: CueDef['kind'],
  sound: string,
  rate: number,
  db: number,
  takes = 1,
  paced = false,
): CueDef {
  return { kind, sound, rate, db, takes, paced };
}

const MINIMAL_BLOCKED = new Set([
  'hover',
  'hover-any',
  'card',
  'step',
  'press',
  'release',
  'dead',
  'unfold',
  'fold',
  'layer-open',
  'layer-close',
  'page',
  'find',
  'leave',
]);

function lookupCue(name: string): CueDef | null {
  switch (name) {
    case 'hover': return makeCue('hover', 'tick', 1.0, -38, 3, false);
    case 'hover-any': return makeCue('hover', 'tick', 0.84, -42, 3, false);
    case 'step': return makeCue('control', 'tick', 1.0, -33, 3, true);
    case 'press': return makeCue('control', 'press', 1.0, -29, 3, true);
    case 'release': return makeCue('control', 'release', 1.0, -29, 3, true);
    case 'dead': return makeCue('control', 'deny', 1.0, -33, 1, false);
    case 'pick': return makeCue('control', 'toggle', 1.0, -27, 3, true);
    case 'switch-on': return makeCue('control', 'on', 1.0, -25, 3, true);
    case 'switch-off': return makeCue('control', 'off', 1.0, -26, 3, true);
    case 'up': return makeCue('control', 'up', 1.0, -27, 3, true);
    case 'down': return makeCue('control', 'down', 1.0, -27, 3, true);
    case 'unfold': return makeCue('control', 'bloom', 1.8, -34, 3, true);
    case 'fold': return makeCue('control', 'droplet', 1.35, -34, 3, true);
    case 'layer-open': return makeCue('control', 'open', 1.0, -28, 1, false);
    case 'layer-close': return makeCue('control', 'close', 1.0, -30, 1, false);
    case 'card': return makeCue('hover', 'whisper', 1.0, -38, 1, false);
    case 'page': return makeCue('control', 'page', 1.0, -30, 1, false);
    case 'arrive': return makeCue('control', 'arrival', 1.0, -28, 1, false);
    case 'leave': return makeCue('control', 'droplet', 0.8, -31, 1, false);
    case 'find': return makeCue('control', 'scan', 1.0, -30, 1, false);
    case 'send': return makeCue('control', 'pulse', 1.0, -23, 1, false);
    case 'confirm': return makeCue('control', 'pulse', 0.8, -26, 1, false);
    case 'begin': return makeCue('control', 'loading', 1.0, -29, 1, false);
    case 'copied': return makeCue('control', 'sparkle', 1.0, -31, 1, false);
    case 'lift': return makeCue('control', 'press', 1.35, -29, 1, false);
    case 'drop': return makeCue('control', 'put', 1.0, -25, 1, false);
    case 'finished': return makeCue('notice', 'ready', 1.0, -20, 1, false);
    case 'needs-input': return makeCue('notice', 'chime', 1.0, -18, 1, false);
    case 'failure': return makeCue('notice', 'error', 1.0, -20, 1, false);
    case 'notification': return makeCue('notice', 'success', 1.0, -23, 1, false);
    default: {
      if (name.startsWith('note:') && name.length === 6) {
        const idx = name.charCodeAt(5) - 48;
        if (idx >= 0 && idx <= 7) {
          return makeCue('control', 'note', Math.pow(2, idx / 6), -25, 1, false);
        }
      }
      return null;
    }
  }
}

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

function makeBiquad(low: boolean, freq: number, q: number): Biquad {
  const w = (TAU * Math.min(freq, RATE * 0.49)) / RATE;
  const c = Math.cos(w);
  const denom = low ? Math.pow(10, q / 20) : Math.max(0.05, q);
  const alpha = Math.sin(w) / (2 * denom);
  const a0 = 1 + alpha;
  const b0 = low ? (1 - c) / 2 : alpha;
  const b1 = low ? 1 - c : 0;
  const b2 = low ? (1 - c) / 2 : -alpha;
  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: (-2 * c) / a0,
    a2: (1 - alpha) / a0,
    x1: 0,
    x2: 0,
    y1: 0,
    y2: 0,
  };
}

function moveBiquad(f: Biquad, low: boolean, freq: number, q: number): void {
  const n = makeBiquad(low, freq, q);
  f.b0 = n.b0;
  f.b1 = n.b1;
  f.b2 = n.b2;
  f.a1 = n.a1;
  f.a2 = n.a2;
}

function runBiquad(f: Biquad, x: number): number {
  const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
  f.x2 = f.x1;
  f.x1 = x;
  f.y2 = f.y1;
  f.y1 = y;
  return y;
}

function countOf(seconds: number): number {
  return Math.round(seconds * RATE);
}

function tickLasts(t: Tick): number {
  return t.soft ? t.attack + t.decay * 3.0 : Math.max(t.attack, t.decay);
}

function pacedSound(s: Sound, pace: Pace): Sound {
  if (pace === 'calm') {
    return {
      ticks: s.ticks,
      shimmer: s.shimmer ?? { delay: 0.042, feedback: 0.34, wet: 0.2, lowpass: 3600 },
    };
  }
  return {
    shimmer: null,
    ticks: s.ticks.map((t) => ({
      ...t,
      decay: Math.max(t.decay * 0.55, t.attack + 0.004),
      freq: t.freq * 0.94,
      glideTo: t.glideTo * 0.94,
    })),
  };
}

function renderSound(s: Sound, rate: number, db: number, take: number): Float32Array {
  const jitter = take % 3 === 0 ? 0 : take % 3 === 1 ? 0.025 : -0.025;
  const tape = rate * (1 + jitter);
  let end = 0;
  for (const t of s.ticks) {
    end = Math.max(end, t.at + tickLasts(t));
  }
  if (s.shimmer && s.shimmer.feedback > 0) {
    end += s.shimmer.delay * (1 + Math.ceil(Math.log(FLOOR) / Math.log(s.shimmer.feedback)));
  }
  const totalLen = Math.max(1, countOf(Math.min(LONGEST_S, end / tape + 0.01)));
  const out = new Float64Array(totalLen);
  let seed = (0x9e3779b9 ^ Math.imul(take, 7919)) >>> 0;

  const nextNoise = (): number => {
    seed ^= (seed << 13) >>> 0;
    seed ^= seed >>> 17;
    seed ^= (seed << 5) >>> 0;
    return (seed >>> 0) / 2147483648 - 1;
  };

  for (const t of s.ticks) {
    const first = countOf(t.at / tape);
    const rise = Math.max(1, countOf(Math.max(FLOOR, t.attack / tape)));
    const all = Math.max(rise + 1, countOf(tickLasts(t) / tape));
    const peak = Math.max(FLOOR * 2, t.gain);
    const up = Math.pow(peak / FLOOR, 1 / rise);
    const down = t.soft
      ? Math.exp((-3.2 * tape) / (t.decay * RATE))
      : Math.pow(FLOOR / peak, 1 / (all - rise));
    const glideN = t.glideTo > 0 ? Math.max(1, countOf(t.glideTime / tape)) : 0;
    const bend = glideN > 0 ? Math.pow(t.glideTo / t.freq, 1 / glideN) : 1;
    const isNoise = t.voice === 'band' || t.voice === 'low';
    const q = isNoise ? t.q : 1;
    const filter = makeBiquad(t.voice === 'low', t.freq * tape, q);
    let env = t.soft ? 0 : FLOOR;
    let freq = t.freq * tape;
    let phase = 0;
    const bender = t.freq * tape * t.ratio;
    let depth = bender * t.index;
    const fades = t.voice === 'struck' ? Math.exp((-3.5 * tape) / (t.decay * RATE)) : 1;
    let bent = 0;

    for (let i = 0; i < all; i++) {
      const k = first + i;
      if (k >= out.length) break;
      if (isNoise && i < glideN && i % SWEEP_EVERY === 0) {
        moveBiquad(filter, t.voice === 'low', freq, q);
      }
      let wave = 0;
      if (t.voice === 'sine' || t.voice === 'struck') {
        wave = Math.sin(phase);
      } else if (t.voice === 'triangle') {
        wave = (2 / Math.PI) * Math.asin(Math.sin(phase));
      } else {
        wave = runBiquad(filter, nextNoise());
      }
      out[k] += wave * env;
      if (i >= rise) env *= down;
      else if (t.soft) env += peak / rise;
      else env *= up;
      phase += (TAU * (freq + depth * Math.sin(bent))) / RATE;
      bent += (TAU * bender) / RATE;
      depth *= fades;
      if (i < glideN) freq *= bend;
    }
  }

  if (s.shimmer) {
    const gap = Math.max(1, countOf(s.shimmer.delay / tape));
    const line = new Float64Array(gap);
    const damp = makeBiquad(true, s.shimmer.lowpass * tape, 1);
    let at = 0;
    for (let i = 0; i < out.length; i++) {
      const echo = runBiquad(damp, line[at]);
      line[at] = out[i] + echo * s.shimmer.feedback;
      out[i] += echo * s.shimmer.wet;
      at = at + 1 === gap ? 0 : at + 1;
    }
  }

  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak <= 0) return new Float32Array(0);
  let last = out.length;
  while (last > 1 && Math.abs(out[last - 1]) < peak * CUT) last--;
  const scale = Math.pow(10, db / 20) / peak;
  const fade = Math.min(last, countOf(FADE_S));
  const res = new Float32Array(last);
  for (let i = 0; i < last; i++) {
    const left = last - 1 - i;
    res[i] = out[i] * scale * (left < fade ? left / fade : 1);
  }
  return res;
}

interface OnboardingTone {
  f: number;
  at: number;
  gain: number;
  rise: number;
  fall: number;
  pan: number;
  wood: boolean;
}

function renderStereoOnboarding(seconds: number, tones: OnboardingTone[]): [Float32Array, Float32Array] {
  const n = Math.floor(seconds * RATE);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    let l = 0;
    let r = 0;
    for (const v of tones) {
      const s = t - v.at;
      if (s < 0) continue;
      const up = s < v.rise ? s / v.rise : 1;
      const env = up * up * (3 - 2 * up) * Math.exp(-s / v.fall);
      const wave = v.wood
        ? Math.sin(TAU * v.f * s) + 0.28 * Math.exp(-s / 0.035) * Math.sin(TAU * v.f * 3.98 * s)
        : 0.5 * Math.sin(TAU * v.f * s) +
          0.5 * Math.sin(TAU * v.f * 1.0035 * s) +
          0.12 * Math.sin(TAU * v.f * 2.0 * s);
      const x = wave * env * v.gain * 0.42;
      l += x * (1 - v.pan) * 1.4;
      r += x * v.pan * 1.4;
    }
    const tail = Math.min((seconds - t) / 0.03, 1);
    left[i] = Math.max(-1, Math.min(1, l * tail));
    right[i] = Math.max(-1, Math.min(1, r * tail));
  }
  return [left, right];
}

function onboardingCue(name: string): [Float32Array, Float32Array] | null {
  if (name === 'open') {
    return renderStereoOnboarding(3.4, [
      { f: 146.83, at: 0.0, gain: 0.30, rise: 0.50, fall: 1.15, pan: 0.5, wood: false },
      { f: 220.0, at: 0.10, gain: 0.22, rise: 0.45, fall: 1.05, pan: 0.32, wood: false },
      { f: 329.63, at: 0.26, gain: 0.17, rise: 0.40, fall: 1.0, pan: 0.70, wood: false },
      { f: 369.99, at: 0.46, gain: 0.15, rise: 0.40, fall: 1.0, pan: 0.42, wood: false },
      { f: 880.0, at: 1.05, gain: 0.09, rise: 0.004, fall: 0.55, pan: 0.62, wood: true },
      { f: 1174.66, at: 1.32, gain: 0.07, rise: 0.004, fall: 0.60, pan: 0.36, wood: true },
    ]);
  }
  if (name === 'ready') {
    return renderStereoOnboarding(3.0, [
      { f: 587.33, at: 0.0, gain: 0.17, rise: 0.003, fall: 0.40, pan: 0.36, wood: true },
      { f: 739.99, at: 0.11, gain: 0.16, rise: 0.003, fall: 0.42, pan: 0.46, wood: true },
      { f: 880.0, at: 0.22, gain: 0.16, rise: 0.003, fall: 0.45, pan: 0.56, wood: true },
      { f: 1174.66, at: 0.35, gain: 0.17, rise: 0.003, fall: 0.62, pan: 0.66, wood: true },
      { f: 146.83, at: 0.08, gain: 0.24, rise: 0.25, fall: 0.95, pan: 0.5, wood: false },
      { f: 293.66, at: 0.14, gain: 0.16, rise: 0.25, fall: 0.90, pan: 0.40, wood: false },
      { f: 440.0, at: 0.22, gain: 0.12, rise: 0.25, fall: 0.85, pan: 0.62, wood: false },
    ]);
  }
  if (name.startsWith('step-') && name.length === 6) {
    const idx = name.charCodeAt(5) - 48;
    if (idx >= 0 && idx <= 7) {
      const f = ONBOARDING_SCALE[idx];
      return renderStereoOnboarding(0.55, [
        { f, at: 0, gain: 0.20, rise: 0.002, fall: 0.11, pan: 0.46, wood: true },
        { f: f * 0.5, at: 0, gain: 0.10, rise: 0.003, fall: 0.09, pan: 0.56, wood: false },
      ]);
    }
  }
  return null;
}

type LayerKind = 'hover' | 'press' | 'click' | 'window' | 'own';

function layerOf(name: string): LayerKind {
  if (name === 'hover' || name === 'hover-any' || name === 'card') return 'hover';
  if (name === 'press') return 'press';
  if (
    name === 'release' ||
    name === 'step' ||
    name === 'pick' ||
    name === 'switch-on' ||
    name === 'switch-off' ||
    name === 'unfold' ||
    name === 'fold' ||
    name === 'up' ||
    name === 'down'
  ) {
    return 'click';
  }
  if (name === 'layer-open' || name === 'layer-close' || name === 'page') return 'window';
  return 'own';
}

function readInitialMode(): FeelMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'more' || saved === 'minimal' || saved === 'off') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 'off';
  }
  return 'minimal';
}

export class FeelAudioEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private last = new Map<string, number>();
  private hoverMs: number | null = null;
  private anyMs: number | null = null;
  private rush = 0;
  private take = 0;
  private pressMs: number | null = null;
  private clickMs: number | null = null;
  private down = false;
  private quick = false;
  private mode: FeelMode;
  private listeners = new Set<(mode: FeelMode) => void>();

  constructor() {
    this.mode = readInitialMode();
    if (typeof window !== 'undefined') {
      const unlockOnce = () => {
        if (this.mode !== 'off') this.ensureContext();
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
      };
      window.addEventListener('pointerdown', unlockOnce, { passive: true });
      window.addEventListener('keydown', unlockOnce, { passive: true });
    }
  }

  getMode(): FeelMode {
    return this.mode;
  }

  setMode(next: FeelMode): void {
    this.mode = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    if (next !== 'off') {
      this.ensureContext();
      this.play('pick', 0, true);
    }
    for (const fn of this.listeners) fn(next);
  }

  cycleMode(): FeelMode {
    const order: FeelMode[] = ['minimal', 'more', 'off'];
    const next = order[(order.indexOf(this.mode) + 1) % order.length];
    this.setMode(next);
    return next;
  }

  subscribe(fn: (mode: FeelMode) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private since(prev: number | null, now: number, room: number): boolean {
    return prev === null || now < prev || now - prev >= room;
  }

  private allowed(name: string): boolean {
    if (this.mode === 'off') return false;
    if (this.mode === 'more') return true;
    return !MINIMAL_BLOCKED.has(name);
  }

  private getBuffer(ctx: AudioContext, name: string, recIdx: number): AudioBuffer | null {
    const key = `${name}#${recIdx}`;
    const cached = this.buffers.get(key);
    if (cached) return cached;

    const ob = onboardingCue(name);
    if (ob) {
      const [l, r] = ob;
      const buf = ctx.createBuffer(2, l.length, RATE);
      buf.copyToChannel(l as Float32Array<ArrayBuffer>, 0);
      buf.copyToChannel(r as Float32Array<ArrayBuffer>, 1);
      this.buffers.set(key, buf);
      return buf;
    }

    const cue = lookupCue(name);
    if (!cue) return null;
    const base = SOUNDS[cue.sound];
    if (!base) return null;
    const isQuick = cue.paced && recIdx >= cue.takes;
    const take = isQuick ? recIdx - cue.takes : recIdx;
    const sound = cue.paced ? pacedSound(base, isQuick ? 'quick' : 'calm') : base;
    const db = isQuick ? cue.db - 2 : cue.db;
    const pcm = renderSound(sound, cue.rate, db, take);
    if (pcm.length === 0) return null;
    const buf = ctx.createBuffer(1, pcm.length, RATE);
    buf.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
    this.buffers.set(key, buf);
    return buf;
  }

  play(name: string, pan = 0, force = false): boolean {
    if (!force && !this.allowed(name)) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const now = performance.now();
    const layer = layerOf(name);
    if (!force) {
      if (layer === 'hover' && !this.since(this.hoverMs, now, HOVER_EVERY_MS)) return false;
      const prev = this.last.get(name) ?? null;
      if (!this.since(prev, now, SAME_EVERY_MS)) return false;
    }

    if (layer === 'hover') this.hoverMs = now;
    this.last.set(name, now);
    if (layer === 'press') {
      this.quick = !this.since(this.pressMs, now, ROW_MS);
      this.pressMs = now;
      this.down = true;
    } else if (layer === 'click') {
      if (!this.down) this.quick = !this.since(this.clickMs, now, ROW_MS);
      this.clickMs = now;
      this.down = false;
    }

    if (this.since(this.anyMs, now, RUSH_MS)) {
      if (this.rush > 0) this.rush -= 1;
    } else {
      this.rush = Math.min(this.rush + 1, RUSH_MOST);
    }
    this.anyMs = now;
    this.take += 1;

    const cue = lookupCue(name);
    const recIdx =
      cue === null
        ? 0
        : (cue.takes < 2 ? 0 : this.take % cue.takes) + (cue.paced && this.quick ? cue.takes : 0);

    const buf = this.getBuffer(ctx, name, recIdx);
    if (!buf) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const gainNode = ctx.createGain();
    const rushGain = this.rush > 1 ? 1.0 - this.rush * 0.08 : 1.0;
    gainNode.gain.value = Math.max(0.15, rushGain);

    const clampedPan = Math.max(-0.25, Math.min(0.25, pan));
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      src.connect(gainNode);
      gainNode.connect(panner);
      panner.connect(ctx.destination);
    } else {
      src.connect(gainNode);
      gainNode.connect(ctx.destination);
    }
    src.start();
    return true;
  }

  /** Computes stereo pan (-0.25..+0.25) from pointer X relative to viewport width. */
  panFromEvent(ev: MouseEvent | PointerEvent | Element): number {
    const w = Math.max(1, window.innerWidth || 1280);
    if ('clientX' in ev && typeof ev.clientX === 'number') {
      return (ev.clientX / w - 0.5) * 0.5;
    }
    const r = (ev as Element).getBoundingClientRect();
    return ((r.left + r.width / 2) / w - 0.5) * 0.5;
  }
}

export const feel = new FeelAudioEngine();

export const MODE_LABELS: Record<FeelMode, string> = {
  more: 'More',
  minimal: 'Min',
  off: 'Off',
};
