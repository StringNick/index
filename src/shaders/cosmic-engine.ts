import { COSMIC_WGSL } from './cosmic-wgsl';
import { COSMIC_VERT_GLSL, COSMIC_FRAG_GLSL } from './cosmic-glsl';
import { FlowGL } from './flow-webgl';
import { FlowRig } from './flow-ribbons';
import { createFlowStill, type FlowStill } from './flow-still';

export type CosmicVariant = 'flow' | 'orbital' | 'nebula' | 'telemetry';
export type CosmicBackend = 'WebGPU' | 'WebGL2' | 'Canvas2D' | 'Static';

const VARIANT_INDEX: Record<CosmicVariant, number> = {
  flow: 0,
  orbital: 0,
  nebula: 1,
  telemetry: 2,
};

const VARIANTS: readonly CosmicVariant[] = ['flow', 'orbital', 'nebula', 'telemetry'];


interface Renderer {
  backend: CosmicBackend;
  resize: (wCss: number, hCss: number, dpr: number) => void;
  draw: (uniforms: Float32Array) => void;
  dispose: () => void;
}

// Minimal WebGPU structural types so tsc builds cleanly without @webgpu/types.
interface GpuDeviceLike {
  createShaderModule(desc: { code: string }): unknown;
  createBuffer(desc: { size: number; usage: number }): GpuBufferLike;
  createBindGroupLayout(desc: unknown): unknown;
  createPipelineLayout(desc: unknown): unknown;
  createRenderPipeline(desc: unknown): unknown;
  createBindGroup(desc: unknown): unknown;
  createCommandEncoder(): {
    beginRenderPass(desc: unknown): {
      setPipeline(p: unknown): void;
      setBindGroup(i: number, bg: unknown): void;
      draw(vertexCount: number): void;
      end(): void;
    };
    finish(): unknown;
  };
  queue: {
    writeBuffer(buf: GpuBufferLike, offset: number, data: Float32Array): void;
    submit(cmds: unknown[]): void;
  };
  destroy(): void;
}

interface GpuBufferLike {
  destroy(): void;
}

interface GpuContextLike {
  configure(desc: { device: GpuDeviceLike; format: string; alphaMode: string }): void;
  getCurrentTexture(): { createView(): unknown };
}

interface GpuNavigator {
  gpu?: {
    requestAdapter(): Promise<{ requestDevice(): Promise<GpuDeviceLike> } | null>;
    getPreferredCanvasFormat(): string;
  };
}

async function initWebGPU(canvas: HTMLCanvasElement): Promise<Renderer | null> {
  const nav = navigator as unknown as GpuNavigator;
  if (!nav.gpu) return null;
  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) return null;
    const device = await adapter.requestDevice();
    const ctx = canvas.getContext('webgpu') as unknown as GpuContextLike | null;
    if (!ctx) {
      device.destroy();
      return null;
    }
    const format = nav.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format, alphaMode: 'opaque' });

    const shader = device.createShaderModule({ code: COSMIC_WGSL });
    // GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST = 0x40 | 0x08
    const uniformBuf = device.createBuffer({ size: 64, usage: 0x48 });
    const bgl = device.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: 0x2, // FRAGMENT
          buffer: { type: 'uniform' },
        },
      ],
    });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [bgl] });
    const pipeline = device.createRenderPipeline({
      layout,
      vertex: { module: shader, entryPoint: 'vs_main' },
      fragment: { module: shader, entryPoint: 'fs_main', targets: [{ format }] },
      primitive: { topology: 'triangle-list' },
    });
    const bindGroup = device.createBindGroup({
      layout: bgl,
      entries: [{ binding: 0, resource: { buffer: uniformBuf } }],
    });

    return {
      backend: 'WebGPU',
      resize(wCss, hCss, dpr) {
        canvas.width = Math.max(1, Math.round(wCss * dpr));
        canvas.height = Math.max(1, Math.round(hCss * dpr));
      },
      draw(uniforms) {
        device.queue.writeBuffer(uniformBuf, 0, uniforms);
        const enc = device.createCommandEncoder();
        const pass = enc.beginRenderPass({
          colorAttachments: [
            {
              view: ctx.getCurrentTexture().createView(),
              loadOp: 'clear',
              storeOp: 'store',
              clearValue: { r: 0.027, g: 0.035, b: 0.071, a: 1 },
            },
          ],
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);
        pass.draw(3);
        pass.end();
        device.queue.submit([enc.finish()]);
      },
      dispose() {
        uniformBuf.destroy();
        device.destroy();
      },
    };
  } catch {
    return null;
  }
}

