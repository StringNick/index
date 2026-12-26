// Canvas2D still for the `flow` variant, used when WebGL2 or float targets are missing.
// Painted once per resize: no loop, no per-frame cost.

export interface FlowStill {
  readonly backend: 'Canvas2D';
  resize(wCss: number, hCss: number, dpr: number): void;
  dispose(): void;
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

export function createFlowStill(canvas: HTMLCanvasElement): FlowStill | null {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return null;
  const paint = (w: number, h: number, dpr: number): void => {
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#070912';
    ctx.fillRect(0, 0, w, h);
    const R = Math.max(w, h);
    blob(ctx, w * 0.78, h * 0.3, R * 0.5, '224,122,95', 0.1);
    blob(ctx, w * 0.2, h * 0.78, R * 0.55, '126,166,255', 0.09);
    ctx.lineCap = 'round';
    ctx.shadowBlur = 14;
    const arcs: [string, number][] = [
      ['115,255,158', 0.55],
      ['255,92,214', 0.5],
      ['140,107,255', 0.4],
    ];
    arcs.forEach(([rgb, a], k) => {
      ctx.beginPath();
      const y0 = h * (0.2 + 0.18 * k);
      ctx.moveTo(w * 0.1, y0 + h * 0.2);
      ctx.bezierCurveTo(w * 0.35, y0 - h * 0.1, w * 0.6, y0 + h * 0.05, w * 0.92, y0 - h * 0.08);
      ctx.strokeStyle = `rgba(${rgb},${a})`;
      ctx.shadowColor = `rgba(${rgb},0.8)`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
  };
  return {
    backend: 'Canvas2D',
    resize(wCss, hCss, dpr) {
      paint(Math.max(1, wCss), Math.max(1, hCss), Math.min(1.5, Math.max(1, dpr)));
    },
    dispose() {
      // nothing to release
    },
  };
}
