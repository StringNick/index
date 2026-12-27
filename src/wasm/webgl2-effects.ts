// The effect plan of a frame on WebGL 2: scratch textures, blur kernels and the shaders an application brings with it.
// Row 0 of every scratch texture is its top row, as on the other backends, so a shader's `zr_backdrop(p)` means the same everywhere.

import { INPUT_BLUR, INPUT_CONTENT_BLUR, StepKind, type FrameEffects, type Shade, type Step } from './frame-effects';

export interface Picture {
  tex: WebGLTexture;
  /** A layer of this frame: its colours are premultiplied. */
  layer: boolean;
}

/** Draws batches `first..end` into the bound framebuffer of `w` x `h`, whose corner is at (`x`, `y`) of the frame. */
export type DrawBatches = (first: number, end: number, w: number, h: number, x: number, y: number, pictures: (Picture | null)[]) => void;

interface Scratch {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

type Uniforms = Record<string, WebGLUniformLocation | null>;

interface Program {
  prog: WebGLProgram;
  at: Uniforms;
}

const QUAD_VERT = `#version 300 es
precision highp float;
uniform vec2 zr_quad_frame;
uniform vec4 zr_quad;
uniform vec2 zr_quad_local;
out vec2 zr_local;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  zr_local = zr_quad_local + corner * zr_quad.zw;
  gl_Position = vec4((zr_quad.xy + corner * zr_quad.zw) / zr_quad_frame * 2.0 - 1.0, 0.0, 1.0);
}`;

const SHADE_UNIFORMS = [
  'zr_quad_frame', 'zr_quad', 'zr_quad_local', 'zr_size', 'zr_scale', 'zr_time', 'zr_origin', 'zr_target', 'zr_layer', 'zr_words',
  'zr_tex_backdrop', 'zr_tex_content', 'zr_tex_blur', 'zr_tex_content_blur', 'zr_tex_image0', 'zr_tex_image1',
];

// `fx6a_down` and `fx6a_gaussian` of the engine: a box average, then one line of a Gaussian. With `uTint` empty pixels do not count.
const DOWN_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform ivec2 uOrigin;
uniform int uD;
uniform bool uTint;
out vec4 outColor;
void main() {
  ivec2 size = textureSize(uSource, 0);
  ivec2 from = uOrigin + ivec2(gl_FragCoord.xy) * uD;
  vec4 sum = vec4(0.0);
  float n = 0.0;
  for (int y = 0; y < uD; y++) for (int x = 0; x < uD; x++) {
    ivec2 q = from + ivec2(x, y);
    if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size))) continue;
    vec4 s = texelFetch(uSource, q, 0);
    if (uTint && s.a <= 0.0) continue;
    sum += s;
    n += 1.0;
  }
  outColor = uTint ? (n > 0.0 ? sum / n : vec4(0.0)) : sum / float(uD * uD);
}`;

const GAUSSIAN_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform int uRadius;
uniform float uSigma;
uniform bool uVertical;
uniform bool uTint;
out vec4 outColor;
void main() {
  ivec2 size = textureSize(uSource, 0);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 sum = vec4(0.0);
  float weight = 0.0;
  for (int i = -uRadius; i <= uRadius; i++) {
    float w = i == 0 ? 1.0 : exp(-float(i * i) / (2.0 * uSigma * uSigma));
    ivec2 q = p + (uVertical ? ivec2(0, i) : ivec2(i, 0));
    bool inside = all(greaterThanEqual(q, ivec2(0))) && all(lessThan(q, size));
    vec4 s = inside ? texelFetch(uSource, q, 0) : vec4(0.0);
    if (uTint && s.a <= 0.0) continue;
    sum += s * w;
    weight += w;
  }
  outColor = weight > 0.0 ? sum / weight : vec4(0.0);
}`;

export class EffectDrawer {
  private programs = new Map<number, Program>();
  private scratch = new Map<number, Scratch>();
  private down: Program | null = null;
  private gaussian: Program | null = null;

  constructor(
    private gl: WebGL2RenderingContext,
    private empty: WebGLTexture,
  ) {}

  /** Null when `source` is ready to draw as `slot`, else what the compiler said. */
  compile(slot: number, source: string): string | null {
    this.forget(slot);
    const built = this.build(source, SHADE_UNIFORMS);
    if (typeof built === 'string') return built;
    this.programs.set(slot, built);
    return null;
  }