function compileGl(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('cosmic shader compile error:', gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function initWebGL2(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'default',
  });
  if (!gl) return null;
  const vs = compileGl(gl, gl.VERTEX_SHADER, COSMIC_VERT_GLSL);
  const fs = compileGl(gl, gl.FRAGMENT_SHADER, COSMIC_FRAG_GLSL);
  if (!vs || !fs) return null;

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('cosmic program link error:', gl.getProgramInfoLog(prog));
    return null;
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const vao = gl.createVertexArray();
  const u0Loc = gl.getUniformLocation(prog, 'u0');
  const u1Loc = gl.getUniformLocation(prog, 'u1');
  const u2Loc = gl.getUniformLocation(prog, 'u2');
  const u3Loc = gl.getUniformLocation(prog, 'u3');

  return {
    backend: 'WebGL2',
    resize(wCss, hCss, dpr) {
      const pw = Math.max(1, Math.round(wCss * dpr));
      const ph = Math.max(1, Math.round(hCss * dpr));
      canvas.width = pw;
      canvas.height = ph;
      gl.viewport(0, 0, pw, ph);
    },
    draw(u) {
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform4f(u0Loc, u[0], u[1], u[2], u[3]);
      gl.uniform4f(u1Loc, u[4], u[5], u[6], u[7]);
      gl.uniform4f(u2Loc, u[8], u[9], u[10], u[11]);
      gl.uniform4f(u3Loc, u[12], u[13], u[14], u[15]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    },
  };
}

function isVariant(v: string | null): v is CosmicVariant {
  return v !== null && (VARIANTS as readonly string[]).includes(v);
}

function readInitialVariant(): CosmicVariant {
  try {
    const q = new URLSearchParams(window.location.search).get('shader');
    if (isVariant(q)) return q;
  } catch {
    // ignore URL parse errors
  }
  return 'flow';
}

// --- Canvas2D pixel-tile fallback (matches WGSL/GLSL scenes on the 9px tile grid) ---

function clamp01(x: number): number {
  return x <= 0 ? 0 : x >= 1 ? 1 : x;
}

function fract(x: number): number {
  return x - Math.floor(x);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function h21(px: number, py: number): number {
  let qx = fract(px * 0.1031);
  let qy = fract(py * 0.1031);
  let qz = fract(px * 0.1031);
  const d = qx * (qy + 33.33) + qy * (qz + 33.33) + qz * (qx + 33.33);
  qx += d;
  qy += d;
  qz += d;
  return fract((qx + qy) * qz);
}

function vnoise(px: number, py: number): number {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  let fx = px - ix;
  let fy = py - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = h21(ix, iy);
  const b = h21(ix + 1, iy);
  const c = h21(ix, iy + 1);
  const d = h21(ix + 1, iy + 1);
  return mix(mix(a, b, fx), mix(c, d, fx), fy);
}

function fbm(px: number, py: number): number {
  return (
    0.5 * vnoise(px, py) +
    0.3 * vnoise(px * 2.03 + 7.1, py * 2.03 + 7.1) +
    0.2 * vnoise(px * 4.1 + 3.7, py * 4.1 + 3.7)
  );
}

const PROBE_0 = [0x010, 0x038, 0x07c, 0x1fe, 0x1d6, 0x0fe, 0x07c, 0x028, 0x044];
const PROBE_1 = [0x044, 0x028, 0x07c, 0x1fe, 0x1ba, 0x0fe, 0x054, 0x028, 0x000];

function initCanvas2D(canvas: HTMLCanvasElement): Renderer | null {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;

  let wCss = 1280;
  let hCss = 800;
  let dpr = 1;
  const out = [0, 0, 0];

  const evalOrbital = (
    idx: number,
    idy: number,
    szX: number,
    szY: number,
    t: number,
    rv: number,
    handAtX: number,
    handLeanX: number,
    handLeanY: number,
    handOn: number,
    handStir: number,
    ar: number,
    ag: number,
    ab: number,
  ) => {
    const cell = 9;
    const gx = szX / cell;
    const qx = ((idx + 0.5) * cell) / szY;
    const qy = ((idy + 0.5) * cell) / szY;
    const asp = szX / szY;
    const hBase = h21(idx, idy);
    const dith = (hBase - 0.5) * 0.1;

    const yy = clamp01(qy / 0.92 + dith * 0.8);
    const sMid = smoothstep(0.0, 0.65, yy);
    const sHor = Math.pow(yy, 2.2) * 0.72;
    let r = mix(mix(0.016, 0.044, sMid), 0.115, sHor);
    let g = mix(mix(0.02, 0.056, sMid), 0.125, sHor);
    let b = mix(mix(0.052, 0.135, sMid), 0.255, sHor);

    const nb = fbm(qx * 1.1 + t * 0.008, qy * 2.4 - qx * 0.35 + 1.2);
    const nbMask = smoothstep(0.46, 0.78, nb + dith * 0.5) * (1 - smoothstep(0.15, 0.88, qy));
    r = mix(r, 0.22, nbMask * 0.38);
    g = mix(g, 0.18, nbMask * 0.38);
    b = mix(b, 0.42, nbMask * 0.38);

    const stHi = h21(idx + 17, idy + 3) >= 0.9918 ? 1 : 0;
    const stLo = h21(idx + 43, idy + 11) >= 0.985 ? 0.45 : 0;
    if (stHi > 0 || stLo > 0) {
      const tw = 0.58 + 0.42 * Math.sin(t * (1.1 + h21(idx + 5, idy + 5) * 1.8) + hBase * 42);
      const warm = h21(idx + 7, idy + 29) >= 0.76;
      const star = (stHi + stLo) * tw * 0.88;
      r += (warm ? 1.0 : 0.78) * star;
      g += (warm ? 0.84 : 0.86) * star;
      b += (warm ? 0.68 : 1.0) * star;
    }

    const pcx = asp * 0.94 - handLeanX * 0.012;
    const pcy = 1.78 + (1 - rv) * 0.42 - handLeanY * 0.012;
    const pr = 1.22;
    const dp = Math.hypot(qx - pcx, qy - pcy);
    const rimD = dp - pr + dith * 0.032;

    const sunX = asp * 0.66 - handLeanX * 0.016;
    const sunY = 0.64 - handLeanY * 0.016;
    const sd = Math.hypot(qx - sunX, qy - sunY);
    const halo = Math.exp(-Math.max(sd - 0.04, 0) * 3.1) * 0.38 * smoothstep(-0.04, 0.14, rimD);
    r += mix(0.96, ar, 0.5) * halo;
    g += mix(0.54, ag, 0.5) * halo;
    b += mix(0.36, ab, 0.5) * halo;

    const atmo = Math.exp(-Math.abs(rimD) * 14) * 0.82 * smoothstep(-0.08, 0.02, rimD);
    const rimLit = Math.exp(-Math.abs(qx - asp * 0.68) * 1.85);
    r += mix(0.36, 0.98, rimLit) * atmo;
    g += mix(0.52, 0.62, rimLit) * atmo;
    b += mix(0.92, 0.42, rimLit) * atmo;

    if (rimD < 0) {
      const surfN = fbm(qx * 4.5 + t * 0.01, qy * 5.2 + 2.3) * 0.85;
      const rimBand = Math.exp(rimD * 24) * (0.35 + 0.55 * rimLit);
      r = mix(mix(0.014, 0.048, surfN), mix(0.42, ar, rimLit * 0.8), rimBand);
      g = mix(mix(0.018, 0.056, surfN), mix(0.58, ag, rimLit * 0.8), rimBand);
      b = mix(mix(0.036, 0.105, surfN), mix(0.96, ab, rimLit * 0.8), rimBand);
      if (h21(idx * 1.3 + 19, idy * 1.3 + 19) >= 0.992) {
        const beacon = smoothstep(-0.04, -0.22, rimD) * (0.55 + 0.45 * Math.sin(t * 1.2 + hBase * 20));
        r = mix(r, 1.0, beacon);
        g = mix(g, 0.78, beacon);
        b = mix(b, 0.46, beacon);
      }
    }

    for (let k = 0; k < 2; k++) {
      const path = fract(0.58 + k * 0.24 + t * (0.0085 + k * 0.0028));
      const cx = Math.floor(path * (gx + 24)) - 12;
      if (idx < cx || idx >= cx + 9) continue;
      const arcY = 0.20 + k * 0.22 + Math.sin(path * 6.283185 + k * 1.7) * 0.05 + (1 - rv) * 0.35;
      const cy = Math.floor((arcY * szY) / cell);
      const dxp = (handAtX / cell - cx - 4.5) / 28;
      const seen = handOn * Math.exp(-(dxp * dxp));
      const bob = Math.floor(Math.sin(t * 2.2 + k * 2.1) * 0.8 + seen * handStir * Math.abs(Math.sin(t * 6 + k)) * 2.2);
      const ilx = Math.floor(idx - cx);
      const ily = Math.floor(idy - (cy - bob));
      if (ilx >= 0 && ilx < 9 && ily >= 0 && ily < 9) {
        let ex = ilx;
        if (ily === 4 && ilx > 1 && ilx < 7 && seen > 0.05) {
          const dir = handAtX / cell - cx - 4.5 > 0 ? 1 : -1;
          ex = Math.max(0, Math.min(8, ilx - dir));
        }
        if (ily === 4 && (ex === 3 || ex === 5)) {
          const blink = fract(t * 0.24 + k * 0.41) >= 0.06 ? 1 : 0;
          r = mix(0.08, 1.0, blink);
          g = mix(0.09, 0.9, blink);
          b = mix(0.14, 0.62, blink);
          continue;
        }
        const bits = k === 0 ? PROBE_0[ily] : PROBE_1[ily];
        if (((bits >>> (8 - ilx)) & 1) !== 0) {
          const lit = ily < 3 ? 1.06 : 0.84;
          r = (k === 0 ? 0.9 : 0.49) * lit;
          g = (k === 0 ? 0.5 : 0.65) * lit;
          b = (k === 0 ? 0.38 : 1.0) * lit;
        }
      }
    }

    out[0] = r;
    out[1] = g;
    out[2] = b;
  };

  const evalNebula = (
    idx: number,
    idy: number,
    szY: number,
    t: number,
    handLeanX: number,
    handLeanY: number,
    ar: number,
    ag: number,
    ab: number,
  ) => {
    const cell = 9;
    const qx = ((idx + 0.5) * cell) / szY;
    const qy = ((idy + 0.5) * cell) / szY;
    const dith = (h21(idx, idy) - 0.5) * 0.09;
    const p1x = qx * 1.45 + t * 0.015 - handLeanX * 0.035;
    const p1y = qy * 1.45 - t * 0.008 - handLeanY * 0.035;
    const n1 = fbm(p1x, p1y);
    const n2 = fbm(p1x * 1.9 + n1 * 1.6 + t * 0.012, p1y * 1.9 - n1 * 1.1);
    const dust = clamp01(n2 + dith);

    const s1 = smoothstep(0.18, 0.48, dust);
    const s2 = smoothstep(0.46, 0.72, dust);
    const s3 = smoothstep(0.7, 0.94, dust) * 0.85;
    let r = mix(mix(mix(0.02, 0.094, s1), 0.294, s2), mix(0.878, ar, 0.35), s3);
    let g = mix(mix(mix(0.024, 0.082, s1), 0.239, s2), mix(0.553, ag, 0.35), s3);
    let b = mix(mix(mix(0.055, 0.239, s1), 0.478, s2), mix(0.388, ab, 0.35), s3);

    const cluster = smoothstep(0.45, 0.82, n1);
    if (h21(idx + 13, idy + 29) >= 0.986 - cluster * 0.008) {
      const tw = 0.55 + 0.45 * Math.sin(t * (1.4 + h21(idx, idy) * 2.2) + h21(idx + 3, idy + 3) * 50);
      const warm = h21(idx + 9, idy + 9) >= 0.65;
      r += (warm ? 1.0 : 0.82) * tw;
      g += (warm ? 0.76 : 0.88) * tw;
      b += (warm ? 0.58 : 1.0) * tw;
    }

    if (h21(idx + 71, idy + 5) >= 0.9965) {
      const pulse = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + h21(idx, idy) * 31), 3);
      r += 1.0 * pulse * 1.15;
      g += 0.66 * pulse * 1.15;
      b += 0.48 * pulse * 1.15;
    }

    out[0] = r;
    out[1] = g;
    out[2] = b;
  };

  const evalTelemetry = (
    idx: number,
    idy: number,
    szX: number,
    szY: number,
    t: number,
    handLeanX: number,
    handLeanY: number,
    ar: number,
    ag: number,
    ab: number,
  ) => {
    const cell = 9;
    const qx = ((idx + 0.5) * cell) / szY;
    const qy = ((idy + 0.5) * cell) / szY;
    const asp = szX / szY;
    const dith = (h21(idx, idy) - 0.5) * 0.04;

    let r = 0.024;
    let g = 0.028;
    let b = 0.048;

    const cx = asp * 0.72 - handLeanX * 0.015;
    const cy = 0.52 - handLeanY * 0.015;
    const dist = Math.hypot(qx - cx, qy - cy);
    const ang = Math.atan2(qy - cy, qx - cx);
    const px = cell / szY;

    for (let i = 1; i <= 5; i++) {
      const rad = i * 0.165;
      const ring = 1 - smoothstep(0, px * 0.95, Math.abs(dist - rad));
      if (ring > 0.001) {
        r = mix(r, 0.16, ring * 0.72);
        g = mix(g, 0.21, ring * 0.72);
        b = mix(b, 0.36, ring * 0.72);
      }
      const sgn = i % 2 === 0 ? -1 : 1;
      const nodeAng = t * (0.28 / i + 0.05) * sgn + i * 1.3;
      const nd = Math.hypot(qx - (cx + Math.cos(nodeAng) * rad), qy - (cy + Math.sin(nodeAng) * rad));
      if (nd < 0.2) {
        const glow = Math.exp(-nd * 34) * 0.95;
        if (i % 2 === 1) {
          r += ar * glow;
          g += ag * glow;
          b += ab * glow;
        } else {
          r += 0.49 * glow;
          g += 0.65 * glow;
          b += 1.0 * glow;
        }
      }
    }

    if (dist <= 0.92) {
      const crossX = 1 - smoothstep(0, px * 0.7, Math.abs(qx - cx));
      const crossY = 1 - smoothstep(0, px * 0.7, Math.abs(qy - cy));
      const tickDash = fract(dist * 22) >= 0.5 ? 1 : 0;
      const cAmt = Math.max(crossX, crossY) * tickDash * 0.45;
      r += 0.1 * cAmt;
      g += 0.13 * cAmt;
      b += 0.22 * cAmt;
    }

    if (dist <= 0.85) {
      const sweep = fract((ang - t * 0.12) / 6.283185 + 1);
      const sw = smoothstep(0.94, 1.0, sweep) * 0.22;
      r += 0.08 * sw;
      g += 0.13 * sw;
      b += 0.25 * sw;
    }

    if (h21(idx + 23, idy + 17) >= 0.9945) {
      const tw = 0.65 + 0.35 * Math.sin(t * 1.1 + h21(idx, idy) * 37);
      r += 0.68 * tw * 0.65;
      g += 0.78 * tw * 0.65;
      b += 0.98 * tw * 0.65;
    }
    const dg = dith * 0.08;
    out[0] = r + dg;
    out[1] = g + dg;
    out[2] = b + dg;
  };

  return {
    backend: 'Canvas2D',
    resize(nextW, nextH, nextDpr) {
      wCss = Math.max(1, nextW);
      hCss = Math.max(1, nextH);
      dpr = Math.max(1, nextDpr);
      canvas.width = Math.max(1, Math.round(wCss * dpr));
      canvas.height = Math.max(1, Math.round(hCss * dpr));
    },
    draw(u) {
      const szX = Math.max(1, u[0]);
      const szY = Math.max(1, u[1]);
      const t = u[3];
      const variant = Math.round(u[4]);
      const rvLin = clamp01(u[5]);
      const rv = 1 - Math.pow(1 - rvLin, 3);
      const rec = clamp01(u[6]);
      const handAtX = u[8];
      const handAtY = u[9];
      const handOn = u[10] * mix(1, 0.22, rec);
      const handStir = u[11] * (variant === 1 ? 1.45 : 1);
      const handLeanX = ((handAtX / szX) * 2 - 1) * handOn;
      const handLeanY = ((handAtY / szY) * 2 - 1) * handOn;
      const ar = u[12];
      const ag = u[13];
      const ab = u[14];
      const accentMix = u[15];

      const calmR = variant === 1 ? 0.045 : variant === 2 ? 0.025 : 0.036;
      const calmG = variant === 1 ? 0.038 : variant === 2 ? 0.03 : 0.044;
      const calmB = variant === 1 ? 0.088 : variant === 2 ? 0.052 : 0.095;
      const fade = smoothstep(0.0, 0.35, rvLin);
      const beadR = mix(0.9, ar, accentMix);
      const beadG = mix(0.93, ag, accentMix);
      const beadB = mix(1.0, ab, accentMix);

      const cell = 9;
      const cols = Math.ceil(szX / cell);
      const rows = Math.ceil(szY / cell);
      const hasRoundRect = typeof ctx.roundRect === 'function';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#060812';
      ctx.fillRect(0, 0, szX, szY);

      for (let ty = 0; ty < rows; ty++) {
        const py = (ty + 0.5) * cell;
        const uvY = py / szY;
        const vy = (uvY - 0.5) * 0.9;
        for (let tx = 0; tx < cols; tx++) {
          const px = (tx + 0.5) * cell;
          const uvX = px / szX;

          let idx = tx;
          let idy = ty;
          let lift = 0;
          let spark = 0;
          if (handOn > 0.01) {
            const hvx = px - handAtX;
            const hvy = py - handAtY;
            const hd = Math.hypot(hvx, hvy);
            if (hd < 320) {
              const near = handOn * Math.exp(-(hd * hd) / (120 * 120));
              const wave = handOn * handStir * Math.exp(-hd / 210) * Math.sin(hd * 0.055 - t * 9);
              const invD = 1 / Math.max(hd, 1);
              idx = Math.floor(tx - hvx * invD * (near * 2.4 + wave * 1.6) + 0.5);
              idy = Math.floor(ty - hvy * invD * (near * 2.4 + wave * 1.6) + 0.5);
              lift = clamp01(near + 0.7 * wave);
              spark = h21(tx + 3, ty + 3) >= 0.9 ? near : 0;
            }
          }

          if (variant === 1) {
            evalNebula(idx, idy, szY, t, handLeanX, handLeanY, ar, ag, ab);
          } else if (variant === 2) {
            evalTelemetry(idx, idy, szX, szY, t, handLeanX, handLeanY, ar, ag, ab);
          } else {
            evalOrbital(idx, idy, szX, szY, t, rv, handAtX, handLeanX, handLeanY, handOn, handStir, ar, ag, ab);
          }

          let r = out[0];
          let g = out[1];
          let b = out[2];

          if (lift > 0 || spark > 0) {
            const mAmt = clamp01(0.42 * lift + 0.45 * spark);
            r = mix(r, mix(r, beadR, 0.48), mAmt);
            g = mix(g, mix(g, beadG, 0.48), mAmt);
            b = mix(b, mix(b, beadB, 0.48), mAmt);
            const boost = 1 + 0.1 * lift;
            r *= boost;
            g *= boost;
            b *= boost;
          }

          // Top-lip bevel lift across each rounded tile
          const lip = (0.03 + 0.09 * lift) * 0.55;
          r += lip * (0.3 + r);
          g += lip * (0.3 + g);
          b += lip * (0.3 + b);

          if (rec > 0.001) {
            const rm = 0.42 * rec;
            r = mix(r, calmR, rm);
            g = mix(g, calmG, rm);
            b = mix(b, calmB, rm);
          }

          const vigDist = Math.hypot(uvX - 0.5, vy) * 1.25;
          const vig = (1 - 0.22 * smoothstep(0.45, 1.05, vigDist)) * fade;
          r = clamp01(r * vig);
          g = clamp01(g * vig);
          b = clamp01(b * vig);

          const ri = Math.round(r * 255);
          const gi = Math.round(g * 255);
          const bi = Math.round(b * 255);
          const gap = lift > 0.05 ? 0.48 : 0.36;
          const x = tx * cell + gap;
          const y = ty * cell + gap;
          const s = cell - gap * 2;
          const cr = mix(1.6, 3.4, lift);

          ctx.fillStyle = `rgb(${ri},${gi},${bi})`;
          if (hasRoundRect) {
            ctx.beginPath();
            ctx.roundRect(x, y, s, s, cr);
            ctx.fill();
          } else {
            ctx.fillRect(x, y, s, s);
          }
        }
      }
    },
    dispose() {
      // no GPU resources to free
    },
  };
}

