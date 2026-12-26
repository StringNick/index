// Spring-chained neon ribbons for the `flow` variant.
// Each ribbon head follows a target with its own stiffness; the body nodes chain behind it.
// Soft stiffness spreads the bundle on fast moves, and at rest the spread closes so the ribbons gather.
// The target is the pointer while it is active, otherwise a slow autonomous path (touch and idle use it too).

export const RIBBONS = 5;
export const NODES = 36;

// Follow rates (1/s) per ribbon: stiffer ribbons hug the head, looser ones trail and spread on fast moves.
const RATE = [9, 6.5, 4.6, 3.2, 2.2];
const CHAIN = 2.6; // body nodes follow their neighbour this many times faster than the head rate
const REST = 8; // css px between neighbouring body nodes at rest
const PRESENT_S = 2.5; // seconds since the last mouse/pen move before the autonomous path takes over

// Neon stops along a ribbon: green, yellow, coral, magenta, violet.
const PALETTE: ReadonlyArray<readonly [number, number, number]> = [
  [0.45, 1.0, 0.62],
  [1.0, 0.91, 0.42],
  [0.88, 0.48, 0.37],
  [1.0, 0.36, 0.84],
  [0.55, 0.42, 1.0],
];

export function paletteAt(f: number): [number, number, number] {
  const n = PALETTE.length;
  const x = (f - Math.floor(f)) * n;
  const i = Math.floor(x);
  const k = x - i;
  const a = PALETTE[i % n];
  const b = PALETTE[(i + 1) % n];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

export class FlowRig {
  // Node positions and velocities in css px, ribbon-major: index = ribbon * NODES + node.
  readonly px = new Float32Array(RIBBONS * NODES);
  readonly py = new Float32Array(RIBBONS * NODES);
  readonly vx = new Float32Array(RIBBONS * NODES);
  readonly vy = new Float32Array(RIBBONS * NODES);

  private w = 1280;
  private h = 800;
  private inited = false;
  private pX = 0;
  private pY = 0;
  private pSeen = -1e9;
  private pWeight = 0;
  private prevX = 0;
  private prevY = 0;
  private speed = 0;
  private dirX = 1;
  private dirY = 0;

  resize(w: number, h: number): void {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    if (!this.inited) {
      this.inited = true;
      const [ax, ay] = this.auto(0);
      this.px.fill(ax);
      this.py.fill(ay);
      this.vx.fill(0);
      this.vy.fill(0);
      this.prevX = ax;
      this.prevY = ay;
    }
  }

  /** Pointer position in css px, time in seconds on the engine clock. Touch must not call this. */
  pointer(x: number, y: number, t: number): void {
    this.pX = x;
    this.pY = y;
    this.pSeen = t;
  }

  pointerLeave(): void {
    this.pSeen = -1e9;
  }

  /** Slow autonomous path for the ribbon head, in css px. */
  auto(t: number): [number, number] {
    return [
      this.w * (0.5 + 0.3 * Math.sin(t * 0.11) + 0.08 * Math.sin(t * 0.29 + 1.3)),
      this.h * (0.5 + 0.2 * Math.sin(t * 0.083 + 2.1) + 0.07 * Math.cos(t * 0.21)),
    ];
  }

  /** Second autonomous stirrer for the smoke, in css px. */
  auto2(t: number): [number, number] {
    return [
      this.w * (0.5 + 0.26 * Math.cos(t * 0.07 + 0.4) + 0.05 * Math.sin(t * 0.31)),
      this.h * (0.5 + 0.24 * Math.sin(t * 0.097 + 4.0)),
    ];
  }

  /** Advance the rig by dt seconds (already clamped by the caller). */
  step(dt: number, t: number): void {
    const d = Math.max(1e-4, dt);
    const present = t - this.pSeen < PRESENT_S ? 1 : 0;
    this.pWeight += (present - this.pWeight) * (1 - Math.exp(-d / 0.45));
    const [ax, ay] = this.auto(t);
    const tx = ax + (this.pX - ax) * this.pWeight;
    const ty = ay + (this.pY - ay) * this.pWeight;

    const mv = Math.hypot(tx - this.prevX, ty - this.prevY);
    this.speed += (mv / d - this.speed) * (1 - Math.exp(-d / 0.15));
    if (mv > 0.5) {
      const k = 1 - Math.exp(-d / 0.12);
      this.dirX += (((tx - this.prevX) / mv) - this.dirX) * k;
      this.dirY += (((ty - this.prevY) / mv) - this.dirY) * k;
      const len = Math.hypot(this.dirX, this.dirY) || 1;
      this.dirX /= len;
      this.dirY /= len;
    }
    this.prevX = tx;
    this.prevY = ty;

    const gap = Math.min(this.speed * 0.09, 52);
    this.substep(d, tx, ty, gap);
  }

  private substep(dt: number, tx: number, ty: number, gap: number): void {
    for (let r = 0; r < RIBBONS; r++) {
      const base = r * NODES;
      const off = (r - (RIBBONS - 1) / 2) * gap;
      // Perpendicular to the motion direction spreads the bundle; it closes to zero at rest.
      const gx = tx - this.dirY * off;
      const gy = ty + this.dirX * off;
      const rate = RATE[r];
      this.follow(base, gx, gy, rate, dt);
      for (let i = 1; i < NODES; i++) {
        const j = base + i;
        const p = j - 1;
        let tdx: number;
        let tdy: number;
        if (i === 1) {
          tdx = -this.dirX;
          tdy = -this.dirY;
        } else {
          const q = p - 1;
          tdx = this.px[p] - this.px[q];
          tdy = this.py[p] - this.py[q];
          const len = Math.hypot(tdx, tdy);
          if (len > 1e-4) {
            tdx /= len;
            tdy /= len;
          } else {
            tdx = -this.dirX;
            tdy = -this.dirY;
          }
        }
        this.follow(j, this.px[p] + tdx * REST, this.py[p] + tdy * REST, rate * CHAIN, dt);
      }
    }
  }

  // First-order follower: smooth, no overshoot, stable for any dt. Also stores the node velocity.
  private follow(j: number, gx: number, gy: number, rate: number, dt: number): void {
    const a = 1 - Math.exp(-rate * dt);
    const nx = this.px[j] + (gx - this.px[j]) * a;
    const ny = this.py[j] + (gy - this.py[j]) * a;
    this.vx[j] = (nx - this.px[j]) / dt;
    this.vy[j] = (ny - this.py[j]) / dt;
    this.px[j] = nx;
    this.py[j] = ny;
  }
}
