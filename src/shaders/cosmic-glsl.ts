// GLSL ES 3.00 WebGL2 fallback matching src/shaders/cosmic-wgsl.ts identically.

export const COSMIC_VERT_GLSL = `#version 300 es
precision highp float;
void main() {
  vec2 p[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  gl_Position = vec4(p[gl_VertexID], 0.0, 1.0);
}
`;

export const COSMIC_FRAG_GLSL = `#version 300 es
precision highp float;

uniform vec4 u0; // size.xy (CSS pts), dpr scale, time
uniform vec4 u1; // variant, reveal, recede, grain
uniform vec4 u2; // pointer.xy (CSS pts), presence, stir
uniform vec4 u3; // accent.rgb, accent_mix

out vec4 outColor;

float h21(vec2 p) {
  vec3 q = fract(vec3(p.x, p.y, p.x) * 0.1031);
  q += dot(q, q.yzx + vec3(33.33));
  return fract((q.x + q.y) * q.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
    mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.03 + vec2(7.1)) + 0.2 * vnoise(p * 4.1 + vec2(3.7));
}

int probeRow(int kind, int row) {
  if (kind == 0) {
    if (row == 0) return 0x010;
    if (row == 1) return 0x038;
    if (row == 2) return 0x07C;
    if (row == 3) return 0x1FE;
    if (row == 4) return 0x1D6;
    if (row == 5) return 0x0FE;
    if (row == 6) return 0x07C;
    if (row == 7) return 0x028;
    return 0x044;
  }
  if (row == 0) return 0x044;
  if (row == 1) return 0x028;
  if (row == 2) return 0x07C;
  if (row == 3) return 0x1FE;
  if (row == 4) return 0x1BA;
  if (row == 5) return 0x0FE;
  if (row == 6) return 0x054;
  if (row == 7) return 0x028;
  return 0x000;
}

vec3 sceneOrbital(vec2 id, vec2 sz, float t, float rv, vec2 handAt, vec2 handLean, float handOn, float handStir, vec3 accent) {
  float cell = 9.0;
  vec2 g = sz / cell;
  vec2 q = (id + 0.5) * cell / sz.y;
  float asp = sz.x / sz.y;
  float dith = (h21(id) - 0.5) * 0.10;

  vec3 top = vec3(0.016, 0.020, 0.052);
  vec3 mid = vec3(0.044, 0.056, 0.135);
  vec3 hor = vec3(0.115, 0.125, 0.255);
  float yy = clamp(q.y / 0.92 + dith * 0.8, 0.0, 1.0);
  vec3 c = mix(top, mid, smoothstep(0.0, 0.65, yy));
  c = mix(c, hor, pow(yy, 2.2) * 0.72);

  float nb = fbm(vec2(q.x * 1.1 + t * 0.008, q.y * 2.4 - q.x * 0.35 + 1.2));
  float nbMask = smoothstep(0.46, 0.78, nb + dith * 0.5) * (1.0 - smoothstep(0.15, 0.88, q.y));
  c = mix(c, vec3(0.22, 0.18, 0.42), nbMask * 0.38);

  float stHi = step(0.9918, h21(id + vec2(17.0, 3.0)));
  float stLo = step(0.985, h21(id + vec2(43.0, 11.0))) * 0.45;
  float tw = 0.58 + 0.42 * sin(t * (1.1 + h21(id + vec2(5.0)) * 1.8) + h21(id) * 42.0);
  vec3 starTint = mix(vec3(0.78, 0.86, 1.0), vec3(1.0, 0.84, 0.68), step(0.76, h21(id + vec2(7.0, 29.0))));
  c += starTint * (stHi + stLo) * tw * 0.88;

  vec2 pc = vec2(asp * 0.94, 1.78 + (1.0 - rv) * 0.42) - handLean * 0.012;
  float pr = 1.22;
  float dp = length(q - pc);
  float rimD = dp - pr + dith * 0.032;

  vec2 sunPos = vec2(asp * 0.66, 0.64) - handLean * 0.016;
  float sd = length(q - sunPos);
  float halo = exp(-max(sd - 0.04, 0.0) * 3.1);
  c += mix(vec3(0.96, 0.54, 0.36), accent, 0.5) * halo * 0.38 * smoothstep(-0.04, 0.14, rimD);

  float atmo = exp(-abs(rimD) * 14.0);
  float rimLit = exp(-abs(q.x - asp * 0.68) * 1.85);
  c += mix(vec3(0.36, 0.52, 0.92), vec3(0.98, 0.62, 0.42), rimLit) * atmo * 0.82 * smoothstep(-0.08, 0.02, rimD);

  if (rimD < 0.0) {
    float surfN = fbm(vec2(q.x * 4.5 + t * 0.010, q.y * 5.2 + 2.3));
    float rimBand = exp(rimD * 24.0);
    vec3 planet = mix(vec3(0.014, 0.018, 0.036), vec3(0.048, 0.056, 0.105), surfN * 0.85);
    planet = mix(planet, mix(vec3(0.42, 0.58, 0.96), accent, rimLit * 0.8), rimBand * (0.35 + 0.55 * rimLit));
    float beacon = step(0.992, h21(id * 1.3 + vec2(19.0))) * smoothstep(-0.04, -0.22, rimD);
    planet = mix(planet, vec3(1.0, 0.78, 0.46), beacon * (0.55 + 0.45 * sin(t * 1.2 + h21(id) * 20.0)));
    c = planet;
  }

  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float path = fract(0.28 + fk * 0.34 + t * (0.0085 + fk * 0.0028));
    float cx = floor(path * (g.x + 24.0)) - 12.0;
    if (id.x < cx || id.x >= cx + 9.0) continue;
    float arcY = 0.24 + fk * 0.14 + sin(path * 6.283185 + fk * 1.7) * 0.06 + (1.0 - rv) * 0.35;
    float cy = floor(arcY * sz.y / cell);
    float seen = handOn * exp(-pow((handAt.x / cell - cx - 4.5) / 28.0, 2.0));
    float bob = floor(sin(t * 2.2 + fk * 2.1) * 0.8 + seen * handStir * abs(sin(t * 6.0 + fk)) * 2.2);
    float lx = floor(id.x - cx);
    float ly = floor(id.y - (cy - bob));
    if (lx >= 0.0 && lx < 9.0 && ly >= 0.0 && ly < 9.0) {
      int ilx = int(lx);
      int ily = int(ly);
      int ex = ilx;
      if (ily == 4 && ilx > 1 && ilx < 7 && seen > 0.05) {
        int dir = handAt.x / cell - cx - 4.5 > 0.0 ? 1 : -1;
        ex = clamp(ilx - dir, 0, 8);
      }
      if (ily == 4 && (ex == 3 || ex == 5)) {
        float blink = step(0.06, fract(t * 0.24 + fk * 0.41));
        c = mix(vec3(0.08, 0.09, 0.14), vec3(1.0, 0.90, 0.62), blink);
        continue;
      }
      int bits = probeRow(k, ily);
      if (((bits >> (8 - ilx)) & 1) != 0) {
        vec3 tint = k == 0 ? vec3(0.90, 0.50, 0.38) : vec3(0.49, 0.65, 1.0);
        c = tint * (ily < 3 ? 1.06 : 0.84);
      }
    }
  }
  return c;
}

vec3 sceneNebula(vec2 id, vec2 sz, float t, vec2 handLean, vec3 accent) {
  float cell = 9.0;
  vec2 q = (id + 0.5) * cell / sz.y;
  float dith = (h21(id) - 0.5) * 0.09;
  vec2 shift = handLean * 0.035;

  vec2 p1 = vec2(q.x * 1.45 + t * 0.015, q.y * 1.45 - t * 0.008) - shift;
  float n1 = fbm(p1);
  float n2 = fbm(p1 * 1.9 + vec2(n1 * 1.6 + t * 0.012, -n1 * 1.1));
  float dust = clamp(n2 + dith, 0.0, 1.0);

  vec3 c0 = vec3(0.020, 0.024, 0.055);
  vec3 c1 = vec3(0.094, 0.082, 0.239);
  vec3 c2 = vec3(0.294, 0.239, 0.478);
  vec3 c3 = mix(vec3(0.878, 0.553, 0.388), accent, 0.35);

  vec3 c = mix(c0, c1, smoothstep(0.18, 0.48, dust));
  c = mix(c, c2, smoothstep(0.46, 0.72, dust));
  c = mix(c, c3, smoothstep(0.70, 0.94, dust) * 0.85);

  float cluster = smoothstep(0.45, 0.82, n1);
  float st = step(0.986 - cluster * 0.008, h21(id + vec2(13.0, 29.0)));
  float tw = 0.55 + 0.45 * sin(t * (1.4 + h21(id) * 2.2) + h21(id + vec2(3.0)) * 50.0);
  c += mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.76, 0.58), step(0.65, h21(id + vec2(9.0)))) * st * tw;

  float beacon = step(0.9965, h21(id + vec2(71.0, 5.0)));
  float pulse = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(t * 2.4 + h21(id) * 31.0), 3.0);
  c += vec3(1.0, 0.66, 0.48) * beacon * pulse * 1.15;
  return c;
}

vec3 sceneTelemetry(vec2 id, vec2 sz, float t, vec2 handLean, vec3 accent) {
  float cell = 9.0;
  vec2 q = (id + 0.5) * cell / sz.y;
  float asp = sz.x / sz.y;
  float dith = (h21(id) - 0.5) * 0.04;

  vec3 c = vec3(0.024, 0.028, 0.048);
  vec2 center = vec2(asp * 0.72, 0.52) - handLean * 0.015;
  float r = length(q - center);
  float ang = atan(q.y - center.y, q.x - center.x);
  float px = cell / sz.y;

  for (int i = 1; i <= 5; i++) {
    float fi = float(i);
    float rad = fi * 0.165;
    float ring = 1.0 - smoothstep(0.0, px * 0.95, abs(r - rad));
    c = mix(c, vec3(0.16, 0.21, 0.36), ring * 0.72);
    float sgn = (i % 2 == 0) ? -1.0 : 1.0;
    float nodeAng = t * (0.28 / fi + 0.05) * sgn + fi * 1.3;
    vec2 np = center + vec2(cos(nodeAng), sin(nodeAng)) * rad;
    float nd = length(q - np);
    vec3 nodeCol = (i % 2 == 1) ? accent : vec3(0.49, 0.65, 1.0);
    c += nodeCol * exp(-nd * 34.0) * 0.95;
  }

  float crossX = 1.0 - smoothstep(0.0, px * 0.7, abs(q.x - center.x));
  float crossY = 1.0 - smoothstep(0.0, px * 0.7, abs(q.y - center.y));
  float tickDash = step(0.5, fract(r * 22.0));
  c += vec3(0.10, 0.13, 0.22) * max(crossX, crossY) * tickDash * 0.45 * step(r, 0.92);

  float sweep = fract((ang - t * 0.12) / 6.283185 + 1.0);
  c += vec3(0.08, 0.13, 0.25) * smoothstep(0.94, 1.0, sweep) * step(r, 0.85) * 0.22;

  float st = step(0.9945, h21(id + vec2(23.0, 17.0)));
  float tw = 0.65 + 0.35 * sin(t * 1.1 + h21(id) * 37.0);
  c += vec3(0.68, 0.78, 0.98) * st * tw * 0.65 + dith * 0.08;
  return c;
}

void main() {
  vec2 sz = max(u0.xy, vec2(1.0));
  float scale = max(u0.z, 1.0);
  float t = u0.w;
  int variant = int(u1.x + 0.5);
  float rvLin = clamp(u1.y, 0.0, 1.0);
  float rv = 1.0 - pow(1.0 - rvLin, 3.0);
  float rec = clamp(u1.z, 0.0, 1.0);
  float grain = u1.w;

  // Flip Y to match top-left origin of WebGPU frag_coord and UI pointers.
  vec2 p = vec2(gl_FragCoord.x, sz.y * scale - gl_FragCoord.y) / scale;
  float handOn = u2.z * mix(1.0, 0.22, rec);
  float stirBoost = variant == 1 ? 1.45 : 1.0;
  float handStir = u2.w * stirBoost;
  vec2 handAt = u2.xy;
  vec2 handLean = (handAt / sz * 2.0 - 1.0) * handOn;
  vec3 accent = u3.xyz;

  float cell = 9.0;
  vec2 tileId = floor(p / cell);
  vec2 f = fract(p / cell) - 0.5;

  vec2 hv = (tileId + 0.5) * cell - handAt;
  float hd = length(hv);
  float near = handOn * exp(-(hd * hd) / (120.0 * 120.0));
  float wave = handOn * handStir * exp(-hd / 210.0) * sin(hd * 0.055 - t * 9.0);
  vec2 id = floor(tileId - hv / max(hd, 1.0) * (near * 2.4 + wave * 1.6) + 0.5);

  vec3 col;
  if (variant == 1) {
    col = sceneNebula(id, sz, t, handLean, accent);
  } else if (variant == 2) {
    col = sceneTelemetry(id, sz, t, handLean, accent);
  } else {
    col = sceneOrbital(id, sz, t, rv, handAt, handLean, handOn, handStir, accent);
  }

  float lift = clamp(near + 0.7 * wave, 0.0, 1.0);
  float cr = mix(0.20, 0.44, lift);
  vec2 b = abs(f) - mix(0.5, 0.455, lift) + cr;
  float d = length(max(b, vec2(0.0))) - cr;
  float tile = 1.0 - smoothstep(-0.10, 0.02, d);
  float spark = step(0.90, h21(tileId + vec2(3.0))) * near;
  vec3 beadTint = mix(vec3(0.90, 0.93, 1.0), accent, u3.w);
  col = mix(col, mix(col, beadTint, 0.48), clamp(0.42 * lift + 0.45 * spark, 0.0, 1.0));
  col *= mix(mix(0.86, 0.60, lift), 1.0 + 0.10 * lift, tile);
  col += (0.030 + 0.10 * lift) * smoothstep(0.1, -0.5, f.y) * tile * (0.3 + col);

  vec3 calm = variant == 1 ? vec3(0.045, 0.038, 0.088) : (variant == 2 ? vec3(0.025, 0.030, 0.052) : vec3(0.036, 0.044, 0.095));
  col = mix(col, calm, 0.42 * rec);

  vec2 uv = p / sz;
  float vig = 1.0 - 0.22 * smoothstep(0.45, 1.05, length((uv - 0.5) * vec2(1.0, 0.9)) * 1.25);
  col *= vig;
  col *= smoothstep(0.0, 0.35, rvLin);
  col += (h21(p * scale + vec2(fract(t))) - 0.5) * grain;

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
