import { COSMIC_WGSL } from './cosmic-wgsl';
import { COSMIC_VERT_GLSL, COSMIC_FRAG_GLSL } from './cosmic-glsl';

export type CosmicVariant = 'orbital' | 'nebula' | 'telemetry';
export type CosmicBackend = 'WebGPU' | 'WebGL2' | 'Static';

const VARIANT_INDEX: Record<CosmicVariant, number> = {
  orbital: 0,
  nebula: 1,
  telemetry: 2,
};

const STORAGE_VARIANT_KEY = 'zrowui:shader-variant';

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

function readInitialVariant(): CosmicVariant {
  try {
    const v = localStorage.getItem(STORAGE_VARIANT_KEY);
    if (v === 'orbital' || v === 'nebula' || v === 'telemetry') return v;
  } catch {
    // ignore storage errors
  }
  return 'orbital';
}

export class CosmicEngine {
  private canvas: HTMLCanvasElement;
  private renderer: Renderer | null = null;
  private variant: CosmicVariant = readInitialVariant();
  private uniforms = new Float32Array(16);
  private rafId = 0;
  private disposed = false;
  private startMs = performance.now();
  private lastMs = performance.now();
  private reducedMotion = false;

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
    return this.renderer?.backend ?? 'Static';
  }

  setVariant(v: CosmicVariant): void {
    this.variant = v;
    try {
      localStorage.setItem(STORAGE_VARIANT_KEY, v);
    } catch {
      // ignore storage errors
    }
    this.stir = Math.max(this.stir, 0.72);
    this.onVariant?.(v);
    if (this.reducedMotion) this.renderOnce(performance.now());
  }

  setRecede(v: number): void {
    this.targetRecede = Math.max(0, Math.min(1, v));
  }

  async start(): Promise<CosmicBackend> {
    this.measure();
    // Try WebGPU first, fall back cleanly to WebGL2.
    let r = await initWebGPU(this.canvas);
    if (!r && !this.disposed) {
      r = initWebGL2(this.canvas);
    }
    if (this.disposed) {
      r?.dispose();
      return 'Static';
    }
    this.renderer = r;
    if (r) {
      r.resize(this.widthCss, this.heightCss, this.dpr);
      this.onBackend?.(r.backend);
      this.renderOnce(performance.now());
      if (!this.reducedMotion) {
        this.rafId = requestAnimationFrame(this.tick);
      }
      return r.backend;
    }
    this.onBackend?.('Static');
    return 'Static';
  }

  private measure(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.widthCss = Math.max(1, rect.width || window.innerWidth);
    this.heightCss = Math.max(1, rect.height || window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.renderer?.resize(this.widthCss, this.heightCss, this.dpr);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    document.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    window.addEventListener('scroll', this.onScroll, { passive: true });
    this.onScroll();
  }

  private onResize = (): void => {
    this.measure();
    if (this.reducedMotion) this.renderOnce(performance.now());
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
  };

  private onPointerLeave = (): void => {
    this.targetPresence = 0;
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

  private renderOnce(now: number): void {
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
    const reveal = this.reducedMotion ? 1 : Math.min(1, (now - this.startMs) / 1800);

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
    if (this.disposed) return;
    this.renderOnce(now);
    this.rafId = requestAnimationFrame(this.tick);
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('scroll', this.onScroll);
    this.renderer?.dispose();
    this.renderer = null;
  }
}
