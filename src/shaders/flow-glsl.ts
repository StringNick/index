// GLSL ES 3.00 sources for the `flow` variant: stable-fluids smoke (advect, splat, vorticity
// confinement, pressure projection) on half-float targets, plus additive neon ribbons.
// Velocity is stored in "height units per second" (P = uv * (aspect, 1)); finite differences use texels.

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

export const FLOW_QUAD_VS = `${HEAD}
out vec2 vUv;
void main() {
  vec2 p[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  vec2 q = p[gl_VertexID];
  vUv = q * 0.5 + 0.5;
  gl_Position = vec4(q, 0.0, 1.0);
}
`;

export const FLOW_ADVECT_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uVel;
uniform sampler2D uSrc;
uniform float uDt;
uniform float uDecay;
uniform vec2 uAsp;
void main() {
  vec2 v = texture(uVel, vUv).xy;
  vec2 back = vUv - v * uDt / uAsp;
  o = texture(uSrc, back) * uDecay;
}
`;

export const FLOW_SPLAT_VEL_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uSrc;
uniform int uCount;
uniform vec4 uPos[24];
uniform vec4 uVec[24];
uniform float uRad;
uniform vec2 uAsp;
uniform float uDt;
void main() {
  vec2 P = vUv * uAsp;
  vec2 acc = texture(uSrc, vUv).xy;
  float k = clamp(uDt * 12.0, 0.0, 1.0);
  for (int i = 0; i < 24; i++) {
    if (i >= uCount) break;
    vec2 d = P - uPos[i].xy;
    float w = exp(-dot(d, d) / (uRad * uRad)) * uPos[i].z;
    acc += uVec[i].xy * w * k;
  }
  float L = length(acc);
  if (L > 2.0) acc *= 2.0 / L;
  o = vec4(acc, 0.0, 1.0);
}
`;

// Dye: rgb = colour * density, a = density. Display recovers the colour as rgb / a.
export const FLOW_SPLAT_DYE_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uSrc;
uniform int uCount;
uniform vec4 uPos[24];
uniform vec4 uCol[24];
uniform float uRad;
uniform vec2 uAsp;
uniform float uDt;
void main() {
  vec2 P = vUv * uAsp;
  vec4 acc = texture(uSrc, vUv);
  for (int i = 0; i < 24; i++) {
    if (i >= uCount) break;
    vec2 d = P - uPos[i].xy;
    float w = exp(-dot(d, d) / (uRad * uRad)) * uPos[i].z * uDt * 0.4;
    acc.rgb += uCol[i].rgb * w;
    acc.a += w;
  }
  o = min(acc, vec4(4.0));
}
`;

export const FLOW_CURL_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).y;
  float R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).y;
  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uVel, vUv + vec2(0.0, uTexel.y)).x;
  o = vec4(0.5 * ((R - L) - (T - B)), 0.0, 0.0, 1.0);
}
`;

export const FLOW_VORT_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uVel;
uniform sampler2D uCurl;
uniform vec2 uTexel;
uniform float uEps;
uniform float uDt;
void main() {
  float cC = texture(uCurl, vUv).x;
  float cL = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x;
  float cR = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
  float cB = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x;
  float cT = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;
  vec2 N = vec2(abs(cR) - abs(cL), abs(cT) - abs(cB));
  N /= length(N) + 1e-4;
  vec2 f = uEps * vec2(N.y, -N.x) * cC;
  o = vec4(texture(uVel, vUv).xy + f * uDt, 0.0, 1.0);
}
`;

export const FLOW_DIV_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float L = texture(uVel, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uVel, vUv - vec2(0.0, uTexel.y)).y;
  float T = texture(uVel, vUv + vec2(0.0, uTexel.y)).y;
  o = vec4(0.5 * ((R - L) + (T - B)), 0.0, 0.0, 1.0);
}
`;

