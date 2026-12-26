// WGSL WebGPU cosmic pixel-tile shaders.
// Derived from zrow3/vendor/zrowui/pkg/gpu_metal/c/shaders/builtin_effects/onboarding-scene.metal
// with three distinct switchable cosmic scenes: orbital (0), nebula (1), telemetry (2).

export const COSMIC_WGSL = /* wgsl */ `
struct SceneUniforms {
  u0: vec4<f32>, // size.xy (CSS pts), dpr scale, time (seconds)
  u1: vec4<f32>, // variant (0=orbital,1=nebula,2=telemetry), reveal (0..1), recede (0..1), grain
  u2: vec4<f32>, // pointer.xy (CSS pts), presence (0..1), stir (0..1)
  u3: vec4<f32>, // accent.rgb, accent_mix
};

@group(0) @binding(0) var<uniform> uni: SceneUniforms;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> VsOut {
  var p = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(3.0, -1.0),
    vec2<f32>(-1.0, 3.0)
  );
  var out: VsOut;
  out.pos = vec4<f32>(p[vid], 0.0, 1.0);
  return out;
}

fn h21(p: vec2<f32>) -> f32 {
  var q = fract(vec3<f32>(p.x, p.y, p.x) * 0.1031);
  q += dot(q, q.yzx + vec3<f32>(33.33));
  return fract((q.x + q.y) * q.z);
}

fn vnoise(p: vec2<f32>) -> f32 {
  let i = floor(p);
  var f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  let a = h21(i);
  let b = h21(i + vec2<f32>(1.0, 0.0));
  let c = h21(i + vec2<f32>(0.0, 1.0));
  let d = h21(i + vec2<f32>(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

fn fbm(p: vec2<f32>) -> f32 {
  return 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.03 + vec2<f32>(7.1)) + 0.2 * vnoise(p * 4.1 + vec2<f32>(3.7));
}

fn probe_row(kind: u32, row: u32) -> u32 {
  if (kind == 0u) {
    switch row {
      case 0u: { return 0x010u; }
      case 1u: { return 0x038u; }
      case 2u: { return 0x07Cu; }
      case 3u: { return 0x1FEu; }
      case 4u: { return 0x1D6u; }
      case 5u: { return 0x0FEu; }
      case 6u: { return 0x07Cu; }
      case 7u: { return 0x028u; }
      default: { return 0x044u; }
    }
  }
  switch row {
    case 0u: { return 0x044u; }
    case 1u: { return 0x028u; }
    case 2u: { return 0x07Cu; }
    case 3u: { return 0x1FEu; }
    case 4u: { return 0x1BAu; }
    case 5u: { return 0x0FEu; }
    case 6u: { return 0x054u; }
    case 7u: { return 0x028u; }
    default: { return 0x000u; }
  }
}

fn scene_orbital(
  id: vec2<f32>,
  sz: vec2<f32>,
  t: f32,
  rv: f32,
  hand_at: vec2<f32>,
  hand_lean: vec2<f32>,
  hand_on: f32,
  hand_stir: f32,
  accent: vec3<f32>
) -> vec3<f32> {
  let cell = 9.0;
  let g = sz / cell;
  let q = (id + 0.5) * cell / sz.y;
  let asp = sz.x / sz.y;
  let dith = (h21(id) - 0.5) * 0.10;

  let top = vec3<f32>(0.016, 0.020, 0.052);
  let mid = vec3<f32>(0.044, 0.056, 0.135);
  let hor = vec3<f32>(0.115, 0.125, 0.255);
  let yy = clamp(q.y / 0.92 + dith * 0.8, 0.0, 1.0);
  var c = mix(top, mid, smoothstep(0.0, 0.65, yy));
  c = mix(c, hor, pow(yy, 2.2) * 0.72);

  // Subtle drifting nebula band across upper sky
  let nb = fbm(vec2<f32>(q.x * 1.1 + t * 0.008, q.y * 2.4 - q.x * 0.35 + 1.2));
  let nb_mask = smoothstep(0.46, 0.78, nb + dith * 0.5) * (1.0 - smoothstep(0.15, 0.88, q.y));
  c = mix(c, vec3<f32>(0.22, 0.18, 0.42), nb_mask * 0.38);

  // Multi-depth starfield locked to tile ids
  let st_hi = step(0.9918, h21(id + vec2<f32>(17.0, 3.0)));
  let st_lo = step(0.985, h21(id + vec2<f32>(43.0, 11.0))) * 0.45;
  let tw = 0.58 + 0.42 * sin(t * (1.1 + h21(id + vec2<f32>(5.0)) * 1.8) + h21(id) * 42.0);
  let star_tint = mix(vec3<f32>(0.78, 0.86, 1.0), vec3<f32>(1.0, 0.84, 0.68), step(0.76, h21(id + vec2<f32>(7.0, 29.0))));
  c += star_tint * (st_hi + st_lo) * tw * 0.88;

  // Curving planetary limb anchored bottom-right
  let pc = vec2<f32>(asp * 0.94, 1.78 + (1.0 - rv) * 0.42) - hand_lean * 0.012;
  let pr = 1.22;
  let dp = length(q - pc);
  let rim_d = dp - pr + dith * 0.032;

  // Warm solar terminator glow behind the limb
  let sun_pos = vec2<f32>(asp * 0.66, 0.64) - hand_lean * 0.016;
  let sd = length(q - sun_pos);
  let halo = exp(-max(sd - 0.04, 0.0) * 3.1);
  c += mix(vec3<f32>(0.96, 0.54, 0.36), accent, 0.5) * halo * 0.38 * smoothstep(-0.04, 0.14, rim_d);

  // Crisp atmospheric rim hugging planet
  let atmo = exp(-abs(rim_d) * 14.0);
  let rim_lit = exp(-abs(q.x - asp * 0.68) * 1.85);
  c += mix(vec3<f32>(0.36, 0.52, 0.92), vec3<f32>(0.98, 0.62, 0.42), rim_lit) * atmo * 0.82 * smoothstep(-0.08, 0.02, rim_d);

  if (rim_d < 0.0) {
    let surf_n = fbm(vec2<f32>(q.x * 4.5 + t * 0.010, q.y * 5.2 + 2.3));
    let rim_band = exp(rim_d * 24.0);
    var planet = mix(vec3<f32>(0.014, 0.018, 0.036), vec3<f32>(0.048, 0.056, 0.105), surf_n * 0.85);
    planet = mix(planet, mix(vec3<f32>(0.42, 0.58, 0.96), accent, rim_lit * 0.8), rim_band * (0.35 + 0.55 * rim_lit));
    // Sparse orbital city/beacon lights on the dark side
    let beacon = step(0.992, h21(id * 1.3 + vec2<f32>(19.0))) * smoothstep(-0.04, -0.22, rim_d);
    planet = mix(planet, vec3<f32>(1.0, 0.78, 0.46), beacon * (0.55 + 0.45 * sin(t * 1.2 + h21(id) * 20.0)));
    c = planet;
  }

  // Two 9x9 bitmask orbital probes drifting along arcs above the limb
  for (var k: u32 = 0u; k < 2u; k = k + 1u) {
    let fk = f32(k);
    let path = fract(0.28 + fk * 0.34 + t * (0.0085 + fk * 0.0028));
    let cx = floor(path * (g.x + 24.0)) - 12.0;
    if (id.x < cx || id.x >= cx + 9.0) { continue; }
    let arc_y = 0.24 + fk * 0.14 + sin(path * 6.283185 + fk * 1.7) * 0.06 + (1.0 - rv) * 0.35;
    let cy = floor(arc_y * sz.y / cell);
    let seen = hand_on * exp(-pow((hand_at.x / cell - cx - 4.5) / 28.0, 2.0));
    let bob = floor(sin(t * 2.2 + fk * 2.1) * 0.8 + seen * hand_stir * abs(sin(t * 6.0 + fk)) * 2.2);
    let lx = floor(id.x - cx);
    let ly = floor(id.y - (cy - bob));
    if (lx >= 0.0 && lx < 9.0 && ly >= 0.0 && ly < 9.0) {
      let ilx = i32(lx);
      let ily = i32(ly);
      var ex = ilx;
      if (ily == 4 && ilx > 1 && ilx < 7 && seen > 0.05) {
        let dir = i32(sign(hand_at.x / cell - cx - 4.5));
        ex = clamp(ilx - dir, 0, 8);
      }
      if (ily == 4 && (ex == 3 || ex == 5)) {
        let blink = step(0.06, fract(t * 0.24 + fk * 0.41));
        c = mix(vec3<f32>(0.08, 0.09, 0.14), vec3<f32>(1.0, 0.90, 0.62), blink);
        continue;
      }
      let bits = probe_row(k, u32(ily));
      if (((bits >> u32(8 - ilx)) & 1u) != 0u) {
        let tint = select(vec3<f32>(0.49, 0.65, 1.0), vec3<f32>(0.90, 0.50, 0.38), k == 0u);
        c = tint * select(0.84, 1.06, ily < 3);
      }
    }
  }

  return c;
}

fn scene_nebula(
  id: vec2<f32>,
  sz: vec2<f32>,
  t: f32,
  hand_lean: vec2<f32>,
  accent: vec3<f32>
) -> vec3<f32> {
  let cell = 9.0;
  let q = (id + 0.5) * cell / sz.y;
  let dith = (h21(id) - 0.5) * 0.09;
  let shift = hand_lean * 0.035;

  let p1 = vec2<f32>(q.x * 1.45 + t * 0.015, q.y * 1.45 - t * 0.008) - shift;
  let n1 = fbm(p1);
  let n2 = fbm(p1 * 1.9 + vec2<f32>(n1 * 1.6 + t * 0.012, -n1 * 1.1));
  let dust = clamp(n2 + dith, 0.0, 1.0);

  let c0 = vec3<f32>(0.020, 0.024, 0.055);
  let c1 = vec3<f32>(0.094, 0.082, 0.239);
  let c2 = vec3<f32>(0.294, 0.239, 0.478);
  let c3 = mix(vec3<f32>(0.878, 0.553, 0.388), accent, 0.35);

  var c = mix(c0, c1, smoothstep(0.18, 0.48, dust));
  c = mix(c, c2, smoothstep(0.46, 0.72, dust));
  c = mix(c, c3, smoothstep(0.70, 0.94, dust) * 0.85);

  // Dense star clusters + warm pulsing beacons
  let cluster = smoothstep(0.45, 0.82, n1);
  let st = step(0.986 - cluster * 0.008, h21(id + vec2<f32>(13.0, 29.0)));
  let tw = 0.55 + 0.45 * sin(t * (1.4 + h21(id) * 2.2) + h21(id + vec2<f32>(3.0)) * 50.0);
  c += mix(vec3<f32>(0.82, 0.88, 1.0), vec3<f32>(1.0, 0.76, 0.58), step(0.65, h21(id + vec2<f32>(9.0)))) * st * tw;

  let beacon = step(0.9965, h21(id + vec2<f32>(71.0, 5.0)));
  let pulse = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(t * 2.4 + h21(id) * 31.0), 3.0);
  c += vec3<f32>(1.0, 0.66, 0.48) * beacon * pulse * 1.15;

  return c;
}

fn scene_telemetry(
  id: vec2<f32>,
  sz: vec2<f32>,
  t: f32,
  hand_lean: vec2<f32>,
  accent: vec3<f32>
) -> vec3<f32> {
  let cell = 9.0;
  let q = (id + 0.5) * cell / sz.y;
  let asp = sz.x / sz.y;
  let dith = (h21(id) - 0.5) * 0.04;

  var c = vec3<f32>(0.024, 0.028, 0.048);
  let center = vec2<f32>(asp * 0.72, 0.52) - hand_lean * 0.015;
  let r = length(q - center);
  let ang = atan2(q.y - center.y, q.x - center.x);

  // Concentric orbital rings quantized to tiles
  let px = cell / sz.y;
  for (var i: u32 = 1u; i <= 5u; i = i + 1u) {
    let rad = f32(i) * 0.165;
    let ring = 1.0 - smoothstep(0.0, px * 0.95, abs(r - rad));
    c = mix(c, vec3<f32>(0.16, 0.21, 0.36), ring * 0.72);
    // Moving orbital marker node per ring
    let node_ang = t * (0.28 / f32(i) + 0.05) * select(1.0, -1.0, (i % 2u) == 0u) + f32(i) * 1.3;
    let np = center + vec2<f32>(cos(node_ang), sin(node_ang)) * rad;
    let nd = length(q - np);
    let node_col = select(vec3<f32>(0.49, 0.65, 1.0), accent, (i % 2u) == 1u);
    c += node_col * exp(-nd * 34.0) * 0.95;
  }

  // Subtle vernier crosshair ticks along outer axes
  let cross_x = 1.0 - smoothstep(0.0, px * 0.7, abs(q.x - center.x));
  let cross_y = 1.0 - smoothstep(0.0, px * 0.7, abs(q.y - center.y));
  let tick_dash = step(0.5, fract(r * 22.0));
  c += vec3<f32>(0.10, 0.13, 0.22) * max(cross_x, cross_y) * tick_dash * 0.45 * step(r, 0.92);

  // Faint radial scan sweep
  let sweep = fract((ang - t * 0.12) / 6.283185 + 1.0);
  c += vec3<f32>(0.08, 0.13, 0.25) * smoothstep(0.94, 1.0, sweep) * step(r, 0.85) * 0.22;

  // Sparse crisp star coordinates
  let st = step(0.9945, h21(id + vec2<f32>(23.0, 17.0)));
  let tw = 0.65 + 0.35 * sin(t * 1.1 + h21(id) * 37.0);
  c += vec3<f32>(0.68, 0.78, 0.98) * st * tw * 0.65 + dith * 0.08;

  return c;
}

@fragment
fn fs_main(@builtin(position) pos: vec4<f32>) -> @location(0) vec4<f32> {
  let sz = max(uni.u0.xy, vec2<f32>(1.0));
  let scale = max(uni.u0.z, 1.0);
  let t = uni.u0.w;
  let variant = i32(uni.u1.x + 0.5);
  let rv_lin = clamp(uni.u1.y, 0.0, 1.0);
  let rv = 1.0 - pow(1.0 - rv_lin, 3.0);
  let rec = clamp(uni.u1.z, 0.0, 1.0);
  let grain = uni.u1.w;

  let p = pos.xy / scale;
  let hand_on = uni.u2.z * mix(1.0, 0.22, rec);
  let stir_boost = select(1.0, 1.45, variant == 1);
  let hand_stir = uni.u2.w * stir_boost;
  let hand_at = uni.u2.xy;
  let hand_lean = (hand_at / sz * 2.0 - 1.0) * hand_on;
  let accent = uni.u3.xyz;

  let cell = 9.0;
  let tile_id = floor(p / cell);
  let f = fract(p / cell) - 0.5;

  let hv = (tile_id + 0.5) * cell - hand_at;
  let hd = length(hv);
  let near = hand_on * exp(-(hd * hd) / (120.0 * 120.0));
  let wave = hand_on * hand_stir * exp(-hd / 210.0) * sin(hd * 0.055 - t * 9.0);
  let id = floor(tile_id - hv / max(hd, 1.0) * (near * 2.4 + wave * 1.6) + 0.5);

  var col: vec3<f32>;
  if (variant == 1) {
    col = scene_nebula(id, sz, t, hand_lean, accent);
  } else if (variant == 2) {
    col = scene_telemetry(id, sz, t, hand_lean, accent);
  } else {
    col = scene_orbital(id, sz, t, rv, hand_at, hand_lean, hand_on, hand_stir, accent);
  }

  // Tactile rounded-rect tile SDF + mortar darkening + top-lip bevel + hover sparkle beads
  let lift = clamp(near + 0.7 * wave, 0.0, 1.0);
  let cr = mix(0.20, 0.44, lift);
  let b = abs(f) - mix(0.5, 0.455, lift) + cr;
  let d = length(max(b, vec2<f32>(0.0))) - cr;
  let tile = 1.0 - smoothstep(-0.10, 0.02, d);
  let spark = step(0.90, h21(tile_id + vec2<f32>(3.0))) * near;
  let bead_tint = mix(vec3<f32>(0.90, 0.93, 1.0), accent, uni.u3.w);
  col = mix(col, mix(col, bead_tint, 0.48), clamp(0.42 * lift + 0.45 * spark, 0.0, 1.0));
  col *= mix(mix(0.86, 0.60, lift), 1.0 + 0.10 * lift, tile);
  col += (0.030 + 0.10 * lift) * smoothstep(0.1, -0.5, f.y) * tile * (0.3 + col);

  // Calm recede behind scrolled editorial bands
  var calm = vec3<f32>(0.036, 0.044, 0.095);
  if (variant == 1) { calm = vec3<f32>(0.045, 0.038, 0.088); }
  if (variant == 2) { calm = vec3<f32>(0.025, 0.030, 0.052); }
  col = mix(col, calm, 0.42 * rec);

  let uv = p / sz;
  let vig = 1.0 - 0.22 * smoothstep(0.45, 1.05, length((uv - 0.5) * vec2<f32>(1.0, 0.9)) * 1.25);
  col *= vig;
  col *= smoothstep(0.0, 0.35, rv_lin);
  col += (h21(p * scale + vec2<f32>(fract(t))) - 0.5) * grain;

  return vec4<f32>(clamp(col, vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
}
`;