function isFlow(v: CosmicVariant): boolean {
  return v === 'flow';
}

export class CosmicEngine {
  private canvas: HTMLCanvasElement;
  private renderer: Renderer | null = null;
  private flowGl: FlowGL | null = null;
  private flowStill: FlowStill | null = null;
  private readonly rig = new FlowRig();
  private backend: CosmicBackend = 'Static';
  private variant: CosmicVariant = readInitialVariant();
  private uniforms = new Float32Array(16);
  private rafId = 0;
  private disposed = false;
  private generation = 0;
  private built = false;
  private lossTimer = 0;
  private startMs = performance.now();
  private lastMs = performance.now();
  private reducedMotion = false;
  private userPaused = false;
  private intensity = 1;

  private widthCss = 1280;
  private heightCss = 800;
  private dpr = 1;

  private ptrX = 640;
  private ptrY = 360;
  private lastPtrX = 640;
  private lastPtrY = 360;
  private presence = 0;
  private targetPresence = 0;
  private stir = 0;
  private targetRecede = 0;
  private recede = 0;

  private onBackend?: (backend: CosmicBackend) => void;
  private onVariant?: (variant: CosmicVariant) => void;

  constructor(
    canvas: HTMLCanvasElement,
    opts?: {
      onBackend?: (backend: CosmicBackend) => void;
      onVariant?: (variant: CosmicVariant) => void;
    },
  ) {
    this.canvas = canvas;
    this.onBackend = opts?.onBackend;
    this.onVariant = opts?.onVariant;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    this.bindEvents();
  }