export const FLOW_JACOBI_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uPress;
uniform sampler2D uDiv;
uniform vec2 uTexel;
void main() {
  float L = texture(uPress, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPress, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uPress, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uPress, vUv + vec2(0.0, uTexel.y)).x;
  float d = texture(uDiv, vUv).x;
  o = vec4((L + R + B + T - d) * 0.25, 0.0, 0.0, 1.0);
}
`;

export const FLOW_GRAD_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uPress;
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float L = texture(uPress, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPress, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uPress, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uPress, vUv + vec2(0.0, uTexel.y)).x;
  vec2 v = texture(uVel, vUv).xy - 0.5 * vec2(R - L, T - B);
  o = vec4(v, 0.0, 1.0);
}
`;

// Smoke: dark ink on #070912. Shading from the density gradient gives the marbled, curled look.
// Peak brightness stays low so white text keeps well over 4.5:1; only the ribbons are bright.
export const FLOW_DISPLAY_FS = `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uDye;
uniform vec2 uTexel;
uniform float uIntensity;
void main() {
  vec4 c = texture(uDye, vUv);
  float dl = texture(uDye, vUv - vec2(uTexel.x, 0.0)).a;
  float dr = texture(uDye, vUv + vec2(uTexel.x, 0.0)).a;
  float db = texture(uDye, vUv - vec2(0.0, uTexel.y)).a;
  float dtp = texture(uDye, vUv + vec2(0.0, uTexel.y)).a;
  vec2 g = vec2(dr - dl, dtp - db);
  vec3 n = normalize(vec3(-g * 7.0, 1.0));
  float lit = clamp(dot(n, normalize(vec3(-0.35, 0.55, 0.75))) / 0.7547, 0.0, 1.8);
  float dens = max(c.a, 0.0);
  vec3 ink = min(c.rgb / max(dens, 1e-3), vec3(1.0));
  float lum = dot(ink, vec3(0.3, 0.59, 0.11));
  ink = clamp(mix(vec3(lum), ink, 1.7), 0.0, 1.0);
  float amt = 1.0 - exp(-dens * 1.4);
  ink = mix(vec3(0.62, 0.46, 0.5), ink, 0.62);
  vec3 smoke = ink * amt * 0.95 * lit * lit * uIntensity;
  // Soft ceiling per channel, lower on the left where the words are: white text keeps well above 4.5:1.
  float top = mix(0.17, 0.4, smoothstep(0.3, 0.75, vUv.x));
  smoke = top * (1.0 - exp(-smoke / top));
  vec2 q = (vUv - 0.5) * vec2(1.0, 0.8);
  vec3 base = vec3(0.027, 0.035, 0.071);
  vec3 col = base * (1.0 - 0.25 * smoothstep(0.35, 0.9, length(q))) + smoke;
  o = vec4(col, 1.0);
}
`;

export const FLOW_RIBBON_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec4 aCol;
layout(location = 2) in vec2 aD;
uniform vec2 uCss;
out vec4 vCol;
out vec2 vD;
void main() {
  vec2 c = aPos / uCss * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  // The words stand on the left, on a phone everywhere: the light is lower behind them.
  float calm = uCss.x > 760.0 ? mix(0.4, 1.0, smoothstep(0.3, 0.52, aPos.x / uCss.x)) : 0.55;
  vCol = vec4(aCol.rgb, aCol.a * calm);
  vD = aD;
}
`;

// Profile across the ribbon in css px: white-hot core, coloured body, soft halo. The brightest wins (MAX blend).
export const FLOW_RIBBON_FS = `#version 300 es
precision highp float;
in vec4 vCol;
in vec2 vD;
out vec4 o;
uniform float uIntensity;
void main() {
  // Across the ribbon, and past its end: together they round the head.
  float d2 = dot(vD, vD);
  float core = exp(-d2 / (1.6 * 1.6));
  float body = exp(-d2 / (4.5 * 4.5));
  float halo = exp(-d2 / (17.0 * 17.0));
  vec3 c = mix(vCol.rgb, vec3(1.0), core * 0.8);
  float I = (core * 1.25 + body * 0.75 + halo * 0.5) * vCol.a * uIntensity;
  // The ground is under the light, not replaced by it.
  o = vec4(c * I + vec3(0.027, 0.035, 0.071) * min(1.0, I * 4.0), 1.0);
}
`;
