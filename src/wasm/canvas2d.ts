// Canvas2D fallback renderer matching zrowui-blood's 64-byte Instance and 36-byte Batch ABI.
// Activates automatically when WebGL2 is unavailable (headless Chromium, VMs, software browsers).

import { BATCH_STRIDE_BYTES, INSTANCE_STRIDE_BYTES } from './abi';
import { readFrameEffects } from './frame-effects';
import type { ZrowuiRenderer } from './renderer';

const HAS_EXT_BIT = 0x80000000;
const WORLD_FLAG = 0x40000000;
const CLIP_MASK = 0x3fffffff;

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function byte(v: number): number {
  return Math.round(clamp01(v) * 255);
}

function rgbaCss(r: number, g: number, b: number, a: number): string {
  return `rgba(${byte(r)},${byte(g)},${byte(b)},${clamp01(a).toFixed(4)})`;
}

function unpackRgbaCss(packed: number, alphaMul = 1): string {
  const r = packed & 0xff;
  const g = (packed >>> 8) & 0xff;
  const b = (packed >>> 16) & 0xff;
  const a = ((packed >>> 24) & 0xff) / 255;
  return `rgba(${r},${g},${b},${clamp01(a * alphaMul).toFixed(4)})`;
}

function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
): void {
  const hw = Math.max(0, w) * 0.5;
  const hh = Math.max(0, h) * 0.5;
  const maxR = Math.min(hw, hh);
  const rTL = Math.min(Math.max(0, Math.abs(tl)), maxR);
  const rTR = Math.min(Math.max(0, Math.abs(tr)), maxR);
  const rBR = Math.min(Math.max(0, Math.abs(br)), maxR);
  const rBL = Math.min(Math.max(0, Math.abs(bl)), maxR);

  ctx.moveTo(x + rTL, y);
  ctx.lineTo(x + w - rTR, y);
  if (rTR > 0) ctx.arcTo(x + w, y, x + w, y + rTR, rTR);
  ctx.lineTo(x + w, y + h - rBR);
  if (rBR > 0) ctx.arcTo(x + w, y + h, x + w - rBR, y + h, rBR);
  ctx.lineTo(x + rBL, y + h);
  if (rBL > 0) ctx.arcTo(x, y + h, x, y + h - rBL, rBL);
  ctx.lineTo(x, y + rTL);
  if (rTL > 0) ctx.arcTo(x, y, x + rTL, y, rTL);
  ctx.closePath();
}

interface AtlasMirror {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  isMask: boolean;
}

function createMirror(isMask: boolean): AtlasMirror {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas2D atlas context unavailable.');
  return { canvas, ctx, w: 1, h: 1, isMask };
}

function ensureMirrorSize(m: AtlasMirror, reqW: number, reqH: number): void {
  if (reqW <= m.w && reqH <= m.h) return;
  const nextW = Math.max(reqW, m.w <= 1 ? 512 : m.w * 2);
  const nextH = Math.max(reqH, m.h <= 1 ? 512 : m.h * 2);
  const snap = document.createElement('canvas');
  snap.width = m.w;
  snap.height = m.h;
  const sctx = snap.getContext('2d');
  if (sctx) sctx.drawImage(m.canvas, 0, 0);
  m.canvas.width = nextW;
  m.canvas.height = nextH;
  m.ctx.clearRect(0, 0, nextW, nextH);
  if (sctx) m.ctx.drawImage(snap, 0, 0);
  m.w = nextW;
  m.h = nextH;
}

export class ZrowuiCanvas2DRenderer implements ZrowuiRenderer {
  readonly backend = 'Canvas2D' as const;

  private ctx: CanvasRenderingContext2D;
  private maskAtlas: AtlasMirror;
  private colorAtlas: AtlasMirror;
  private images = new Map<number, { canvas: HTMLCanvasElement; w: number; h: number }>();