  getVariant(): CosmicVariant {
    return this.variant;
  }

  getBackend(): CosmicBackend {
    return this.backend;
  }

  setVariant(v: CosmicVariant): void {
    const wasFlow = isFlow(this.variant);
    this.variant = v;
    this.stir = Math.max(this.stir, 0.72);
    this.onVariant?.(v);
    if (isFlow(v) !== wasFlow) {
      // flow runs on WebGL2 and the scene variants prefer WebGPU, so the canvas context changes.
      void this.build();
    } else if (this.reducedMotion) {
      this.renderOnce(performance.now());
    }
  }

  setRecede(v: number): void {
    this.targetRecede = Math.max(0, Math.min(1, v));
  }

  /** 0 stops drawing (the last frame stays). Flow also dims the smoke and ribbons in proportion. */
  setIntensity(v: number): void {
    this.intensity = Math.max(0, Math.min(1, v));
    this.ensureLoop();
    if (this.reducedMotion) this.renderOnce(performance.now());
  }

  pause(): void {
    this.userPaused = true;
    this.ensureLoop();
  }

  resume(): void {
    this.userPaused = false;
    this.ensureLoop();
  }

  async start(): Promise<CosmicBackend> {
    await this.build();
    return this.backend;
  }

  private async build(): Promise<void> {
    const gen = ++this.generation;
    this.stopLoop();
    this.releaseBackends();
    if (this.built) this.swapCanvas();
    this.built = true;

    let scene: Renderer | null = null;
    let flow: FlowGL | null = null;
    let still: FlowStill | null = null;
    if (isFlow(this.variant)) {
      flow = FlowGL.create(this.canvas, () => this.onContextLost());
      if (!flow) {
        // The canvas may already hold a WebGL2 context, so the still gets a fresh element.
        this.swapCanvas();
        still = createFlowStill(this.canvas);
      }
    } else {
      scene = await initWebGPU(this.canvas);
      if (!scene && !this.disposed) scene = initWebGL2(this.canvas);
      if (!scene && !this.disposed) scene = initCanvas2D(this.canvas);
    }
    if (gen !== this.generation || this.disposed) {
      scene?.dispose();
      flow?.dispose();
      return;
    }

    this.renderer = scene;
    this.flowGl = flow;
    this.flowStill = still;
    this.backend = scene?.backend ?? flow?.backend ?? still?.backend ?? 'Static';
    this.measure();
    if (flow) flow.warm(this.rig, 0);
    this.onBackend?.(this.backend);
    this.lastMs = performance.now();
    this.renderOnce(performance.now());
    this.ensureLoop();
  }

