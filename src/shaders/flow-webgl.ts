// WebGL2 renderer for the `flow` variant: a stable-fluids smoke simulation at low resolution,
// composited with additive neon ribbons. Requires RGBA16F render targets; without them create() returns null.

import {
  FLOW_ADVECT_FS,
  FLOW_CURL_FS,
  FLOW_DISPLAY_FS,
  FLOW_DIV_FS,
  FLOW_GRAD_FS,
  FLOW_JACOBI_FS,
  FLOW_QUAD_VS,
  FLOW_RIBBON_FS,
  FLOW_RIBBON_VS,
  FLOW_SPLAT_DYE_FS,
  FLOW_SPLAT_VEL_FS,
  FLOW_VORT_FS,
} from './flow-glsl';
import { NODES, RIBBONS, type FlowRig, paletteAt } from './flow-ribbons';

const SPLATS = 24;
const VORTICITY = 12;
// The drawn curve passes between the nodes: this many points for each gap, and a round cap before the first one.
const SUB = 5;
const POINTS = (NODES - 1) * SUB + 1;
const STRIDE = 8;
const CAP = 44;

// Quality steps for the sim grid, dye grid, pressure iterations and the DPR cap.
// The adaptive loop moves one step at a time when frames run slow or fast.
const QUALITY = [
  { simH: 96, dyeH: 256, jacobi: 24, dpr: 1.5 },
  { simH: 80, dyeH: 192, jacobi: 14, dpr: 1.25 },
  { simH: 64, dyeH: 160, jacobi: 8, dpr: 1 },
];

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

// Ping-pong pair: read = t[r], write = t[r ^ 1].
interface Pair {
  t: [Target, Target];
  r: number;
}

class Prog {
  private readonly cache = new Map<string, WebGLUniformLocation | null>();
  constructor(
    private readonly gl: WebGL2RenderingContext,
    readonly p: WebGLProgram,
  ) {}
  loc(name: string): WebGLUniformLocation | null {
    let l = this.cache.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.p, name);
      this.cache.set(name, l);
    }
    return l;
  }
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('flow: createShader failed');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`flow: shader compile failed: ${log}`);
  }
  return s;
}

function link(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): Prog {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const p = gl.createProgram();
  if (!p) throw new Error('flow: createProgram failed');
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`flow: link failed: ${log}`);
  }
  return new Prog(gl, p);
}

export class FlowGL {
  readonly backend = 'WebGL2' as const;

  private readonly gl: WebGL2RenderingContext;
  private readonly canvas: HTMLCanvasElement;
  private readonly onLost?: () => void;
  private progs!: {
    advect: Prog;
    splatVel: Prog;
    splatDye: Prog;
    curl: Prog;
    vort: Prog;
    div: Prog;
    jacobi: Prog;
    grad: Prog;
    display: Prog;
    ribbon: Prog;
  };
  private vao!: WebGLVertexArrayObject;
  private ribbonVao!: WebGLVertexArrayObject;
  private ribbonBuf!: WebGLBuffer;
  private targets: Target[] = [];
  private vel!: Pair;
  private dye!: Pair;
  private press!: Pair;
  private divT!: Target;
  private curlT!: Target;

  private level = 0;
  private allocKey = '';
  private aspect = 1.6;
  private wCss = 1280;
  private hCss = 800;
  private wPx = 1;
  private hPx = 1;
  private simW = 1;
  private simH = 1;
  private dyeW = 1;
  private dyeH = 1;
  private lost = false;
  private frameMs = 16;
  private slowRun = 0;
  private fastRun = 0;

  private readonly ribbonData = new Float32Array(RIBBONS * (POINTS + 1) * 6 * STRIDE);
  private readonly sPos = new Float32Array(SPLATS * 4);
  private readonly sVec = new Float32Array(SPLATS * 4);
  private readonly sCol = new Float32Array(SPLATS * 4);