  private tintCanvas: HTMLCanvasElement;
  private tintCtx: CanvasRenderingContext2D;
  private clipStack: number[] = [];
  /** Where the frame of `renderEffects` begins in its batches, and the ids of its pictures. */
  private corner = 0;
  private pictures: Uint32Array | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Neither WebGL2 nor Canvas2D is available in this browser.');
    }
    this.ctx = ctx;
    this.maskAtlas = createMirror(true);
    this.colorAtlas = createMirror(false);

    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = 64;
    this.tintCanvas.height = 64;
    const tctx = this.tintCanvas.getContext('2d');
    if (!tctx) throw new Error('Canvas2D tint scratch context unavailable.');
    this.tintCtx = tctx;
  }

  uploadAtlas(
    atlasId: number,
    x: number,
    y: number,
    w: number,
    h: number,
    bpp: number,
    pixels: Uint8Array,
  ): void {
    if (w <= 0 || h <= 0) return;
    const isMask = bpp === 1 || (bpp !== 4 && atlasId === 0);
    const atlas = isMask ? this.maskAtlas : this.colorAtlas;
    const pxBytes = isMask ? 1 : 4;
    if (pixels.byteLength < w * h * pxBytes) return;

    const isFullReset = x === 0 && y === 0 && w >= atlas.w && h >= atlas.h;
    if (isFullReset) {
      atlas.canvas.width = w;
      atlas.canvas.height = h;
      atlas.w = w;
      atlas.h = h;
    } else {
      ensureMirrorSize(atlas, x + w, y + h);
    }

    const img = atlas.ctx.createImageData(w, h);
    const dst = img.data;
    if (isMask) {
      const count = w * h;
      for (let i = 0; i < count; i++) {
        const o = i * 4;
        dst[o] = 255;
        dst[o + 1] = 255;
        dst[o + 2] = 255;
        dst[o + 3] = pixels[i];
      }
    } else {
      dst.set(pixels.subarray(0, w * h * 4));
    }
    atlas.ctx.putImageData(img, x, y);
  }

  uploadImage(imgId: number, w: number, h: number, pixels: Uint8Array): void {
    if (w <= 0 || h <= 0 || pixels.byteLength < w * h * 4) return;
    let entry = this.images.get(imgId);
    if (!entry) {
      const canvas = document.createElement('canvas');
      this.images.set(imgId, (entry = { canvas, w, h }));
    }
    entry.w = w;
    entry.h = h;
    entry.canvas.width = w;
    entry.canvas.height = h;
    const ictx = entry.canvas.getContext('2d');
    if (!ictx) return;
    const img = ictx.createImageData(w, h);
    img.data.set(pixels.subarray(0, w * h * 4));
    ictx.putImageData(img, 0, 0);
  }

  private ensureTintSize(w: number, h: number): void {
    if (this.tintCanvas.width < w) this.tintCanvas.width = Math.max(w, this.tintCanvas.width * 2);
    if (this.tintCanvas.height < h) this.tintCanvas.height = Math.max(h, this.tintCanvas.height * 2);
  }

  private makeGradient(
    ctx: CanvasRenderingContext2D,
    f32: Float32Array,
    u32: Uint32Array,
    instBase: number,
    paint: number,
    stopCount: number,
    c1r: number,
    c1g: number,
    c1b: number,
    c1a: number,
    offsetX = 0,
    offsetY = 0,
  ): CanvasGradient | null {
    const ext = instBase + 16;
    const gx0 = f32[ext + 4] + offsetX;
    const gy0 = f32[ext + 5] + offsetY;
    const gx1 = f32[ext + 6] + offsetX;
    const gy1 = f32[ext + 7] + offsetY;
    const c2r = f32[ext + 8];
    const c2g = f32[ext + 9];
    const c2b = f32[ext + 10];
    const c2a = f32[ext + 11];

    if (paint === 1 || paint === 3) {
      const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
      if (paint === 3 && stopCount > 0) {
        const count = Math.min(32, stopCount);
        for (let k = 0; k < count; k++) {
          const sb = instBase + (2 + k) * 16;
          if (sb + 5 >= f32.length) break;
          const at = clamp01(f32[sb + 4]);
          g.addColorStop(at, rgbaCss(f32[sb], f32[sb + 1], f32[sb + 2], f32[sb + 3]));
        }
      } else {
        g.addColorStop(0, rgbaCss(c1r, c1g, c1b, c1a));
        g.addColorStop(1, rgbaCss(c2r, c2g, c2b, c2a));
      }
      return g;
    }

    if (paint === 2 || paint === 4) {
      const r = Math.max(0.001, f32[ext + 6]);
      const g = ctx.createRadialGradient(gx0, gy0, 0, gx0, gy0, r);
      g.addColorStop(0, rgbaCss(c1r, c1g, c1b, c1a));
      g.addColorStop(1, rgbaCss(c2r, c2g, c2b, c2a));
      return g;
    }

    void u32;
    return null;
  }

  private drawMask(
    ctx: CanvasRenderingContext2D,
    f32: Float32Array,
    u32: Uint32Array,
    base: number,
    srcCanvas: HTMLCanvasElement,
    srcW: number,
    srcH: number,
    ax: number,
    ay: number,
    gw: number,
    gh: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    cr: number,
    cg: number,
    cb: number,
    ca: number,
    hasExt: boolean,
    opacity: number,
  ): void {
    if (gw <= 0 || gh <= 0 || rw <= 0 || rh <= 0) return;
    if (ax >= srcW || ay >= srcH || ax + gw <= 0 || ay + gh <= 0) return;

    const sx = Math.max(0, Math.floor(ax));
    const sy = Math.max(0, Math.floor(ay));
    const sw = Math.min(srcW - sx, Math.ceil(gw));
    const sh = Math.min(srcH - sy, Math.ceil(gh));
    if (sw <= 0 || sh <= 0) return;

    const tw = Math.max(1, Math.ceil(rw));
    const th = Math.max(1, Math.ceil(rh));
    this.ensureTintSize(tw, th);
    const tctx = this.tintCtx;

    tctx.save();
    tctx.globalCompositeOperation = 'source-over';
    tctx.clearRect(0, 0, tw, th);
    tctx.imageSmoothingEnabled = Math.abs(rw - sw) > 0.25 || Math.abs(rh - sh) > 0.25;
    tctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, rw, rh);

    tctx.globalCompositeOperation = 'source-in';
    let usedGrad = false;
    if (hasExt) {
      const ext = base + 16;
      const paint = Math.round(f32[ext + 13]);
      if (paint === 1 || paint === 3) {
        const flags = u32[ext + 14];
        const stopCount = (flags >>> 8) & 0x3f;
        const grad = this.makeGradient(tctx, f32, u32, base, paint, stopCount, cr, cg, cb, ca, -rx, -ry);
        if (grad) {
          tctx.fillStyle = grad;
          tctx.fillRect(0, 0, rw, rh);
          usedGrad = true;
        }
      }
    }
    if (!usedGrad) {
      tctx.fillStyle = `rgb(${byte(cr)},${byte(cg)},${byte(cb)})`;
      tctx.fillRect(0, 0, rw, rh);
    }
    tctx.restore();

    ctx.globalAlpha = clamp01(usedGrad ? opacity : opacity * ca);
    ctx.drawImage(this.tintCanvas, 0, 0, tw, th, rx, ry, tw, th);
  }

  renderFrame(
    memoryBuffer: ArrayBuffer,
    instPtr: number,
    instCount: number,
    batchPtr: number,
    batchCount: number,
    clearR: number,
    clearG: number,
    clearB: number,
    clearA: number,
    widthPx: number,
    heightPx: number,
  ): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgbaCss(clearR, clearG, clearB, clearA);
    ctx.fillRect(0, 0, widthPx, heightPx);
    ctx.setTransform(1, 0, 0, 1, -this.corner, -this.corner);

    if (instCount <= 0 || batchCount <= 0) return;
    const instBytes = instCount * INSTANCE_STRIDE_BYTES;
    const batchBytes = batchCount * BATCH_STRIDE_BYTES;
    if (instPtr + instBytes > memoryBuffer.byteLength || batchPtr + batchBytes > memoryBuffer.byteLength) {
      return;
    }

    const f32 = new Float32Array(memoryBuffer, instPtr, instCount * 16);
    const u32 = new Uint32Array(memoryBuffer, instPtr, instCount * 16);
    const dv = new DataView(memoryBuffer, batchPtr, batchBytes);
    const clipStack = this.clipStack;

    for (let b = 0; b < batchCount; b++) {
      const off = b * BATCH_STRIDE_BYTES;
      const first = dv.getUint32(off + 0, true);
      const count = dv.getUint32(off + 4, true);
      const sx = dv.getUint32(off + 8, true);
      const sy = dv.getUint32(off + 12, true);
      const sw = dv.getUint32(off + 16, true);
      const sh = dv.getUint32(off + 20, true);
      const imageId = dv.getUint32(off + 28, true);
      if (count === 0 || sw === 0 || sh === 0) continue;

      const batchImg = this.pictures
        ? this.images.get(this.pictures[imageId - 1] ?? 0)
        : imageId > 0 ? this.images.get(imageId - 1) ?? this.images.get(imageId) : undefined;
      // A layer of the frame: nothing has drawn it here.
      if (this.pictures && imageId > 0 && !batchImg) continue;

      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy, sw, sh);
      ctx.clip();

      const end = Math.min(instCount, first + count);
      for (let iid = first; iid < end; iid++) {
        const base = iid * 16;
        const kind = f32[base + 12];
        // Skip KIND_CLIP (4) and KIND_EXT (5) helper rows.
        if (kind > 3.5 && kind < 5.5) continue;

        const rx = f32[base + 0];
        const ry = f32[base + 1];
        const rw = f32[base + 2];
        const rh = f32[base + 3];
        if (rw <= 0 || rh <= 0) continue;

        const rad0 = f32[base + 4];
        const rad1 = f32[base + 5];
        const rad2 = f32[base + 6];
        const rad3 = f32[base + 7];

        const cr = f32[base + 8];
        const cg = f32[base + 9];
        const cb = f32[base + 10];
        const ca = f32[base + 11];

        const extra = f32[base + 13];
        const borderBits = u32[base + 14];
        const clipBits = u32[base + 15];
        const hasExt = (clipBits & HAS_EXT_BIT) !== 0 && iid + 1 < instCount;
        const isProjected = (clipBits & WORLD_FLAG) !== 0;

        let opacity = 1;
        if (hasExt) {
          const opBits = u32[base + 31];
          opacity = opBits === 0 ? 1 : f32[base + 31];
          if (opacity <= 0.001) continue;
        }

        const hasClipChain = !isProjected && (clipBits & CLIP_MASK) !== 0;
        const needsSave = hasClipChain || isProjected || opacity < 0.999 || kind < 1.5 || kind > 5.5;
        if (needsSave) ctx.save();

        if (isProjected) {
          const mid = (clipBits & CLIP_MASK) - 1;
          if (mid >= 0 && mid < instCount) {
            const mb = mid * 16;
            const m20 = f32[mb + 6];
            const m21 = f32[mb + 7];
            const m22 = f32[mb + 8] || 1;
            if (Math.abs(m20) < 1e-5 && Math.abs(m21) < 1e-5) {
              ctx.transform(
                f32[mb + 0] / m22,
                f32[mb + 3] / m22,
                f32[mb + 1] / m22,
                f32[mb + 4] / m22,
                f32[mb + 2] / m22,
                f32[mb + 5] / m22,
              );
            }
          }
        } else if (hasClipChain) {
          clipStack.length = 0;
          let r = clipBits & CLIP_MASK;
          let guard = 0;
          while (r > 0 && r <= instCount && guard < 64) {
            clipStack.push(r - 1);
            r = u32[(r - 1) * 16 + 15] & CLIP_MASK;
            guard++;
          }
          for (let ci = clipStack.length - 1; ci >= 0; ci--) {
            const cbBase = clipStack[ci] * 16;
            ctx.beginPath();
            traceRoundRect(
              ctx,
              f32[cbBase + 0],
              f32[cbBase + 1],
              f32[cbBase + 2],
              f32[cbBase + 3],
              f32[cbBase + 4],
              f32[cbBase + 5],
              f32[cbBase + 6],
              f32[cbBase + 7],
            );
            ctx.clip();
          }
        }

        if (kind < 0.5) {
          // KIND_FILL
          let bwT = extra;
          let bwR = extra;
          let bwB = extra;
          let bwL = extra;
          let paint = 0;
          let dashed = false;
          let dotted = false;
          let hasSides = false;
          let stopCount = 0;

          if (hasExt) {
            const ext = base + 16;
            bwT = f32[ext + 0];
            bwR = f32[ext + 1];
            bwB = f32[ext + 2];
            bwL = f32[ext + 3];
            paint = Math.round(f32[ext + 13]);
            const flags = u32[ext + 14];
            dashed = (flags & 1) !== 0;
            hasSides = (flags & 4) !== 0;
            dotted = (flags & 8) !== 0;
            stopCount = (flags >>> 8) & 0x3f;
          }

          ctx.globalAlpha = clamp01(opacity);
          if (ca > 0.001 || paint !== 0) {
            ctx.beginPath();
            traceRoundRect(ctx, rx, ry, rw, rh, rad0, rad1, rad2, rad3);
            let style: string | CanvasGradient = rgbaCss(cr, cg, cb, ca);
            if (hasExt && paint !== 0) {
              const g = this.makeGradient(ctx, f32, u32, base, paint, stopCount, cr, cg, cb, ca);
              if (g) style = g;
            }
            ctx.fillStyle = style;
            ctx.fill();
          }

          const maxBw = Math.max(bwT, bwR, bwB, bwL);
          const hasBorder = (borderBits !== 0 || hasSides) && maxBw > 0;
          if (hasBorder) {
            const irx = rx + bwL;
            const iry = ry + bwT;
            const irw = Math.max(0, rw - bwL - bwR);
            const irh = Math.max(0, rh - bwT - bwB);
            const ir0 = Math.max(0, Math.abs(rad0) - Math.max(bwT, bwL));
            const ir1 = Math.max(0, Math.abs(rad1) - Math.max(bwT, bwR));
            const ir2 = Math.max(0, Math.abs(rad2) - Math.max(bwB, bwR));
            const ir3 = Math.max(0, Math.abs(rad3) - Math.max(bwB, bwL));

            if (dashed || dotted) {
              const bwAvg = Math.max(1, (bwT + bwR + bwB + bwL) * 0.25);
              ctx.save();
              ctx.beginPath();
              traceRoundRect(ctx, rx, ry, rw, rh, rad0, rad1, rad2, rad3);
              ctx.clip();
              ctx.beginPath();
              traceRoundRect(
                ctx,
                rx + bwL * 0.5,
                ry + bwT * 0.5,
                Math.max(0, rw - (bwL + bwR) * 0.5),
                Math.max(0, rh - (bwT + bwB) * 0.5),
                rad0,
                rad1,
                rad2,
                rad3,
              );
              const stride = Math.max(4, (bwT + bwR + bwB + bwL) * 0.75);
              ctx.setLineDash(dotted ? [stride * 0.45, stride * 0.55] : [stride * 0.62, stride * 0.38]);
              ctx.lineWidth = bwAvg;
              ctx.strokeStyle = unpackRgbaCss(borderBits);
              ctx.stroke();
              ctx.restore();
            } else if (hasSides) {
              ctx.save();
              ctx.beginPath();
              traceRoundRect(ctx, rx, ry, rw, rh, rad0, rad1, rad2, rad3);
              traceRoundRect(ctx, irx, iry, irw, irh, ir0, ir1, ir2, ir3);
              ctx.clip('evenodd');
              const sideRows = base + (2 + stopCount) * 16;
              if (bwT > 0 && sideRows + 11 < f32.length) {
                ctx.fillStyle = rgbaCss(f32[sideRows + 8], f32[sideRows + 9], f32[sideRows + 10], f32[sideRows + 11]);
                ctx.fillRect(rx, ry, rw, bwT);
              }
              if (bwR > 0 && sideRows + 27 < f32.length) {
                ctx.fillStyle = rgbaCss(f32[sideRows + 24], f32[sideRows + 25], f32[sideRows + 26], f32[sideRows + 27]);
                ctx.fillRect(rx + rw - bwR, ry, bwR, rh);
              }
              if (bwB > 0 && sideRows + 43 < f32.length) {
                ctx.fillStyle = rgbaCss(f32[sideRows + 40], f32[sideRows + 41], f32[sideRows + 42], f32[sideRows + 43]);
                ctx.fillRect(rx, ry + rh - bwB, rw, bwB);
              }
              if (bwL > 0 && sideRows + 59 < f32.length) {
                ctx.fillStyle = rgbaCss(f32[sideRows + 56], f32[sideRows + 57], f32[sideRows + 58], f32[sideRows + 59]);
                ctx.fillRect(rx, ry, bwL, rh);
              }
              ctx.restore();
            } else {
              ctx.beginPath();
              traceRoundRect(ctx, rx, ry, rw, rh, rad0, rad1, rad2, rad3);
              traceRoundRect(ctx, irx, iry, irw, irh, ir0, ir1, ir2, ir3);
              ctx.fillStyle = unpackRgbaCss(borderBits);
              ctx.fill('evenodd');
            }
          }
        } else if (kind < 1.5) {
          // KIND_SHADOW
          const sigma = Math.max(0, extra);
          let inset = false;
          let cx = 0;
          let cy = 0;
          let cw = 0;
          let ch = 0;
          let cr0 = 0;
          let cr1 = 0;
          let cr2 = 0;
          let cr3 = 0;
          if (hasExt) {
            const ext = base + 16;
            cx = f32[ext + 0];
            cy = f32[ext + 1];
            cw = f32[ext + 2];
            ch = f32[ext + 3];
            cr0 = f32[ext + 4];
            cr1 = f32[ext + 5];
            cr2 = f32[ext + 6];
            cr3 = f32[ext + 7];
            inset = f32[ext + 13] > 0.5;
          }

          if (ca > 0.001) {
            const shift = 16000;
            ctx.globalAlpha = clamp01(opacity);
            ctx.shadowColor = rgbaCss(cr, cg, cb, ca);
            ctx.shadowBlur = sigma * 2.1;
            ctx.shadowOffsetX = -shift;
            ctx.shadowOffsetY = 0;
            ctx.fillStyle = '#000';

            if (inset) {
              ctx.beginPath();
              traceRoundRect(ctx, rx, ry, rw, rh, rad0, rad1, rad2, rad3);
              ctx.clip();
              const pad = Math.max(40, sigma * 4);
              ctx.beginPath();
              ctx.rect(rx - pad + shift, ry - pad, rw + pad * 2, rh + pad * 2);
              traceRoundRect(ctx, cx + shift, cy, cw, ch, cr0, cr1, cr2, cr3);
              ctx.fill('evenodd');
            } else {
              if (cw > 0 && ch > 0) {
                const pad = Math.max(64, sigma * 4 + 8);
                ctx.beginPath();
                ctx.rect(rx - pad, ry - pad, rw + pad * 2, rh + pad * 2);
                traceRoundRect(ctx, cx, cy, cw, ch, cr0, cr1, cr2, cr3);
                ctx.clip('evenodd');
              }
              ctx.beginPath();
              traceRoundRect(ctx, rx + shift, ry, rw, rh, rad0, rad1, rad2, rad3);
              ctx.fill();
            }
          }
        } else if (kind < 2.5) {
          // KIND_MASK (R8 glyph / vector mask atlas)
          this.drawMask(
            ctx,
            f32,
            u32,
            base,
            this.maskAtlas.canvas,
            this.maskAtlas.w,
            this.maskAtlas.h,
            rad0,
            rad1,
            rad2,
            rad3,
            rx,
            ry,
            rw,
            rh,
            cr,
            cg,
            cb,
            ca,
            hasExt,
            opacity,
          );
        } else if (kind < 3.5) {
          // KIND_COLOR (RGBA8 color glyph atlas)
          if (rad2 > 0 && rad3 > 0) {
            ctx.globalAlpha = clamp01(opacity * ca);
            ctx.drawImage(this.colorAtlas.canvas, rad0, rad1, rad2, rad3, rx, ry, rw, rh);
          }
        } else if (kind > 5.5) {
          // KIND_IMAGE
          ctx.beginPath();
          traceRoundRect(ctx, rx, ry, rw, rh, rad0, rad1, rad2, rad3);
          ctx.clip();

          if (batchImg && hasExt) {
            const ext = base + 16;
            const u0 = f32[ext + 0];
            const v0 = f32[ext + 1];
            const u1 = f32[ext + 2];
            const v1 = f32[ext + 3];
            const ix = u0 * batchImg.w;
            const iy = v0 * batchImg.h;
            const iw = Math.max(0.01, (u1 - u0) * batchImg.w);
            const ih = Math.max(0.01, (v1 - v0) * batchImg.h);
            const isTemplate = (borderBits & 2) !== 0;
            const isR8 = (borderBits & 4) !== 0;
            if (isTemplate || isR8) {
              this.drawMask(
                ctx,
                f32,
                u32,
                base,
                batchImg.canvas,
                batchImg.w,
                batchImg.h,
                ix,
                iy,
                iw,
                ih,
                rx,
                ry,
                rw,
                rh,
                cr,
                cg,
                cb,
                ca,
                false,
                opacity,
              );
            } else {
              ctx.globalAlpha = clamp01(opacity);
              ctx.drawImage(batchImg.canvas, ix, iy, iw, ih, rx, ry, rw, rh);
            }
          } else {
            ctx.globalAlpha = clamp01(opacity);
            ctx.fillStyle = rgbaCss(cr, cg, cb, ca);
            ctx.fillRect(rx, ry, rw, rh);
          }
        }

        if (needsSave) ctx.restore();
      }

      ctx.restore();
    }
  }

  /** Without WebGL there are no shaders: the views of the frame are drawn, its effects are left out. */
  renderEffects(
    memoryBuffer: ArrayBuffer,
    instPtr: number,
    instCount: number,
    batchPtr: number,
    batchCount: number,
    effectPtr: number,
    effectCount: number,
    clear: [number, number, number, number],
    widthPx: number,
    heightPx: number,
  ): void {
    const fx = readFrameEffects(memoryBuffer, effectPtr, effectCount);
    this.corner = fx?.pad ?? 0;
    this.pictures = fx?.pictures ?? null;
    this.renderFrame(memoryBuffer, instPtr, instCount, batchPtr, batchCount, ...clear, widthPx, heightPx);
    this.corner = 0;
    this.pictures = null;
  }

  compileShader(): string | null {
    return 'this browser has no WebGL 2, so shaders are not drawn';
  }

  forgetShader(): void {}

  reset(): void {
    this.images.clear();
  }

  dispose(): void {
    this.reset();
  }
}