  forget(slot: number): void {
    const old = this.programs.get(slot);
    if (!old) return;
    this.gl.deleteProgram(old.prog);
    this.programs.delete(slot);
  }

  /** Runs the plan and leaves the frame in the canvas of the page. */
  run(fx: FrameEffects, uploaded: (id: number) => WebGLTexture | null, clear: [number, number, number, number], width: number, height: number, draw: DrawBatches): void {
    const gl = this.gl;
    const pictures: (Picture | null)[] = Array.from(fx.pictures, (id) => {
      const tex = id > 0 ? uploaded(id) : null;
      return tex ? { tex, layer: false } : null;
    });
    const used = new Set<number>();
    for (const st of fx.steps) {
      switch (st.kind) {
        case StepKind.Need:
          used.add(st.target);
          this.need(st.target, st.target === 0 ? width : st.w, st.target === 0 ? height : st.h);
          break;
        case StepKind.Draw: {
          const to = this.bind(st.target);
          if (!to) break;
          if (st.flag & 1) {
            gl.disable(gl.SCISSOR_TEST);
            if (st.target === 0) gl.clearColor(...clear);
            else gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
          }
          draw(st.first, st.end, to.w, to.h, st.x, st.y, pictures);
          break;
        }
        case StepKind.Kernel:
          this.kernel(st);
          break;
        case StepKind.Publish: {
          const made = this.scratch.get(st.target);
          if (made && st.image > 0) pictures[st.image - 1] = { tex: made.tex, layer: true };
          break;
        }
        case StepKind.Shade:
          this.shade(st, fx.shades[st.first], pictures);
          break;
        case StepKind.Present: {
          const from = this.scratch.get(0);
          if (!from) break;
          gl.disable(gl.SCISSOR_TEST);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from.fbo);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
          // The canvas of a page has its first row at the bottom.
          gl.blitFramebuffer(0, 0, width, height, 0, height, width, 0, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          break;
        }
      }
    }
    for (const id of [...this.scratch.keys()]) if (!used.has(id)) this.drop(id);
  }

  dispose(): void {
    for (const id of [...this.scratch.keys()]) this.drop(id);
    for (const slot of [...this.programs.keys()]) this.forget(slot);
    if (this.down) this.gl.deleteProgram(this.down.prog);
    if (this.gaussian) this.gl.deleteProgram(this.gaussian.prog);
    this.down = this.gaussian = null;
  }

