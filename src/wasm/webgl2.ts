// Faithful WebGL2 instanced renderer for zrowui-blood's 64-byte Instance and 36-byte Batch buffers.
// Encodes Instance[] into an RGBA32UI data texture (4 texels/instance, 256 instances/row)
// so vertex and fragment shaders can random-access KIND_EXT rows and clip chains without SSBOs.
// Words, not floats: rows also hold flags, row numbers and coverage bytes, which a float texture may change.

import { BATCH_STRIDE_BYTES, INSTANCE_STRIDE_BYTES } from './abi';
import { readFrameEffects } from './frame-effects';
import type { ZrowuiRenderer } from './renderer';
import { EffectDrawer, type Picture } from './webgl2-effects';

const INST_PER_ROW = 256;
const TEX_WIDTH = INST_PER_ROW * 4; // 1024 texels
// `CLASS_REPLACE` of the engine: the picture takes the place of what is under it instead of lying over it.
const CLASS_REPLACE = 256;

const VERT_SRC = `#version 300 es
precision highp float;
precision highp int;

uniform highp usampler2D uInstTex;
uniform vec2 uFrame;
// The corner of the target in the frame, and -1 where its first row is the bottom one (the canvas of the page).
uniform vec2 uOrigin;
uniform float uUp;
uniform int uFirstInst;

out vec2 vP;
out vec2 vTex;
flat out int vInst;

void loadInst(int iid, out vec4 rect, out vec4 radii, out vec4 color, out vec4 meta) {
  int col = (iid & 255) * 4;
  int row = iid >> 8;
  rect = uintBitsToFloat(texelFetch(uInstTex, ivec2(col, row), 0));
  radii = uintBitsToFloat(texelFetch(uInstTex, ivec2(col + 1, row), 0));
  color = uintBitsToFloat(texelFetch(uInstTex, ivec2(col + 2, row), 0));
  meta = uintBitsToFloat(texelFetch(uInstTex, ivec2(col + 3, row), 0));
}

void main() {
  int iid = uFirstInst + gl_InstanceID;
  vInst = iid;

  vec4 rect, radii, color, meta;
  loadInst(iid, rect, radii, color, meta);

  float kind = meta.x;
  float extra = meta.y;
  uint clipBits = floatBitsToUint(meta.w);

  // Skip KIND_CLIP (4) and KIND_EXT (5) helper rows.
  if (kind > 3.5 && kind < 5.5) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    vP = vec2(0.0);
    vTex = vec2(0.0);
    return;
  }

  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  float e = 0.0;
  if (kind < 0.5) {
    e = 1.0;
  } else if (kind < 1.5) {
    e = 3.0 * extra + 1.0;
  }

  // A transformed instance names two rows: its matrix, then what clips it.
  bool projected = (clipBits & 0x40000000u) != 0u && (clipBits & 0x3FFFFFFFu) != 0u;
  vec4 mr, mrad, mcol, mm;
  if (projected) {
    loadInst(int(clipBits & 0x3FFFFFFFu) - 1, mr, mrad, mcol, mm);
    e = mcol.y;
  }

  vec4 r = vec4(rect.xy - vec2(e), rect.zw + vec2(2.0 * e));
  vec2 p = r.xy + corner * r.zw;
  vP = p;
  vTex = vec2(0.0);

  if (kind > 5.5) {
    vec4 extRect = uintBitsToFloat(texelFetch(uInstTex, ivec2(((iid + 1) & 255) * 4, (iid + 1) >> 8), 0));
    vTex = extRect.xy + ((p - rect.xy) / max(rect.zw, vec2(1e-4))) * (extRect.zw - extRect.xy);
  }

  if (projected) {
    vec3 q = vec3(
      dot(mr.xyz, vec3(p, 1.0)),
      dot(vec3(mr.w, mrad.xy), vec3(p, 1.0)),
      dot(vec3(mrad.zw, mcol.x), vec3(p, 1.0))
    );
    vec2 ndc = ((q.xy - uOrigin * q.z) / uFrame) * 2.0 - vec2(q.z);
    gl_Position = vec4(ndc.x, uUp * ndc.y, 0.0, q.z);
    return;
  }

  vec2 ndc = ((p - uOrigin) / max(uFrame, vec2(1.0))) * 2.0 - vec2(1.0);
  gl_Position = vec4(ndc.x, uUp * ndc.y, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;
precision highp int;

uniform highp usampler2D uInstTex;
uniform sampler2D uMaskAtlas;
uniform sampler2D uColorAtlas;
uniform sampler2D uImageTex;
uniform vec2 uMaskSize;
uniform vec2 uColorSize;
// 0 no picture, 1 an uploaded one, 2 a layer of this frame with premultiplied colours.
uniform int uUseImage;
// Answer how much of the pixel the picture covers, to clear what it replaces.
uniform bool uCover;
uniform vec2 uFrame;
uniform vec2 uOrigin;
uniform float uUp;

in vec2 vP;
in vec2 vTex;
flat in int vInst;

out vec4 outColor;

void loadInst(int iid, out vec4 rect, out vec4 radii, out vec4 color, out vec4 meta) {
  int col = (iid & 255) * 4;
  int row = iid >> 8;
  rect = uintBitsToFloat(texelFetch(uInstTex, ivec2(col, row), 0));
  radii = uintBitsToFloat(texelFetch(uInstTex, ivec2(col + 1, row), 0));
  color = uintBitsToFloat(texelFetch(uInstTex, ivec2(col + 2, row), 0));
  meta = uintBitsToFloat(texelFetch(uInstTex, ivec2(col + 3, row), 0));
}

vec4 unpackRGBA(uint packed) {
  return vec4(
    float(packed & 0xFFu),
    float((packed >> 8u) & 0xFFu),
    float((packed >> 16u) & 0xFFu),
    float((packed >> 24u) & 0xFFu)
  ) / 255.0;
}

float sdRoundRect(vec2 p, vec4 rect, vec4 radiiIn) {
  vec4 rad = abs(radiiIn);
  vec2 halfSize = rect.zw * 0.5;
  vec2 c = p - (rect.xy + halfSize);
  float r = c.x < 0.0
    ? (c.y < 0.0 ? rad.x : rad.w)
    : (c.y < 0.0 ? rad.y : rad.z);
  r = min(r, min(halfSize.x, halfSize.y));
  vec2 q = abs(c) - halfSize + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float rectCoverage(vec2 p, vec4 rect, vec4 radiiIn) {
  float d = sdRoundRect(p, rect, radiiIn);
  return clamp(0.5 - d, 0.0, 1.0);
}

vec4 premul(vec4 c) {
  return vec4(c.rgb * c.a, c.a);
}

vec4 sampleLinearGradient(vec2 p, vec4 grad, vec4 c1, vec4 c2, int iid, int stopCount) {
  vec2 a = grad.xy;
  vec2 b = grad.zw;
  vec2 ab = b - a;
  float denom = max(dot(ab, ab), 1e-6);
  float t = clamp(dot(p - a, ab) / denom, 0.0, 1.0);
  if (stopCount <= 0) {
    return mix(c1, c2, t);
  }
  vec4 prevC = c1;
  float prevAt = 0.0;
  for (int k = 0; k < 32; k++) {
    if (k >= stopCount) break;
    vec4 sr, srad, scol, sm;
    loadInst(iid + 2 + k, sr, srad, scol, sm);
    float at = srad.x;
    if (k == 0) {
      prevC = sr;
      prevAt = at;
      if (t <= at) return sr;
    } else {
      if (t <= at) {
        float u = (at > prevAt) ? clamp((t - prevAt) / (at - prevAt), 0.0, 1.0) : 1.0;
        return mix(prevC, sr, u);
      }
      prevC = sr;
      prevAt = at;
    }
  }
  return prevC;
}

vec4 sampleRadialGradient(vec2 p, vec4 grad, vec4 c1, vec4 c2) {
  float d = length(p - grad.xy);
  float r = max(grad.z, 1e-4);
  return mix(c1, c2, clamp(d / r, 0.0, 1.0));
}

float erfApprox(float x) {
  float s = sign(x);
  float a = abs(x);
  float t = 1.0 / (1.0 + 0.3275911 * a);
  float y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-a * a);
  return s * y;
}

float shadowBoxAlpha(vec2 p, vec4 rect, vec4 radiiIn, float sigma) {
  float d = sdRoundRect(p, rect, radiiIn);
  if (sigma <= 0.25) return clamp(0.5 - d, 0.0, 1.0);
  return clamp(0.5 - 0.5 * erfApprox(d / (sigma * 1.41421356)), 0.0, 1.0);
}

// ---- What clips a transformed instance: shapeFactors of the engine's own fragment shader ----

vec2 toShape(vec2 p, vec3 i0, vec3 i1, vec3 i2) {
  vec3 h = vec3(p, 1.0);
  float z = dot(i2, h);
  return vec2(dot(i0, h), dot(i1, h)) / (z > 0.0 ? z : 1.0);
}

float shapeCoverage(vec2 dp, int row) {
  vec4 rect, radii, m0, m1, m2, front, edge, rest;
  loadInst(row, rect, radii, m0, m1);
  loadInst(row + 1, m2, front, edge, rest);
  vec3 i0 = m0.xyz;
  vec3 i1 = vec3(m0.w, m1.y, m2.x);
  vec3 i2 = m2.yzw;
  float hz = dot(i2, vec3(dp, 1.0));
  if (hz <= 0.0) return 0.0;
  vec2 q = toShape(dp, i0, i1, i2);
  if (dot(front.xyz, vec3(q, 1.0)) <= 0.0) return 0.0;
  // How far a pixel reaches in the shape.
  vec4 j = vec4(i0.xy - q.x * i2.xy, i1.xy - q.y * i2.xy) / hz;
  vec2 fp = max(vec2(abs(j.x) + abs(j.y), abs(j.z) + abs(j.w)), vec2(1e-6));
  if (edge.w != 0.0) {
    // Two shapes that share an edge: each takes its own side, so that the seam is not seen.
    if ((dot(edge.xyz, vec3(dp, 1.0)) >= 0.0) != (edge.w > 0.0)) return 0.0;
    vec2 pad = abs(edge.w) == 1.0 ? vec2(2.0 * fp.x, 0.0) : vec2(0.0, 2.0 * fp.y);
    if (edge.w > 0.0) rect.xy -= pad;
    rect.zw += pad;
  }
  vec2 mid = q - rect.xy - rect.zw * 0.5;
  vec4 rad = abs(radii);
  float r = mid.x < 0.0 ? (mid.y < 0.0 ? rad.x : rad.w) : (mid.y < 0.0 ? rad.y : rad.z);
  if (r <= 0.0 && i0.y == 0.0 && i1.x == 0.0 && i2.x == 0.0 && i2.y == 0.0) {
    // A straight box: the part of the pixel that lies in it.
    vec2 lo = max(q - fp * 0.5, rect.xy);
    vec2 hi = min(q + fp * 0.5, rect.xy + rect.zw);
    vec2 part = clamp((hi - lo) / fp, 0.0, 1.0);
    return part.x * part.y;
  }
  float d = sdRoundRect(q, rect, radii);
  const float S = 0.0625;
  float dx = sdRoundRect(toShape(dp + vec2(S, 0.0), i0, i1, i2), rect, radii) - d;
  float dy = sdRoundRect(toShape(dp + vec2(0.0, S), i0, i1, i2), rect, radii) - d;
  return clamp(0.5 - d * S / max(length(vec2(dx, dy)), 1e-7), 0.0, 1.0);
}

/** Every rounded clip above the instance, each in three rows: a quick answer (unused here), then the shape. */
float analyticChain(vec2 dp, int first, int count) {
  float c = 1.0;
  for (int k = min(count, 8) - 1; k >= 0; k--) {
    c *= shapeCoverage(dp, first + 3 * k + 1);
    if (c <= 0.0) break;
  }
  return c;
}

/** Bytes lie in the first 48 of the 64 bytes of a row. */
uint maskByte(int first, int i) {
  int row = first + i / 48;
  int word = (i % 48) >> 2;
  uint bits = texelFetch(uInstTex, ivec2((row & 255) * 4 + (word >> 2), row >> 8), 0)[word & 3];
  return (bits >> uint(8 * (i & 3))) & 255u;
}

float maskCoverage(ivec2 at, int first, ivec2 size, bool sparse) {
  if (!sparse) return float(maskByte(first, at.y * size.x + at.x)) / 255.0;
  int wide = (size.x + 31) / 32;
  int blocks = wide * ((size.y + 31) / 32);
  int b = 4 * ((at.y / 32) * wide + at.x / 32);
  uint code = maskByte(first, b) | (maskByte(first, b + 1) << 8u) | (maskByte(first, b + 2) << 16u) | (maskByte(first, b + 3) << 24u);
  if (code < 2u) return float(code);
  return float(maskByte(first, 4 * blocks + (int(code) - 2) * 1024 + (at.y % 32) * 32 + at.x % 32)) / 255.0;
}

float projectedClip(int row) {
  vec4 rect, held, color, meta;
  loadInst(row, rect, held, color, meta);
  uint first = texelFetch(uInstTex, ivec2((row & 255) * 4 + 3, row >> 8), 0).z;
  if (first == 0u) return 1.0;
  vec2 at = floor(vec2(gl_FragCoord.x, uUp < 0.0 ? uFrame.y - gl_FragCoord.y : gl_FragCoord.y) + uOrigin);
  if (meta.y > 1.5) return analyticChain(at + 0.5, int(first) - 1, int(rect.x));
  vec2 inMask = at - rect.xy;
  if (any(lessThan(inMask, vec2(0.0))) || any(greaterThanEqual(inMask, rect.zw))) return 0.0;
  return maskCoverage(ivec2(inMask), int(first) - 1, ivec2(rect.zw), meta.y > 0.5);
}

void main() {
  vec4 rect, radii, color, meta;
  loadInst(vInst, rect, radii, color, meta);

  float kind = meta.x;
  float extra = meta.y;
  uint borderBits = floatBitsToUint(meta.z);
  uint clipBits = floatBitsToUint(meta.w);
  bool hasExt = (clipBits & 0x80000000u) != 0u;

  vec4 c = vec4(0.0);
  float opacity = 1.0;
  float covered = 0.0;

  if (hasExt) {
    vec4 er, erad, ecol, em;
    loadInst(vInst + 1, er, erad, ecol, em);
    opacity = floatBitsToUint(em.w) == 0u ? 1.0 : em.w;
  }

  if (kind < 0.5) {
    // KIND_FILL
    vec4 fillCol = color;
    vec4 bw = vec4(extra);
    vec4 bdCol = unpackRGBA(borderBits);
    bool hasBorder = borderBits != 0u && extra > 0.0;
    bool dashed = false;
    bool dotted = false;
    bool hasSides = false;
    int stopCount = 0;

    if (hasExt) {
      vec4 er, erad, ecol, em;
      loadInst(vInst + 1, er, erad, ecol, em);
      bw = er;
      int paint = int(em.y + 0.5);
      uint flags = floatBitsToUint(em.z);
      dashed = (flags & 1u) != 0u;
      hasSides = (flags & 4u) != 0u;
      dotted = (flags & 8u) != 0u;
      stopCount = int((flags >> 8u) & 0x3Fu);
      hasBorder = (borderBits != 0u || hasSides) && max(max(bw.x, bw.y), max(bw.z, bw.w)) > 0.0;

      if (paint == 1 || paint == 3) {
        fillCol = sampleLinearGradient(vP, erad, color, ecol, vInst, paint == 3 ? stopCount : 0);
      } else if (paint == 2 || paint == 4) {
        fillCol = sampleRadialGradient(vP, erad, color, ecol);
      }
    }

    float dOut = sdRoundRect(vP, rect, radii);
    float outerCov = clamp(0.5 - dOut, 0.0, 1.0);
    if (outerCov <= 0.001) discard;

    vec4 outC = premul(fillCol);
    if (hasBorder) {
      vec4 innerRect = vec4(rect.xy + vec2(bw.w, bw.x), max(vec2(0.0), rect.zw - vec2(bw.y + bw.w, bw.x + bw.z)));
      vec4 innerRad = max(vec4(0.0), abs(radii) - vec4(max(bw.x, bw.w), max(bw.x, bw.y), max(bw.z, bw.y), max(bw.z, bw.w)));
      float dIn = sdRoundRect(vP, innerRect, innerRad);
      float innerCov = clamp(0.5 - dIn, 0.0, 1.0);
      float ring = clamp(outerCov - innerCov, 0.0, 1.0);

      if (dashed || dotted) {
        float perim = vP.x - rect.x + vP.y - rect.y;
        float stride = max(4.0, (bw.x + bw.y + bw.z + bw.w) * 0.75);
        float pat = fract(perim / stride);
        ring *= dotted ? step(pat, 0.45) : step(pat, 0.62);
      }

      if (hasSides) {
        vec2 rel = vP - rect.xy;
        float dxL = rel.x / max(bw.w, 0.5);
        float dxR = (rect.z - rel.x) / max(bw.y, 0.5);
        float dyT = rel.y / max(bw.x, 0.5);
        float dyB = (rect.w - rel.y) / max(bw.z, 0.5);
        int side = 0;
        float best = dyT;
        if (dxR < best) { best = dxR; side = 1; }
        if (dyB < best) { best = dyB; side = 2; }
        if (dxL < best) { side = 3; }
        vec4 sr, srad, scol, sm;
        loadInst(vInst + 2 + stopCount + side, sr, srad, scol, sm);
        bdCol = scol;
      }

      vec4 bp = premul(bdCol);
      vec4 fp = premul(fillCol);
      outC = bp * ring + fp * innerCov;
    } else {
      outC *= outerCov;
    }
    c = outC;
  } else if (kind < 1.5) {
    // KIND_SHADOW
    float sigma = extra;
    bool inset = false;
    vec4 castRect = vec4(0.0);
    vec4 castRad = vec4(0.0);
    if (hasExt) {
      vec4 er, erad, ecol, em;
      loadInst(vInst + 1, er, erad, ecol, em);
      inset = em.y > 0.5;
      castRect = er;
      castRad = erad;
    }
    float a = 0.0;
    if (inset) {
      float inside = rectCoverage(vP, rect, radii);
      float hole = shadowBoxAlpha(vP, castRect, castRad, sigma);
      a = inside * (1.0 - hole);
    } else {
      a = shadowBoxAlpha(vP, rect, radii, sigma);
      if (castRect.z > 0.0 && castRect.w > 0.0) {
        a *= (1.0 - rectCoverage(vP, castRect, castRad));
      }
    }
    c = premul(vec4(color.rgb, color.a * a));
  } else if (kind < 2.5) {
    // KIND_MASK (R8 glyph atlas)
    vec2 uv = clamp((vP - rect.xy) / max(rect.zw, vec2(1e-4)), 0.0, 1.0);
    vec2 texP = (radii.xy + uv * radii.zw) / max(uMaskSize, vec2(1.0));
    float cov = texture(uMaskAtlas, texP).r;
    if (hasExt) {
      vec4 er, erad, ecol, em;
      loadInst(vInst + 1, er, erad, ecol, em);
      int paint = int(em.y + 0.5);
      if (paint == 1 || paint == 3) {
        int stopCount = int((floatBitsToUint(em.z) >> 8u) & 0x3Fu);
        color = sampleLinearGradient(vP, erad, color, ecol, vInst, paint == 3 ? stopCount : 0);
      }
    }
    c = premul(vec4(color.rgb, color.a * cov));
  } else if (kind < 3.5) {
    // KIND_COLOR (RGBA8 color glyph atlas)
    vec2 uv = clamp((vP - rect.xy) / max(rect.zw, vec2(1e-4)), 0.0, 1.0);
    vec2 texP = (radii.xy + uv * radii.zw) / max(uColorSize, vec2(1.0));
    vec4 tex = texture(uColorAtlas, texP);
    c = premul(tex) * color.a;
  } else if (kind > 5.5) {
    // KIND_IMAGE
    float cov = rectCoverage(vP, rect, radii);
    if (cov <= 0.001) discard;
    bool isTemplate = (borderBits & 2u) != 0u;
    bool isR8 = (borderBits & 4u) != 0u;
    vec4 sampleCol = uUseImage != 0 ? texture(uImageTex, vTex) : color;
    if (isR8) {
      c = premul(vec4(color.rgb, color.a * sampleCol.r * cov));
    } else if (isTemplate) {
      c = premul(vec4(color.rgb, color.a * sampleCol.a * cov));
    } else {
      c = (uUseImage == 2 ? sampleCol : premul(sampleCol)) * cov;
    }
    covered = cov;
  } else {
    discard;
  }

  // A transformed instance (0x40000000) has its clips in a row of their own, any other a chain of rounded boxes.
  uint clipRow = clipBits & 0x3FFFFFFFu;
  if ((clipBits & 0x40000000u) != 0u && clipRow != 0u) {
    float cf = projectedClip(int(clipRow));
    c *= cf;
    covered *= cf;
  } else if (clipRow != 0u) {
    int r = int(clipRow);
    for (int q = 0; q < 64; q++) {
      if (r <= 0) break;
      vec4 cr, crad, cc, cm;
      loadInst(r - 1, cr, crad, cc, cm);
      float cf = rectCoverage(vP, cr, crad);
      c *= cf;
      covered *= cf;
      if (max(c.a, covered) <= 0.001) discard;
      r = int(floatBitsToUint(cm.w) & 0x3FFFFFFFu);
    }
  }

  c *= opacity;
  if (uCover) {
    outColor = vec4(covered * opacity);
    return;
  }
  if (c.a <= 0.001 && max(c.r, max(c.g, c.b)) <= 0.001) discard;
  outColor = c;
}
`;

