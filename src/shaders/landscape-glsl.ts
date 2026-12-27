// The first run of zrow3 (`onboarding-scene.metal` in zrowui-blood), made quieter for a page with words on it: larger cells, no clouds, three
// hills, one robot and a friend. The hill in front has the colour of the page, so the picture ends where the page begins.

export const LANDSCAPE_FRAG_GLSL = `#version 300 es
precision highp float;

uniform vec4 u0; // size.xy (CSS px), device pixels to one CSS px, time
uniform vec4 u1; // time of day: 2 dusk, 3 night; reveal 0..1
uniform vec4 u2; // pointer.xy (CSS px), presence, stir

out vec4 outColor;

const float CELL = 10.0;
const vec3 PAGE = vec3(0.0275, 0.0353, 0.0706); // --bg-ground

float h21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 7.1) + 0.2 * vnoise(p * 4.1 + 3.7); }

const int ROBOTS[18] = int[18](
  0x010, 0x010, 0x07C, 0x0FE, 0x0FE, 0x0FE, 0x07C, 0x028, 0x06C,
  0x044, 0x028, 0x0FE, 0x0FE, 0x0FE, 0x0FE, 0x054, 0x054, 0x000
);

float ridge(float x, float k) { return fbm(vec2(x * (0.9 + 0.35 * k) + k * 11.3, k * 3.1)); }

// The upper edge of hill k, in heights of the box from its top, on the grid of the cells.
float edge(float x, float k, float h, float rv) {
  float y = 0.70 + k * 0.095 - 0.20 * (ridge(x, k) - 0.35) * (1.0 - k * 0.22) + (1.0 - rv) * (0.3 + 0.1 * k);
  return floor(y * h / CELL) * CELL / h;
}

void main() {
  vec2 sz = max(u0.xy, vec2(1.0));
  float scale = max(u0.z, 1.0);
  float t = u0.w;
  float night = clamp(u1.x - 2.0, 0.0, 1.0);
  float rv = 1.0 - pow(1.0 - clamp(u1.y, 0.0, 1.0), 3.0);
  vec2 p = vec2(gl_FragCoord.x, sz.y * scale - gl_FragCoord.y) / scale;

  vec2 tile = floor(p / CELL);
  vec2 f = fract(p / CELL) - 0.5;
  vec2 hv = (tile + 0.5) * CELL - u2.xy;
  float hd = length(hv);
  float near = u2.z * exp(-hd * hd / (110.0 * 110.0));
  float wave = u2.z * u2.w * exp(-hd / 200.0) * sin(hd * 0.055 - t * 9.0);
  vec2 id = floor(tile - hv / max(hd, 1.0) * (near * 2.0 + wave * 1.4) + 0.5);
  vec2 lean = (u2.xy / sz * 2.0 - 1.0) * u2.z;

  vec2 q = (id + 0.5) * CELL / sz.y;
  float asp = sz.x / sz.y;
  float dith = (h21(id) - 0.5) * 0.07;

  vec3 top = mix(vec3(0.085, 0.070, 0.200), vec3(0.018, 0.022, 0.050), night);
  vec3 mid = mix(vec3(0.330, 0.170, 0.360), vec3(0.040, 0.046, 0.110), night);
  vec3 low = mix(vec3(0.920, 0.440, 0.380), vec3(0.100, 0.110, 0.260), night);
  vec3 sun = mix(vec3(1.000, 0.660, 0.420), vec3(0.880, 0.900, 1.000), night);

  float y = clamp(q.y / 0.80 + dith, 0.0, 1.0);
  vec3 c = mix(top, mid, smoothstep(0.10, 0.72, y));
  c = mix(c, low, smoothstep(0.52, 1.05, y) * 0.9);

  // The sun goes down behind the hills, and the moon stands high. On a narrow screen the words reach further down, so the sun is lower.
  float narrow = asp > 1.0 ? 0.0 : 1.0;
  vec2 sc = vec2(asp * (asp > 1.0 ? 0.74 : 0.70), mix(0.60 + 0.12 * narrow, 0.26, smoothstep(0.35, 1.0, night)) + smoothstep(0.0, 0.35, night) * (1.0 - smoothstep(0.35, 0.36, night)) * 0.4 + (1.0 - rv) * 0.35) - lean * 0.012;
  float R = mix(0.150 - 0.045 * narrow, 0.050, step(0.355, night));
  float r = length(q - sc);
  c = mix(c, sun, exp(-max(r - R, 0.0) * 6.5) * mix(0.42, 0.14, night));
  if (r < R + dith * 0.08) c = mix(sun, low, smoothstep(-R, R, q.y - sc.y) * 0.45 * (1.0 - night));

  float star = step(0.9935, h21(id + 17.0)) * (1.0 - smoothstep(0.30, 0.62, q.y)) * step(R + 0.02, r);
  c += star * (0.25 + 0.5 * night) * (0.6 + 0.4 * sin(t * 1.3 + h21(id) * 40.0));

  float flat_ = 0.0;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float line = edge(q.x, fk, sz.y, rv);
    if (q.y < line) continue;
    vec3 far = mix(vec3(0.400, 0.190, 0.330), vec3(0.055, 0.062, 0.140), night);
    vec3 hc = mix(far, PAGE, fk * 0.5);
    float lip = step(q.y, line + 1.5 * CELL / sz.y) * (k == 2 ? 0.55 : 1.0);
    hc = mix(hc, sun, lip * exp(-abs(q.x - sc.x) * 2.4) * mix(0.55, 0.22, night));
    c = hc * (k == 2 ? 1.0 : 1.0 + (h21(id + fk * 31.0) - 0.5) * 0.07);
    flat_ = k == 2 && lip == 0.0 ? 1.0 : 0.0;
  }

  // Two robots on their evening walk along the hill in front. They look at the hand and jump when it comes by.
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float path = fract(0.62 - 0.30 * narrow + fk * (0.10 + 0.24 * narrow) + t * 0.0045 * (1.0 + 0.25 * fk));
    float cx = floor(path * (sz.x / CELL + 24.0)) - 12.0;
    if (id.x < cx || id.x >= cx + 9.0) continue;
    float ground = floor(edge((cx + 5.0) * CELL / sz.y, 2.0, sz.y, rv) * sz.y / CELL);
    float away = u2.x / CELL - cx - 4.5;
    float seen = u2.z * exp(-away * away / 600.0);
    float hop = step(0.0, sin(t * 4.0 + fk * 2.0)) + floor(4.0 * seen * u2.w * abs(sin(t * 7.0 + fk)));
    vec2 lc = floor(id - vec2(cx, ground - 9.0 - hop + 1.0));
    if (lc.y < 0.0 || lc.y >= 9.0) continue;
    int row = int(lc.y);
    float ex = lc.x - (seen > 0.05 ? sign(away) : 0.0);
    bool eye = row == (k == 0 ? 4 : 3) && (ex == 3.0 || ex == 5.0);
    if (((ROBOTS[k * 9 + row] >> (8 - int(lc.x))) & 1) == 0) continue;
    vec3 tint = k == 0 ? vec3(0.98, 0.56, 0.35) : vec3(0.45, 0.78, 0.66);
    c = tint * mix(0.86, 0.70, night) * (row < 3 ? 1.06 : 0.92);
    if (eye) c = mix(vec3(0.10, 0.09, 0.13), vec3(1.0, 0.92, 0.62), night * step(0.06, fract(t * 0.21 + fk * 0.37)));
    flat_ = 0.0;
  }

  // A cell is a small tile with a soft corner. Under the hand it is a lit bead.
  float lift = clamp(near + 0.7 * wave, 0.0, 1.0);
  float cr = mix(0.18, 0.44, lift);
  float d = length(max(abs(f) - mix(0.5, 0.455, lift) + cr, 0.0)) - cr;
  float body = 1.0 - smoothstep(-0.10, 0.02, d);
  c = mix(c, mix(c, sun, 0.45), 0.36 * lift);
  c *= mix(mix(0.93, 0.62, lift), 1.0 + 0.08 * lift, body);
  c = mix(c, PAGE, flat_ * (1.0 - lift));

  c = mix(PAGE, c, smoothstep(0.0, 0.35, u1.y));
  c += (h21(p * scale + fract(t)) - 0.5) * 0.012 * (1.0 - flat_);
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