  private constructor(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, onLost?: () => void) {
    this.gl = gl;
    this.canvas = canvas;
    this.onLost = onLost;
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        this.lost = true;
        this.onLost?.();
      },
      false,
    );
    canvas.addEventListener(
      'webglcontextrestored',
      () => {
        try {
          this.setup();
          this.lost = false;
        } catch (err) {
          console.warn('flow: context restore failed', err);
        }
      },
      false,
    );
  }

  /** Returns null when WebGL2 or RGBA16F render targets are unavailable. */
  static create(canvas: HTMLCanvasElement, onLost?: () => void): FlowGL | null {
    try {
      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        powerPreference: 'default',
      });
      if (!gl) return null;
      const f = new FlowGL(gl, canvas, onLost);
      f.setup();
      return f;
    } catch (err) {
      console.warn('flow: WebGL2 unavailable', err);
      return null;
    }
  }

  /** Device-pixel cap for the current quality level. */
  get dprCap(): number {
    return QUALITY[this.level].dpr;
  }

  isLost(): boolean {
    return this.lost || this.gl.isContextLost();
  }

  private setup(): void {
    const gl = this.gl;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
      throw new Error('flow: no colour-renderable half float');
    }
    this.progs = {
      advect: link(gl, FLOW_QUAD_VS, FLOW_ADVECT_FS),
      splatVel: link(gl, FLOW_QUAD_VS, FLOW_SPLAT_VEL_FS),
      splatDye: link(gl, FLOW_QUAD_VS, FLOW_SPLAT_DYE_FS),
      curl: link(gl, FLOW_QUAD_VS, FLOW_CURL_FS),
      vort: link(gl, FLOW_QUAD_VS, FLOW_VORT_FS),
      div: link(gl, FLOW_QUAD_VS, FLOW_DIV_FS),
      jacobi: link(gl, FLOW_QUAD_VS, FLOW_JACOBI_FS),
      grad: link(gl, FLOW_QUAD_VS, FLOW_GRAD_FS),
      display: link(gl, FLOW_QUAD_VS, FLOW_DISPLAY_FS),
      ribbon: link(gl, FLOW_RIBBON_VS, FLOW_RIBBON_FS),
    };
    this.vao = gl.createVertexArray() as WebGLVertexArrayObject;
    this.ribbonVao = gl.createVertexArray() as WebGLVertexArrayObject;
    this.ribbonBuf = gl.createBuffer() as WebGLBuffer;
    gl.bindVertexArray(this.ribbonVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbonBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.ribbonData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STRIDE * 4, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, STRIDE * 4, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, STRIDE * 4, 24);
    gl.bindVertexArray(null);
    this.allocKey = '';
    this.ensureAlloc();
  }

  private ensureAlloc(): void {
    const key = `${this.level}:${this.aspect.toFixed(2)}`;
    if (key !== this.allocKey) {
      this.allocKey = key;
      this.allocate();
    }
  }

  private allocate(): void {
    const gl = this.gl;
    for (const t of this.targets) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    this.targets = [];
    const q = QUALITY[this.level];
    this.simH = q.simH;
    this.simW = Math.max(4, Math.round(q.simH * this.aspect));
    this.dyeH = q.dyeH;
    this.dyeW = Math.max(4, Math.round(q.dyeH * this.aspect));
    const sim = (): Target => this.target(this.simW, this.simH);
    const dye = (): Target => this.target(this.dyeW, this.dyeH);
    this.vel = { t: [sim(), sim()], r: 0 };
    this.press = { t: [sim(), sim()], r: 0 };
    this.dye = { t: [dye(), dye()], r: 0 };
    this.divT = sim();
    this.curlT = sim();
  }

  private target(w: number, h: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) throw new Error('flow: RGBA16F target incomplete');
    const t: Target = { tex, fbo, w, h };
    this.targets.push(t);
    return t;
  }

  resize(wCss: number, hCss: number, dpr: number): void {
    this.wCss = Math.max(1, wCss);
    this.hCss = Math.max(1, hCss);
    const d = Math.min(QUALITY[this.level].dpr, Math.max(1, dpr));
    this.wPx = Math.max(1, Math.round(this.wCss * d));
    this.hPx = Math.max(1, Math.round(this.hCss * d));
    this.canvas.width = this.wPx;
    this.canvas.height = this.hPx;
    this.aspect = this.wCss / this.hCss;
    this.ensureAlloc();
  }

  /** Feeds frame times (wall ms). Returns true when the quality level changed and the caller must re-measure. */
  reportFrame(ms: number): boolean {
    this.frameMs += (ms - this.frameMs) * 0.05;
    if (this.frameMs > 26) {
      this.fastRun = 0;
      if (++this.slowRun > 120 && this.level < QUALITY.length - 1) {
        this.slowRun = 0;
        this.level++;
        this.ensureAlloc();
        return true;
      }
    } else if (this.frameMs < 14) {
      this.slowRun = 0;
      if (++this.fastRun > 600 && this.level > 0) {
        this.fastRun = 0;
        this.level--;
        this.ensureAlloc();
        return true;
      }
    } else {
      this.slowRun = 0;
      this.fastRun = 0;
    }
    return false;
  }

  /** Runs sim steps without drawing, so the first visible frame already has smoke and ribbons. */
  warm(rig: FlowRig, t0: number, steps = 90): void {
    for (let i = steps; i > 0; i--) {
      const t = t0 - i / 30;
      rig.step(1 / 30, t);
      this.simStep(rig, 1 / 30, t, 1);
    }
  }

  /** One frame. The caller has already stepped the rig when `step` is true. */
  frame(rig: FlowRig, dt: number, t: number, level: number, step: boolean): void {
    if (this.isLost()) return;
    if (step) this.simStep(rig, dt, t, level);
    this.render(rig, t, level);
  }

  private draw(prog: Prog, dest: Target | null, w: number, h: number, texs: WebGLTexture[], set: () => void): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest ? dest.fbo : null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog.p);
    for (let i = 0; i < texs.length; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texs[i]);
    }
    set();
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private static rd(p: Pair): Target {
    return p.t[p.r];
  }

  private static wr(p: Pair): Target {
    return p.t[p.r ^ 1];
  }

  private static sw(p: Pair): void {
    p.r ^= 1;
  }

  /** Builds splat points: ribbon nodes (velocity and colour) plus two autonomous stirrers. */
  private buildSplats(rig: FlowRig, t: number, level: number): number {
    let n = 0;
    const H = this.hCss;
    const add = (x: number, y: number, vx: number, vy: number, s: number, c: [number, number, number]): void => {
      if (n >= SPLATS) return;
      const i = n * 4;
      this.sPos[i] = x / H;
      this.sPos[i + 1] = 1 - y / H;
      this.sPos[i + 2] = s * level;
      this.sPos[i + 3] = 0;
      this.sVec[i] = vx / H;
      this.sVec[i + 1] = -vy / H;
      this.sVec[i + 2] = 0;
      this.sVec[i + 3] = 0;
      this.sCol[i] = c[0];
      this.sCol[i + 1] = c[1];
      this.sCol[i + 2] = c[2];
      this.sCol[i + 3] = 0;
      n++;
    };
    for (let r = 0; r < RIBBONS; r++) {
      for (const i of [0, 6, 14]) {
        const j = r * NODES + i;
        const u = i / (NODES - 1);
        // Smoke takes its tint from the page accents (coral, ice) mixed with the neon colour.
        const accent: [number, number, number] = r % 2 === 0 ? [0.88, 0.48, 0.37] : [0.494, 0.651, 1.0];
        const neon = paletteAt(u * 0.8 + r * 0.17 + t * 0.035);
        const tint: [number, number, number] = [
          neon[0] * 0.45 + accent[0] * 0.55,
          neon[1] * 0.45 + accent[1] * 0.55,
          neon[2] * 0.45 + accent[2] * 0.55,
        ];
        add(rig.px[j], rig.py[j], rig.vx[j], rig.vy[j], 0.6, tint);
      }
    }
    const a = rig.auto(t);
    const a2 = rig.auto(t + 0.05);
    add(a[0], a[1], (a2[0] - a[0]) / 0.05, (a2[1] - a[1]) / 0.05, 0.5, [0.88, 0.48, 0.37]);
    const b = rig.auto2(t);
    const b2 = rig.auto2(t + 0.05);
    add(b[0], b[1], (b2[0] - b[0]) / 0.05, (b2[1] - b[1]) / 0.05, 0.4, [0.494, 0.651, 1.0]);
    return n;
  }

  private simStep(rig: FlowRig, dt: number, t: number, level: number): void {
    const gl = this.gl;
    const P = this.progs;
    const q = QUALITY[this.level];
    const asp = this.aspect;
    gl.disable(gl.BLEND);
    const n = this.buildSplats(rig, t, level);
    const texel: [number, number] = [1 / this.simW, 1 / this.simH];

    // 1. advect velocity
    {
      const r = FlowGL.rd(this.vel);
      this.draw(P.advect, FlowGL.wr(this.vel), this.simW, this.simH, [r.tex, r.tex], () => {
        gl.uniform1i(P.advect.loc('uVel'), 0);
        gl.uniform1i(P.advect.loc('uSrc'), 1);
        gl.uniform1f(P.advect.loc('uDt'), dt);
        gl.uniform1f(P.advect.loc('uDecay'), Math.exp(-dt * 0.4));
        gl.uniform2f(P.advect.loc('uAsp'), asp, 1);
      });
      FlowGL.sw(this.vel);
    }
    // 2. splat velocity from ribbons and stirrers
    {
      const r = FlowGL.rd(this.vel);
      this.draw(P.splatVel, FlowGL.wr(this.vel), this.simW, this.simH, [r.tex], () => {
        gl.uniform1i(P.splatVel.loc('uSrc'), 0);
        gl.uniform1i(P.splatVel.loc('uCount'), n);
        gl.uniform4fv(P.splatVel.loc('uPos'), this.sPos);
        gl.uniform4fv(P.splatVel.loc('uVec'), this.sVec);
        gl.uniform1f(P.splatVel.loc('uRad'), 0.09);
        gl.uniform2f(P.splatVel.loc('uAsp'), asp, 1);
        gl.uniform1f(P.splatVel.loc('uDt'), dt);
      });
      FlowGL.sw(this.vel);
    }
    // 3. curl
    {
      const r = FlowGL.rd(this.vel);
      this.draw(P.curl, this.curlT, this.simW, this.simH, [r.tex], () => {
        gl.uniform1i(P.curl.loc('uVel'), 0);
        gl.uniform2f(P.curl.loc('uTexel'), texel[0], texel[1]);
      });
    }
    // 4. vorticity confinement
    {
      const r = FlowGL.rd(this.vel);
      this.draw(P.vort, FlowGL.wr(this.vel), this.simW, this.simH, [r.tex, this.curlT.tex], () => {
        gl.uniform1i(P.vort.loc('uVel'), 0);
        gl.uniform1i(P.vort.loc('uCurl'), 1);
        gl.uniform2f(P.vort.loc('uTexel'), texel[0], texel[1]);
        gl.uniform1f(P.vort.loc('uEps'), VORTICITY);
        gl.uniform1f(P.vort.loc('uDt'), dt);
      });
      FlowGL.sw(this.vel);
    }
    // 5. divergence
    {
      const r = FlowGL.rd(this.vel);
      this.draw(P.div, this.divT, this.simW, this.simH, [r.tex], () => {
        gl.uniform1i(P.div.loc('uVel'), 0);
        gl.uniform2f(P.div.loc('uTexel'), texel[0], texel[1]);
      });
    }
    // 6. pressure (Jacobi, warm-started from the previous frame)
    for (let k = 0; k < q.jacobi; k++) {
      const r = FlowGL.rd(this.press);
      this.draw(P.jacobi, FlowGL.wr(this.press), this.simW, this.simH, [r.tex, this.divT.tex], () => {
        gl.uniform1i(P.jacobi.loc('uPress'), 0);
        gl.uniform1i(P.jacobi.loc('uDiv'), 1);
        gl.uniform2f(P.jacobi.loc('uTexel'), texel[0], texel[1]);
      });
      FlowGL.sw(this.press);
    }
    // 7. projection: subtract the pressure gradient
    {
      const p = FlowGL.rd(this.press);
      const v = FlowGL.rd(this.vel);
      this.draw(P.grad, FlowGL.wr(this.vel), this.simW, this.simH, [p.tex, v.tex], () => {
        gl.uniform1i(P.grad.loc('uPress'), 0);
        gl.uniform1i(P.grad.loc('uVel'), 1);
        gl.uniform2f(P.grad.loc('uTexel'), texel[0], texel[1]);
      });
      FlowGL.sw(this.vel);
    }
    // 8. advect dye with the velocity field, then splat ribbon and stirrer colour
    {
      const v = FlowGL.rd(this.vel);
      const d = FlowGL.rd(this.dye);
      this.draw(P.advect, FlowGL.wr(this.dye), this.dyeW, this.dyeH, [v.tex, d.tex], () => {
        gl.uniform1i(P.advect.loc('uVel'), 0);
        gl.uniform1i(P.advect.loc('uSrc'), 1);
        gl.uniform1f(P.advect.loc('uDt'), dt);
        gl.uniform1f(P.advect.loc('uDecay'), Math.exp(-dt * 0.2));
        gl.uniform2f(P.advect.loc('uAsp'), asp, 1);
      });
      FlowGL.sw(this.dye);
    }
    {
      const d = FlowGL.rd(this.dye);
      this.draw(P.splatDye, FlowGL.wr(this.dye), this.dyeW, this.dyeH, [d.tex], () => {
        gl.uniform1i(P.splatDye.loc('uSrc'), 0);
        gl.uniform1i(P.splatDye.loc('uCount'), n);
        gl.uniform4fv(P.splatDye.loc('uPos'), this.sPos);
        gl.uniform4fv(P.splatDye.loc('uCol'), this.sCol);
        gl.uniform1f(P.splatDye.loc('uRad'), 0.06);
        gl.uniform2f(P.splatDye.loc('uAsp'), asp, 1);
        gl.uniform1f(P.splatDye.loc('uDt'), dt);
      });
      FlowGL.sw(this.dye);
    }
  }

  private render(rig: FlowRig, t: number, level: number): void {
    const gl = this.gl;
    const P = this.progs;
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.wPx, this.hPx);
    gl.useProgram(P.display.p);
    gl.bindVertexArray(this.vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, FlowGL.rd(this.dye).tex);
    gl.uniform1i(P.display.loc('uDye'), 0);
    gl.uniform2f(P.display.loc('uTexel'), 1 / this.dyeW, 1 / this.dyeH);
    gl.uniform1f(P.display.loc('uIntensity'), level);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (level > 0.001) this.drawRibbons(rig, t, level);
  }

  private readonly curveX = new Float32Array(POINTS + 1);
  private readonly curveY = new Float32Array(POINTS + 1);
  private readonly softX = new Float32Array(NODES);
  private readonly softY = new Float32Array(NODES);

  /** Fills the curve of a ribbon: the nodes, evened out, joined by a Catmull-Rom spline. Point 0 is the tip of the cap. */
  private curve(rig: FlowRig, ribbon: number): void {
    const { softX: sx, softY: sy, curveX: cx, curveY: cy } = this;
    const base = ribbon * NODES;
    for (let i = 0; i < NODES; i++) {
      const a = base + Math.max(0, i - 1);
      const b = base + Math.min(NODES - 1, i + 1);
      const j = base + i;
      const keep = i === 0 ? 1 : 0.4;
      sx[i] = rig.px[j] * keep + (rig.px[a] + rig.px[b]) * 0.5 * (1 - keep);
      sy[i] = rig.py[j] * keep + (rig.py[a] + rig.py[b]) * 0.5 * (1 - keep);
    }
    for (let p = 0; p < POINTS; p++) {
      const i = Math.min(NODES - 2, Math.floor(p / SUB));
      const f = p / SUB - i;
      const i0 = Math.max(0, i - 1);
      const i3 = Math.min(NODES - 1, i + 2);
      const f2 = f * f;
      const f3 = f2 * f;
      const w0 = -0.5 * f3 + f2 - 0.5 * f;
      const w1 = 1.5 * f3 - 2.5 * f2 + 1;
      const w2 = -1.5 * f3 + 2 * f2 + 0.5 * f;
      const w3 = 0.5 * f3 - 0.5 * f2;
      cx[p + 1] = sx[i0] * w0 + sx[i] * w1 + sx[i + 1] * w2 + sx[i3] * w3;
      cy[p + 1] = sy[i0] * w0 + sy[i] * w1 + sy[i + 1] * w2 + sy[i3] * w3;
    }
    const dx = cx[1] - cx[3];
    const dy = cy[1] - cy[3];
    const len = Math.hypot(dx, dy) || 1;
    cx[0] = cx[1] + (dx / len) * CAP;
    cy[0] = cy[1] + (dy / len) * CAP;
  }

  private drawRibbons(rig: FlowRig, t: number, level: number): void {
    const gl = this.gl;
    const P = this.progs;
    const D = this.ribbonData;
    const cx = this.curveX;
    const cy = this.curveY;
    let k = 0;
    const put = (x: number, y: number, c: [number, number, number], a: number, d: number, cap: number): void => {
      D[k++] = x;
      D[k++] = y;
      D[k++] = c[0];
      D[k++] = c[1];
      D[k++] = c[2];
      D[k++] = a;
      D[k++] = d;
      D[k++] = cap;
    };
    for (let r = 0; r < RIBBONS; r++) {
      this.curve(rig, r);
      let px = 0;
      let py = 0;
      let nx = 0;
      let ny = 1;
      let h = 0;
      let a = 0;
      let cap = 0;
      let c: [number, number, number] = [0, 0, 0];
      for (let p = 0; p <= POINTS; p++) {
        const u = Math.max(0, p - 1) / (POINTS - 1);
        const b = Math.min(POINTS, p + 1);
        const q = Math.max(0, p - 1);
        const dx = cx[b] - cx[q];
        const dy = cy[b] - cy[q];
        const len = Math.hypot(dx, dy);
        const mx = len > 1e-3 ? -dy / len : nx;
        const my = len > 1e-3 ? dx / len : ny;
        const h1 = 40 * (0.35 + 0.65 * Math.pow(1 - u, 0.8));
        const c1 = paletteAt(u * 0.8 + r * 0.17 + t * 0.035 + 0.04 * Math.sin(t * 1.7 + u * 9));
        const a1 =
          Math.pow(1 - u, 0.7) *
          (0.78 + 0.22 * Math.sin(u * 22 - t * 4.5 + r * 2.1)) *
          (0.9 + 0.1 * Math.sin(t * 2.3 + r));
        const cap1 = p === 0 ? CAP : 0;
        if (p > 0) {
          put(px + nx * h, py + ny * h, c, a, h, cap);
          put(px - nx * h, py - ny * h, c, a, -h, cap);
          put(cx[p] + mx * h1, cy[p] + my * h1, c1, a1, h1, cap1);
          put(px - nx * h, py - ny * h, c, a, -h, cap);
          put(cx[p] - mx * h1, cy[p] - my * h1, c1, a1, -h1, cap1);
          put(cx[p] + mx * h1, cy[p] + my * h1, c1, a1, h1, cap1);
        }
        px = cx[p];
        py = cy[p];
        nx = mx;
        ny = my;
        h = h1;
        a = a1;
        cap = cap1;
        c = c1;
      }
    }
    const verts = k / STRIDE;
    // The brightest wins: where a ribbon turns sharply its triangles lie over each other, and a sum would burn there.
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.useProgram(P.ribbon.p);
    gl.bindVertexArray(this.ribbonVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbonBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, D, 0, k);
    gl.uniform2f(P.ribbon.loc('uCss'), this.wCss, this.hCss);
    gl.uniform1f(P.ribbon.loc('uIntensity'), level);
    gl.drawArrays(gl.TRIANGLES, 0, verts);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  dispose(): void {
    this.lost = true;
    const gl = this.gl;
    if (gl.isContextLost()) return;
    for (const t of this.targets) {
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    this.targets = [];
    for (const p of Object.values(this.progs)) gl.deleteProgram(p.p);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.ribbonVao);
    gl.deleteBuffer(this.ribbonBuf);
  }
}
