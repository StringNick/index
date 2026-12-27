import { LANDSCAPE_FRAG_GLSL } from './landscape-glsl';

const QUAD_VERT_GLSL = `#version 300 es
precision highp float;
void main() {
  vec2 p[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  gl_Position = vec4(p[gl_VertexID], 0.0, 1.0);
}
`;

/** One pass over the whole box, drawn from three or four vec4 of numbers. */
class ScenePass {
  private readonly at: (WebGLUniformLocation | null)[];

  private constructor(
    private readonly gl: WebGL2RenderingContext,
    program: WebGLProgram,
  ) {
    gl.useProgram(program);
    gl.bindVertexArray(gl.createVertexArray());
    this.at = ['u0', 'u1', 'u2', 'u3'].map((n) => gl.getUniformLocation(program, n));
  }

  static create(canvas: HTMLCanvasElement): ScenePass | null {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    const program = gl?.createProgram();
    if (!gl || !program) return null;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, QUAD_VERT_GLSL],
      [gl.FRAGMENT_SHADER, LANDSCAPE_FRAG_GLSL],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('shader:', gl.getProgramInfoLog(program), ...(gl.getAttachedShaders(program) ?? []).map((s) => gl.getShaderInfoLog(s)));
      return null;
    }
    return new ScenePass(gl, program);
  }

  draw(words: number[]): void {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    this.at.forEach((loc, i) => {
      if (loc) gl.uniform4f(loc, words[i * 4], words[i * 4 + 1], words[i * 4 + 2], words[i * 4 + 3]);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/**
 * The landscape that fills `box`. It runs only while the box is seen and the page is in front. With Reduce Motion there is one still picture.
 * Without WebGL2 the box keeps the ground that its CSS gives it.
 */
export class Landscape {
  /** Time of day of the landscape: 2 dusk, 3 night. */
  phase = 2;

  private canvas: HTMLCanvasElement | null = null;
  private scene: ScenePass | null = null;
  private raf = 0;
  private seen = false;
  private born = performance.now();
  private last = this.born;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)');
  private hand = { x: 0, y: 0, on: 0, want: 0, stir: 0 };

  constructor(private readonly box: HTMLElement) {
    new ResizeObserver(() => {
      this.measure();
      this.paint(performance.now());
    }).observe(box);
    new IntersectionObserver(([e]) => {
      this.seen = e.isIntersecting;
      // The context is made when somebody comes to look.
      if (this.seen && !this.canvas) this.build();
      this.wake();
    }).observe(box);
    window.addEventListener('pointermove', this.onMove, { passive: true });
    document.addEventListener('pointerleave', this.onLeave);
    document.addEventListener('visibilitychange', () => this.wake());
    this.still.addEventListener('change', () => this.wake());
  }

  /** One picture for a new `phase` when nothing moves by itself. */
  refresh(): void {
    if (this.still.matches) this.paint(performance.now());
  }

  private build(): void {
    const canvas = document.createElement('canvas');
    canvas.className = 'shader-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.box.prepend(canvas);
    this.canvas = canvas;
    this.born = this.last = performance.now();
    this.scene = ScenePass.create(canvas);
    canvas.addEventListener('webglcontextlost', () => (this.scene = null));
    canvas.hidden = !this.scene;
    this.measure();
    this.paint(this.born);
  }

  private measure(): void {
    this.w = Math.max(1, this.box.clientWidth);
    this.h = Math.max(1, this.box.clientHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.scene && this.canvas) {
      this.canvas.width = Math.round(this.w * this.dpr);
      this.canvas.height = Math.round(this.h * this.dpr);
    }
  }

  private onMove = (e: PointerEvent): void => {
    if (!this.seen || !this.canvas) return;
    const r = this.box.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
    const hand = this.hand;
    if (inside && hand.want) hand.stir = Math.min(1, hand.stir + Math.hypot(x - hand.x, y - hand.y) * 0.0085);
    hand.want = inside ? 1 : 0;
    if (!inside) return;
    hand.x = x;
    hand.y = y;
  };

  private onLeave = (): void => {
    this.hand.want = 0;
  };

  private runs(): boolean {
    return this.seen && !document.hidden && !this.still.matches && this.scene !== null;
  }

  private wake(): void {
    if (this.runs() && this.raf === 0) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number): void => {
    this.raf = 0;
    if (!this.runs()) return;
    this.paint(now);
    this.raf = requestAnimationFrame(this.tick);
  };

  private paint(now: number): void {
    const wall = Math.max(0, now - this.last);
    this.last = now;
    const t = (now - this.born) / 1000;
    if (!this.scene) return;
    const hand = this.hand;
    const dt = Math.min(0.05, wall / 1000);
    hand.on += (hand.want - hand.on) * (1 - Math.exp(-dt * 8));
    hand.stir *= Math.exp(-dt * 2.2);
    const still = this.still.matches;
    // The first picture is there at once, and the scene settles in after it.
    const reveal = still ? 1 : Math.min(1, 0.35 + (now - this.born) / 1600);
    this.scene.draw([
      this.w, this.h, this.dpr, still ? 8.5 : t,
      this.phase, reveal, 0, 0.02,
      hand.x, hand.y, still ? 0 : hand.on, hand.stir,
      0.878, 0.478, 0.373, 0.42,
    ]);
  }
}
