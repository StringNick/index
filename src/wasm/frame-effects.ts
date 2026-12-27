// The words of `gl_render_effects`, written by `pack_frame_effects` in zrowui-blood (pkg/wasm_runtime/frame_effects.blood).

const VERSION = 1;
const HEAD = 6;
const SHADE = 12;
const STEP = 17;

export const enum StepKind {
  Need = 0,
  Draw = 1,
  Kernel = 2,
  Publish = 3,
  Present = 4,
  Shade = 5,
}

/** The pictures a shade reads, bits of `Shade.inputs` and of `Step.flag`. */
export const INPUT_BLUR = 4;
export const INPUT_CONTENT_BLUR = 8;

export interface Shade {
  slot: number;
  words: Float32Array;
  scale: number;
  time: number;
  local: [number, number];
  box: [number, number];
  images: [number, number];
}

export interface Step {
  kind: StepKind;
  gaussian: boolean;
  target: number;
  source: number;
  first: number;
  end: number;
  image: number;
  w: number;
  h: number;
  flag: number;
  d: number;
  radius: number;
  sigma: number;
  vertical: boolean;
  x: number;
  y: number;
  tint: number;
}

export interface FrameEffects {
  /** The batches of the frame stand this many pixels further right and down. */
  pad: number;
  /** Per picture of the frame the id it was uploaded under, 0 for a layer. */
  pictures: Uint32Array;
  shades: Shade[];
  steps: Step[];
}

/** Null for a layout this page does not know: a module newer than the page. */
export function readFrameEffects(memory: ArrayBuffer, ptr: number, len: number): FrameEffects | null {
  if (len < HEAD || ptr + len * 4 > memory.byteLength) return null;
  // A copy: the views outlive a `memory.grow` this way.
  const u = new Uint32Array(memory.slice(ptr, ptr + len * 4));
  const f = new Float32Array(u.buffer);
  if (u[0] !== VERSION) return null;
  const [, pad, nPictures, nShades, nSteps, nWords] = u;
  const shadesAt = HEAD + nPictures;
  const stepsAt = shadesAt + nShades * SHADE;
  const wordsAt = stepsAt + nSteps * STEP;
  if (wordsAt + nWords > len) return null;

  const shades: Shade[] = [];
  for (let i = 0; i < nShades; i++) {
    const o = shadesAt + i * SHADE;
    const first = wordsAt + u[o + 1];
    shades.push({
      slot: u[o],
      words: f.subarray(first, first + u[o + 2]),
      scale: f[o + 3] > 0 ? f[o + 3] : 1,
      time: f[o + 4],
      local: [f[o + 5], f[o + 6]],
      box: [f[o + 7], f[o + 8]],
      images: [u[o + 10], u[o + 11]],
    });
  }
  const steps: Step[] = [];
  for (let i = 0; i < nSteps; i++) {
    const o = stepsAt + i * STEP;
    steps.push({
      kind: u[o],
      gaussian: u[o + 1] === 1,
      target: u[o + 2],
      source: u[o + 3],
      first: u[o + 4],
      end: u[o + 5],
      image: u[o + 6],
      w: u[o + 7],
      h: u[o + 8],
      flag: u[o + 9],
      d: u[o + 10],
      radius: u[o + 11],
      sigma: f[o + 12],
      vertical: u[o + 13] !== 0,
      x: f[o + 14],
      y: f[o + 15],
      tint: u[o + 16],
    });
  }
  return { pad, pictures: u.subarray(HEAD, HEAD + nPictures), shades, steps };
}