  private shade(st: Step, shade: Shade | undefined, pictures: (Picture | null)[]): void {
    const gl = this.gl;
    const source = this.scratch.get(st.source);
    const to = this.bind(st.target);
    if (!shade || !source || !to) return;
    const direct = st.source === st.target;
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    if (!direct) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    const p = this.programs.get(shade.slot);
    if (!p) return;
    const { scale } = shade;
    const frame = [to.w / scale, to.h / scale];
    const size = direct ? [st.w / scale, st.h / scale] : frame;
    gl.useProgram(p.prog);
    gl.uniform2f(p.at.zr_quad_frame, frame[0], frame[1]);
    gl.uniform4f(p.at.zr_quad, direct ? st.x / scale : 0, direct ? st.y / scale : 0, size[0], size[1]);
    gl.uniform2f(p.at.zr_quad_local, shade.local[0], shade.local[1]);
    gl.uniform2f(p.at.zr_size, shade.box[0], shade.box[1]);
    gl.uniform1f(p.at.zr_scale, scale);
    gl.uniform1f(p.at.zr_time, shade.time);
    gl.uniform2f(p.at.zr_origin, st.x, st.y);
    gl.uniform2f(p.at.zr_target, source.w, source.h);
    gl.uniform4f(p.at.zr_layer, shade.local[0], shade.local[1], size[0], size[1]);
    if (p.at.zr_words && shade.words.length >= 4) gl.uniform4fv(p.at.zr_words, shade.words, 0, shade.words.length & ~3);
    const blur = st.image ? this.scratch.get(st.image)?.tex : null;
    // A pass never samples what it draws into.
    this.sampler(p.at.zr_tex_backdrop, 0, direct ? null : source.tex);
    this.sampler(p.at.zr_tex_content, 1, st.end ? this.scratch.get(st.end)?.tex : null);
    this.sampler(p.at.zr_tex_blur, 2, st.flag & INPUT_BLUR ? blur : null);
    this.sampler(p.at.zr_tex_content_blur, 3, st.flag & INPUT_CONTENT_BLUR ? blur : null);
    this.sampler(p.at.zr_tex_image0, 4, shade.images[0] ? pictures[shade.images[0] - 1]?.tex : null);
    this.sampler(p.at.zr_tex_image1, 5, shade.images[1] ? pictures[shade.images[1] - 1]?.tex : null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    for (let unit = 0; unit < 6; unit++) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  private kernel(st: Step): void {
    const gl = this.gl;
    const source = this.scratch.get(st.source);
    const to = this.bind(st.target);
    if (!source || !to || source === to) return;
    const p = st.gaussian
      ? (this.gaussian ??= this.kernelProgram(GAUSSIAN_FRAG, ['uSource', 'uRadius', 'uSigma', 'uVertical', 'uTint']))
      : (this.down ??= this.kernelProgram(DOWN_FRAG, ['uSource', 'uOrigin', 'uD', 'uTint']));
    if (!p) return;
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(p.prog);
    gl.uniform2f(p.at.zr_quad_frame, 1, 1);
    gl.uniform4f(p.at.zr_quad, 0, 0, 1, 1);
    this.sampler(p.at.uSource, 0, source.tex);
    gl.uniform1i(p.at.uTint, st.tint);
    if (st.gaussian) {
      gl.uniform1i(p.at.uRadius, st.radius);
      gl.uniform1f(p.at.uSigma, st.sigma);
      gl.uniform1i(p.at.uVertical, st.vertical ? 1 : 0);
    } else {
      gl.uniform2i(p.at.uOrigin, st.x, st.y);
      gl.uniform1i(p.at.uD, st.d);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  private kernelProgram(frag: string, names: string[]): Program | null {
    const built = this.build(frag, ['zr_quad_frame', 'zr_quad', ...names]);
    if (typeof built !== 'string') return built;
    console.error('[zrowui]', built);
    return null;
  }

  private sampler(at: WebGLUniformLocation | null, unit: number, tex: WebGLTexture | null | undefined): void {
    if (!at) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex ?? this.empty);
    gl.uniform1i(at, unit);
  }

  private need(id: number, w: number, h: number): void {
    const old = this.scratch.get(id);
    if (old && old.w === w && old.h === h) return;
    this.drop(id);
    const gl = this.gl;
    const tex = gl.createTexture();
    const fbo = gl.createFramebuffer();
    if (!tex || !fbo) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    this.scratch.set(id, { tex, fbo, w, h });
  }

  private bind(id: number): Scratch | undefined {
    const s = this.scratch.get(id);
    if (!s) return undefined;
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, s.fbo);
    this.gl.viewport(0, 0, s.w, s.h);
    return s;
  }

  private drop(id: number): void {
    const s = this.scratch.get(id);
    if (!s) return;
    this.gl.deleteFramebuffer(s.fbo);
    this.gl.deleteTexture(s.tex);
    this.scratch.delete(id);
  }

  private build(frag: string, names: string[]): Program | string {
    const gl = this.gl;
    const parts: [number, string][] = [[gl.VERTEX_SHADER, QUAD_VERT], [gl.FRAGMENT_SHADER, frag]];
    const prog = gl.createProgram();
    if (!prog) return 'the browser gave no program';
    let why = '';
    for (const [type, text] of parts) {
      const s = gl.createShader(type);
      if (!s) return 'the browser gave no shader';
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) why ||= gl.getShaderInfoLog(s) || 'the shader did not compile';
      gl.attachShader(prog, s);
      gl.deleteShader(s);
    }
    if (!why) {
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) why = gl.getProgramInfoLog(prog) || 'the shader did not link';
    }
    if (why) {
      gl.deleteProgram(prog);
      // ANGLE ends its log with a zero byte.
      return why.replace(/\0/g, '').trim();
    }
    const at: Uniforms = {};
    for (const n of names) at[n] = gl.getUniformLocation(prog, n);
    return { prog, at };
  }
}