  private releaseBackends(): void {
    this.renderer?.dispose();
    this.renderer = null;
    this.flowGl?.dispose();
    this.flowGl = null;
    this.flowStill?.dispose();
    this.flowStill = null;
    this.backend = 'Static';
  }

  private swapCanvas(): void {
    const next = this.canvas.cloneNode(false) as HTMLCanvasElement;
    this.canvas.replaceWith(next);
    this.canvas = next;
  }

  private measure(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.widthCss = Math.max(1, rect.width || window.innerWidth);
    this.heightCss = Math.max(1, rect.height || window.innerHeight);
    const cap = this.flowGl ? this.flowGl.dprCap : this.flowStill ? 1.5 : 2;
    this.dpr = Math.min(cap, window.devicePixelRatio || 1);
    this.renderer?.resize(this.widthCss, this.heightCss, this.dpr);
    this.flowGl?.resize(this.widthCss, this.heightCss, this.dpr);
    this.flowStill?.resize(this.widthCss, this.heightCss, this.dpr);
    this.rig.resize(this.widthCss, this.heightCss);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    document.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('scroll', this.onScroll, { passive: true });
    this.onScroll();
  }

  private onResize = (): void => {
    this.measure();
    if (this.reducedMotion || this.flowStill) this.renderOnce(performance.now());
  };