interface AtlasState {
  tex: WebGLTexture;
  w: number;
  h: number;
  bpp: 1 | 4;
  cpu: Uint8Array | null;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('WebGL2 createShader failed');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s) ?? 'unknown shader error';
    gl.deleteShader(s);
    throw new Error(`WebGL2 shader compile error: ${info}`);
  }
  return s;
}

function makeEmptyTexture(gl: WebGL2RenderingContext, isR8: boolean): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('WebGL2 createTexture failed');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (isR8) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0]));
  } else {
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 0]),
    );
  }
  return tex;
}

export class ZrowuiWebGL2Renderer implements ZrowuiRenderer {
  readonly backend = 'WebGL2' as const;
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private instTex: WebGLTexture;
  private instTexH = 0;
  private instUploadBuf = new Uint32Array(0);

  private maskAtlas: AtlasState;
  private colorAtlas: AtlasState;
  private images = new Map<number, { tex: WebGLTexture; w: number; h: number }>();
  private dummyImg: WebGLTexture;

  private uInstTex: WebGLUniformLocation | null;
  private uMaskAtlas: WebGLUniformLocation | null;
  private uColorAtlas: WebGLUniformLocation | null;
  private uImageTex: WebGLUniformLocation | null;
  private uFrame: WebGLUniformLocation | null;
  private uOrigin: WebGLUniformLocation | null;
  private uUp: WebGLUniformLocation | null;
  private uCover: WebGLUniformLocation | null;
  private uFirstInst: WebGLUniformLocation | null;
  private effects: EffectDrawer;
  private uMaskSize: WebGLUniformLocation | null;
  private uColorSize: WebGLUniformLocation | null;
  private uUseImage: WebGLUniformLocation | null;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL2 is unavailable in this browser.');
    }
    this.gl = gl;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram();
    if (!prog) throw new Error('WebGL2 createProgram failed');
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(`WebGL2 link error: ${gl.getProgramInfoLog(prog) ?? 'unknown'}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.prog = prog;

    const vao = gl.createVertexArray();
    if (!vao) throw new Error('WebGL2 createVertexArray failed');
    this.vao = vao;

    const instTex = gl.createTexture();
    if (!instTex) throw new Error('WebGL2 createTexture failed');
    this.instTex = instTex;
    gl.bindTexture(gl.TEXTURE_2D, instTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.maskAtlas = { tex: makeEmptyTexture(gl, true), w: 1, h: 1, bpp: 1, cpu: null };
    this.colorAtlas = { tex: makeEmptyTexture(gl, false), w: 1, h: 1, bpp: 4, cpu: null };
    this.dummyImg = makeEmptyTexture(gl, false);

    this.uInstTex = gl.getUniformLocation(prog, 'uInstTex');
    this.uMaskAtlas = gl.getUniformLocation(prog, 'uMaskAtlas');
    this.uColorAtlas = gl.getUniformLocation(prog, 'uColorAtlas');
    this.uImageTex = gl.getUniformLocation(prog, 'uImageTex');
    this.uFrame = gl.getUniformLocation(prog, 'uFrame');
    this.uOrigin = gl.getUniformLocation(prog, 'uOrigin');
    this.uUp = gl.getUniformLocation(prog, 'uUp');
    this.uCover = gl.getUniformLocation(prog, 'uCover');
    this.uFirstInst = gl.getUniformLocation(prog, 'uFirstInst');
    this.uMaskSize = gl.getUniformLocation(prog, 'uMaskSize');
    this.uColorSize = gl.getUniformLocation(prog, 'uColorSize');
    this.uUseImage = gl.getUniformLocation(prog, 'uUseImage');
    this.effects = new EffectDrawer(gl, this.dummyImg);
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
    const gl = this.gl;

    gl.bindTexture(gl.TEXTURE_2D, atlas.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    const isFullReset = x === 0 && y === 0 && pixels.byteLength === w * h * pxBytes && (atlas.cpu === null || (w >= atlas.w && h >= atlas.h));
    if (isFullReset) {
      atlas.w = w;
      atlas.h = h;
      atlas.cpu = new Uint8Array(pixels);
      if (isMask) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, atlas.cpu);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.cpu);
      }
      return;
    }

    const reqW = Math.max(atlas.w, x + w);
    const reqH = Math.max(atlas.h, y + h);
    if (!atlas.cpu || reqW > atlas.w || reqH > atlas.h) {
      const nextW = Math.max(reqW, atlas.w <= 1 ? 512 : atlas.w);
      const nextH = Math.max(reqH, atlas.h <= 1 ? 512 : atlas.h);
      const nextCpu = new Uint8Array(nextW * nextH * pxBytes);
      if (atlas.cpu) {
        const oldRow = atlas.w * pxBytes;
        const newRow = nextW * pxBytes;
        for (let r = 0; r < atlas.h; r++) {
          nextCpu.set(atlas.cpu.subarray(r * oldRow, r * oldRow + oldRow), r * newRow);
        }
      }
      atlas.w = nextW;
      atlas.h = nextH;
      atlas.cpu = nextCpu;
      if (isMask) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, nextW, nextH, 0, gl.RED, gl.UNSIGNED_BYTE, nextCpu);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, nextW, nextH, 0, gl.RGBA, gl.UNSIGNED_BYTE, nextCpu);
      }
    }

    // Copy subrect into CPU mirror and GPU texture.
    const rowBytes = w * pxBytes;
    const dstStride = atlas.w * pxBytes;
    for (let r = 0; r < h; r++) {
      const srcOff = r * rowBytes;
      if (srcOff + rowBytes <= pixels.byteLength) {
        atlas.cpu.set(pixels.subarray(srcOff, srcOff + rowBytes), (y + r) * dstStride + x * pxBytes);
      }
    }
    const view = pixels.subarray(0, Math.min(pixels.byteLength, rowBytes * h));
    if (isMask) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, view);
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, view);
    }
  }

  uploadImage(imgId: number, w: number, h: number, pixels: Uint8Array): void {
    if (w <= 0 || h <= 0 || pixels.byteLength < w * h * 4) return;
    const gl = this.gl;
    let entry = this.images.get(imgId);
    if (!entry) {
      entry = { tex: makeEmptyTexture(gl, false), w, h };
      this.images.set(imgId, entry);
    }
    entry.w = w;
    entry.h = h;
    gl.bindTexture(gl.TEXTURE_2D, entry.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      w,
      h,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels.subarray(0, w * h * 4),
    );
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
    this.clearCanvas([clearR * clearA, clearG * clearA, clearB * clearA, clearA], widthPx, heightPx);
    const batches = this.takeFrame(memoryBuffer, instPtr, instCount, batchPtr, batchCount);
    if (!batches) return;
    this.drawBatches(batches, 0, batchCount, widthPx, heightPx, 0, 0, -1, (image) => {
      const entry = this.images.get(image - 1) ?? this.images.get(image);
      return entry ? { tex: entry.tex, layer: false } : null;
    });
  }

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
    const colour: [number, number, number, number] = [clear[0] * clear[3], clear[1] * clear[3], clear[2] * clear[3], clear[3]];
    const batches = this.takeFrame(memoryBuffer, instPtr, instCount, batchPtr, batchCount);
    if (!fx || !batches || fx.steps.length === 0) {
      this.clearCanvas(colour, widthPx, heightPx);
      if (!batches) return;
      // Pictures without effects, or a plan the engine refused: the batches alone.
      const pad = fx?.pad ?? 0;
      this.drawBatches(batches, 0, batchCount, widthPx, heightPx, pad, pad, -1, (image) => {
        const entry = this.images.get(fx?.pictures[image - 1] ?? 0);
        return entry ? { tex: entry.tex, layer: false } : null;
      });
      return;
    }
    this.effects.run(fx, (id) => this.images.get(id)?.tex ?? null, colour, widthPx, heightPx, (first, end, w, h, x, y, pictures) =>
      this.drawBatches(batches, first, Math.min(end, batchCount), w, h, x, y, 1, (image) => pictures[image - 1] ?? null),
    );
  }

  compileShader(slot: number, source: string): string | null {
    return this.effects.compile(slot, source);
  }

  forgetShader(slot: number): void {
    this.effects.forget(slot);
  }

  private clearCanvas(colour: [number, number, number, number], widthPx: number, heightPx: number): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, widthPx, heightPx);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(...colour);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /** Uploads the instances of a frame and answers a view of its batches, null when there is nothing to draw. */
  private takeFrame(memoryBuffer: ArrayBuffer, instPtr: number, instCount: number, batchPtr: number, batchCount: number): DataView | null {
    const gl = this.gl;
    if (instCount <= 0 || batchCount <= 0) return null;
    const instBytes = instCount * INSTANCE_STRIDE_BYTES;
    const batchBytes = batchCount * BATCH_STRIDE_BYTES;
    if (instPtr + instBytes > memoryBuffer.byteLength || batchPtr + batchBytes > memoryBuffer.byteLength) return null;

    // 16 words per instance = 4 texels.
    const rowsNeeded = Math.max(1, Math.ceil(instCount / INST_PER_ROW));
    const totalWords = TEX_WIDTH * rowsNeeded * 4;
    if (this.instUploadBuf.length < totalWords) {
      this.instUploadBuf = new Uint32Array(totalWords);
    }
    // Always construct a fresh view against memoryBuffer to stay safe across memory.grow().
    this.instUploadBuf.set(new Uint32Array(memoryBuffer, instPtr, instCount * 16), 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.instTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    const slice = this.instUploadBuf.subarray(0, totalWords);
    if (rowsNeeded > this.instTexH) {
      this.instTexH = rowsNeeded;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32UI, TEX_WIDTH, rowsNeeded, 0, gl.RGBA_INTEGER, gl.UNSIGNED_INT, slice);
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TEX_WIDTH, rowsNeeded, gl.RGBA_INTEGER, gl.UNSIGNED_INT, slice);
    }
    return new DataView(memoryBuffer, batchPtr, batchBytes);
  }

  /**
   * Draws batches `first..end` into the bound framebuffer of `w` x `h`, whose corner stands at (`x`, `y`) of the frame.
   * `up` is -1 for the canvas of the page and 1 for a texture whose first row is the top one.
   */
  private drawBatches(
    dv: DataView,
    from: number,
    end: number,
    w: number,
    h: number,
    x: number,
    y: number,
    up: 1 | -1,
    picture: (image: number) => Picture | null,
  ): void {
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.SCISSOR_TEST);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.instTex);
    gl.uniform1i(this.uInstTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.maskAtlas.tex);
    gl.uniform1i(this.uMaskAtlas, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.colorAtlas.tex);
    gl.uniform1i(this.uColorAtlas, 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.dummyImg);
    gl.uniform1i(this.uImageTex, 3);

    gl.uniform2f(this.uFrame, w, h);
    gl.uniform2f(this.uOrigin, x, y);
    gl.uniform1f(this.uUp, up);
    gl.uniform1i(this.uCover, 0);
    gl.uniform2f(this.uMaskSize, this.maskAtlas.w, this.maskAtlas.h);
    gl.uniform2f(this.uColorSize, this.colorAtlas.w, this.colorAtlas.h);

    for (let b = from; b < end; b++) {
      const off = b * BATCH_STRIDE_BYTES;
      const first = dv.getUint32(off + 0, true);
      const count = dv.getUint32(off + 4, true);
      const left = Math.max(0, dv.getUint32(off + 8, true) - x);
      const top = Math.max(0, dv.getUint32(off + 12, true) - y);
      const right = Math.min(w, dv.getUint32(off + 8, true) + dv.getUint32(off + 16, true) - x);
      const bottom = Math.min(h, dv.getUint32(off + 12, true) + dv.getUint32(off + 20, true) - y);
      const pclass = dv.getUint32(off + 24, true);
      const image = dv.getUint32(off + 28, true);
      if (count === 0 || right <= left || bottom <= top) continue;
      gl.scissor(left, up < 0 ? h - bottom : top, right - left, bottom - top);

      const shown = image > 0 ? picture(image) : null;
      if (shown) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, shown.tex);
      }
      gl.uniform1i(this.uUseImage, shown ? (shown.layer ? 2 : 1) : 0);
      gl.uniform1i(this.uFirstInst, first);
      if (shown?.layer && (pclass & CLASS_REPLACE) !== 0) {
        // The layer holds what was under it already: take that away where it covers, then add the layer.
        gl.uniform1i(this.uCover, 1);
        gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.uniform1i(this.uCover, 0);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        continue;
      }
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }

    // A layer drawn here may be drawn into next: nothing stays bound to it.
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
  }

  reset(): void {
    this.effects.dispose();
    for (const entry of this.images.values()) this.gl.deleteTexture(entry.tex);
    this.images.clear();
  }

  dispose(): void {
    const gl = this.gl;
    this.reset();
    gl.deleteTexture(this.instTex);
    gl.deleteTexture(this.maskAtlas.tex);
    gl.deleteTexture(this.colorAtlas.tex);
    gl.deleteTexture(this.dummyImg);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.prog);
  }
}