  private onPointerMove = (e: PointerEvent): void => {
    const dx = e.clientX - this.lastPtrX;
    const dy = e.clientY - this.lastPtrY;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
    this.ptrX = e.clientX;
    this.ptrY = e.clientY;
    this.targetPresence = 1;
    const speed = Math.hypot(dx, dy);
    this.stir = Math.min(1, this.stir + speed * 0.0085);
    // Touch does not drive the ribbons: they keep to the autonomous path.
    if (e.pointerType !== 'touch') this.rig.pointer(e.clientX, e.clientY, this.nowS());
  };

  private onPointerLeave = (): void => {
    this.targetPresence = 0;
    this.rig.pointerLeave();
  };

  private onVisibility = (): void => {
    this.ensureLoop();
  };

  private onScroll = (): void => {
    const vh = Math.max(1, window.innerHeight);
    const y = window.scrollY;
    this.targetRecede = Math.max(0, Math.min(1, (y - vh * 0.16) / (vh * 0.6)));
    if (this.reducedMotion) {
      this.recede = this.targetRecede;
      this.renderOnce(performance.now());
    }
  };

  private nowS(): number {
    return (performance.now() - this.startMs) / 1000;
  }

  private onContextLost(): void {
    window.clearTimeout(this.lossTimer);
    // If the context does not come back, rebuild on a fresh canvas (falls back to the still).
    this.lossTimer = window.setTimeout(() => {
      if (!this.disposed && this.flowGl?.isLost()) void this.build();
    }, 1500);
  }

  private wantsLoop(): boolean {
    return (
      !this.disposed &&
      (this.renderer !== null || this.flowGl !== null) &&
      !this.userPaused &&
      !this.reducedMotion &&
      this.intensity > 0 &&
      document.visibilityState !== 'hidden'
    );
  }

  private ensureLoop(): void {
    if (this.wantsLoop()) {
      if (this.rafId === 0) {
        this.lastMs = performance.now();
        this.rafId = requestAnimationFrame(this.tick);
      }
    } else {
      this.stopLoop();
    }
  }

  private stopLoop(): void {
    if (this.rafId !== 0) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private renderOnce(now: number): void {
    if (this.flowGl || this.flowStill) {
      this.renderFlow(now, !this.reducedMotion);
      return;
    }
    this.renderScene(now);
  }

  private renderFlow(now: number, step: boolean): void {
    if (this.flowStill) return; // painted on resize
    const gl = this.flowGl;
    if (!gl) return;
    const wallMs = now - this.lastMs;
    this.lastMs = now;
    const dt = Math.min(1 / 30, Math.max(1 / 120, wallMs / 1000));
    const t = (now - this.startMs) / 1000;
    if (step) {
      this.recede += (this.targetRecede - this.recede) * (1 - Math.exp(-dt * 6.5));
      this.rig.step(dt, t);
    } else {
      this.recede = this.targetRecede;
    }
    gl.frame(this.rig, dt, t, this.intensity * (1 - 0.7 * this.recede), step);
    // Ignore long gaps (tab switch) so they do not count as slow frames.
    if (step && wallMs > 0 && wallMs < 250 && gl.reportFrame(wallMs)) this.measure();
  }

  private renderScene(now: number): void {
    if (!this.renderer) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastMs) / 1000));
    this.lastMs = now;

    if (!this.reducedMotion) {
      this.presence += (this.targetPresence - this.presence) * (1 - Math.exp(-dt * 8.0));
      this.stir *= Math.exp(-dt * 2.2);
      this.recede += (this.targetRecede - this.recede) * (1 - Math.exp(-dt * 6.5));
    } else {
      this.presence = 0;
      this.stir = 0;
      this.recede = this.targetRecede;
    }

    const elapsedS = this.reducedMotion ? 8.5 : (now - this.startMs) / 1000;
    // Start reveal at 0.35 so smoothstep(0.0, 0.35, reveal) renders full brightness on frame 0.
    const reveal = this.reducedMotion ? 1 : Math.min(1, 0.35 + (now - this.startMs) / 1400);

    const u = this.uniforms;
    u[0] = this.widthCss;
    u[1] = this.heightCss;
    u[2] = this.dpr;
    u[3] = elapsedS;

    u[4] = VARIANT_INDEX[this.variant];
    u[5] = reveal;
    u[6] = this.recede;
    u[7] = 0.02; // film grain

    u[8] = this.ptrX;
    u[9] = this.ptrY;
    u[10] = this.presence;
    u[11] = this.stir;

    // Warm solar rim accent (#e07a5f)
    u[12] = 0.878;
    u[13] = 0.478;
    u[14] = 0.373;
    u[15] = 0.42;

    this.renderer.draw(u);
  }

  private tick = (now: number): void => {
    this.rafId = 0;
    if (this.disposed) return;
    this.renderOnce(now);
    if (this.wantsLoop()) this.rafId = requestAnimationFrame(this.tick);
  };

  dispose(): void {
    this.disposed = true;
    this.stopLoop();
    window.clearTimeout(this.lossTimer);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('pointerleave', this.onPointerLeave);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('scroll', this.onScroll);
    this.releaseBackends();
  }
}
