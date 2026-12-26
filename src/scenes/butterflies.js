// Dusk over a meadow. One butterfly rests on a daisy; then the others rise, circle, and settle into a heart.
import { Mesh, PlaneGeometry } from "three";
import { Act, HELP, heartLine, instanced, random, wide, writer } from "../kit.js";

const SIZE = 0.37;            // from the body to the tip of a wing
const HEART = [2.45, 3.5];    // its size, and how high its middle is

const FLY = /* glsl */ `
  /** a: its place in the heart (x, y), what it does (0 goes there, 1 stays in the air, 2 is the one on the daisy), a random number. */
  float settled(vec4 a, float t) { return a.z == 1. ? 0. : ease((t - 8.4 - 2.4 * fract(a.w * 53.)) / 3.4); }
  vec3 at(vec4 a, float t) {
    float s = a.w, u = fract(s * 17.3), v = fract(s * 71.9), begin = a.z == 2. ? 4.3 : .4 + 5.4 * fract(s * 37.7), d = max(0., t - begin);
    float w = (u < .8 ? 1. : -1.) * (.42 + .5 * v) * d * d / (d + 1.6), r, y;
    if (a.z == 2.) { r = 2.4 * ease(d / 3.5); y = 1.2 + 2. * ease(d / 3.5); }
    else { r = mix(6. + 7. * u, (a.z == 1. ? 3.3 : 1.5) + 2.4 * v, ease(d / 4.6)); y = mix(.05, 1.1 + 4.6 * fract(s * 91.), ease(d / 5.)) + .4 * sin(d * 1.1 + s * 30.) * min(1., d); }
    vec3 P = vec3(sin(s * 40. + w) * r, y, cos(s * 40. + w) * r);
    float air = min(1., d) * (1. - .85 * settled(a, t));
    P += vec3(.09 * sin(t * 5. + s * 70.), .11 * sin(t * 8. + s * 60.), .09 * cos(t * 6. + s * 50.)) * air;
    vec3 H = vec3(a.xy * ${HEART[0]} + vec2(0., ${HEART[1]}), .16 * sin(t * 1.7 - length(a.xy) * 2.6)) * vec3(vec2(1. + .012 * sin(t * 1.7)), 1.);
    return mix(P, H, settled(a, t));
  }
  /** Where it is, which way its head points, which way its back, and how far its wings are up. */
  void pose(vec4 a, out vec3 P, out vec3 B, out vec3 N, out float flap) {
    float t = max(uT, uTime), s = a.w, k = settled(a, t);
    P = at(a, t);
    vec3 v = (at(a, t + .08) - P) / .08;
    float going = smoothstep(.1, .8, length(v));
    vec3 b = normalize(v * vec3(1., .6, 1.) + vec3(0., .5, .001)), n = normalize(vec3(0., 1., 0.) - b * b.y);
    float tilt = (fract(s * 29.) - .5) * .9;
    vec3 restB = a.z == 2. ? mix(vec3(.12, .62, -.78), vec3(sin(tilt), cos(tilt), 0.), k) : vec3(sin(tilt), cos(tilt), 0.), restN = a.z == 2. ? mix(vec3(0., .8, .6), vec3(0., 0., 1.), k) : vec3(0., 0., 1.);
    float still = a.z == 2. && t < 4.3 ? 1. : k;
    B = normalize(mix(b, restB, still)); N = mix(n, restN, still); N = normalize(N - B * dot(N, B));
    flap = mix(.25 + 1.05 * sin(t * (13. + 5. * u_(s)) + s * 90.), .38 + .36 * sin(t * (2. + u_(s)) + s * 50.), still);
    if (a.z == 2. && t < 4.3) flap = .30 + .42 * sin(t * 2.4 - 1.2) + .5 * smoothstep(3.9, 4.3, t);
  }
  /** Its colours: near the body, and further out. */
  void dye(vec4 a, out vec3 inner, out vec3 outer) {
    float s = fract(a.w * 23.), h = a.z == 1. ? 1. : clamp(a.y * .5 + .5 + (s - .5) * .5, 0., 1.);
    inner = mix(vec3(.62, .16, 1.15), vec3(.10, .62, 1.25), h); outer = mix(vec3(.26, .04, .75), vec3(.03, .17, .85), h);
    if (a.z == 1. && s > .45) { inner = s > .72 ? vec3(1.25, .30, .62) : vec3(1.30, .62, .12); outer = s > .72 ? vec3(.62, .05, .32) : vec3(.80, .20, .02); }
    if (a.z == 2.) { inner = vec3(.16, .75, 1.3); outer = vec3(.05, .16, 1.0); }
  }
`.replace("  /** a: its place", "  float u_(float s) { return fract(s * 17.3); }\n  /** a: its place");

export default stage => {
  const act = new Act(stage, {
    bloom: [0.12, 0.34], threshold: 0.5, radius: 0.6, reach: [1.4, 18], polar: [0.6, 1.62], spin: 0.35,
    shots: [
      [0, 1.22, 0, 1.75, -24, 26, 0.3],
      [4, 1.3, 0, 2.1, 2, 24, 0.3],
      [7.6, 2.5, 0, 6.6, 32, 5, 0.4],
      [11.4, 3.3, 0, 8.2, 14, 1, 0.45],
      [18, 3.25, 0, 9.3, -7, 1, 0.62],
    ],
  });
  act.sky(/* glsl */ `
    vec3 sky(vec3 d) {
      float h = max(d.y, 0.), az = atan(d.x, d.z);
      vec2 m = vec2(cos(az), sin(az));
      float west = .5 + .5 * dot(m, normalize(vec2(-1., -.25)));
      vec3 c = mix(mix(vec3(.10, .055, .15), vec3(.40, .13, .19), west), vec3(.030, .026, .115), smoothstep(0., .30, h));
      c = mix(c, vec3(.006, .009, .045), smoothstep(.2, .85, h));
      float cloud = smoothstep(.5, .9, noise(vec2(m.x * 2.5 + m.y * 4., h * 16.)) * .65 + noise(vec2(m.y * 8. - m.x * 5., h * 40.)) * .35) * smoothstep(.03, .12, h) * smoothstep(.6, .2, h);
      c = mix(c, vec3(.42, .15, .24) * (.3 + west), cloud * .4) + stars(d, 80.) * vec3(.8, .85, 1.) * smoothstep(.22, .5, h);
      c = mix(c, vec3(.022, .018, .050) * (.6 + west), smoothstep(.003, -.003, d.y - .035 - .055 * noise(m * 2.7 + 3.) - .012 * noise(m * 14.)));
      return mix(c, vec3(.004, .010, .014), smoothstep(.006, -.05, d.y));
    }`);

  const rnd = random(31), { fit } = writer(rnd), { points, length } = heartLine(256), all = [[0, 0.12, 2, 0.37]];
  for (const [c, gap] of [[1, 0.57], [0.75, 0.58], [0.5, 0.62], [0.25, 0.85]]) {
    const n = Math.round((length * c * HEART[0]) / gap);
    for (let i = 0; i < n; i++) { const k = Math.floor(((i + 0.5) / n) * 256) * 2; all.push([points[k] * c, points[k + 1] * c, 0, rnd()]); }
  }
  for (let i = 0; i < 34; i++) all.push([0, 0, 1, rnd()]);

  act.show(new Mesh(instanced(new PlaneGeometry(2, 2, 2, 1), all.length, { aA: [all.flat(), 4] }), act.material(/* glsl */ `
    ${HELP} ${FLY}
    in vec4 aA;
    out vec2 vP;
    out vec3 vInner, vOuter;
    void main() {
      vec3 P, B, N; float f;
      pose(aA, P, B, N, f); dye(aA, vInner, vOuter);
      vP = position.xy;
      P += (B * position.y + (cross(B, N) * position.x * cos(f) + N * abs(position.x) * sin(f))) * ${SIZE};
      gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
    }`, /* glsl */ `
    precision highp float;
    in vec2 vP;
    in vec3 vInner, vOuter;
    out vec4 color;
    /** A wing: narrow at the body, round outside. Gives how far inside (above 0), and the place in it: along, across. */
    float wing(vec2 p, float turn, float L, float W, out vec2 at) {
      vec2 d = vec2(cos(turn), sin(turn)), q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x)));
      float u = q.x / L, half_ = W * pow(clamp(u, .001, 1.), .6) * sqrt(max(0., 1. - pow(clamp(u, 0., 1.), 5.)));
      at = vec2(u, q.y / max(.001, half_));
      return u < 0. ? -.1 : u > 1. ? -(u - 1.) * L - abs(q.y) * .5 : half_ - abs(q.y);
    }
    void main() {
      vec2 p = vec2(abs(vP.x), vP.y), a, b;
      float fore = wing(p - vec2(.01, .02), .72, 1.13, .37, a), hind = wing(p - vec2(.01, -.02), -.74, .90, .40, b), in_ = max(fore, hind);
      vec2 q = fore > 0. ? a : b;
      float edge = max(smoothstep(.70, .90, q.x), smoothstep(.66, .96, abs(q.y))), vein = smoothstep(.10, .0, abs(fract(q.y * 2.5 + .5) - .5)) * smoothstep(.15, .5, q.x);
      vec3 c = mix(vInner, vOuter, smoothstep(.1, .85, q.x)) * (1. - .45 * vein);
      c = mix(c, vec3(.012, .010, .030), edge * .92);
      c += vec3(.75, .8, 1.) * smoothstep(.06, .03, length(vec2((q.x - .885) * 1.1, (fract(q.y * 3.2) - .5) * .28))) * step(abs(q.y), .8) * .8;
      // The body, and two feelers.
      float y = vP.y, body = .040 * sqrt(max(0., 1. - pow((y + .06) / .40, 2.))) - p.x, feel = .008 - abs(p.x - .02 - .55 * pow(max(0., y - .30), 1.5)) - step(y, .30) - step(.72, y);
      if (max(body, feel) > in_ || body > 0.) { c = vec3(.020, .014, .032); in_ = max(in_, max(body, feel)); }
      color = vec4(c, clamp(in_ / clamp(length(vec2(fwidth(vP.x), fwidth(vP.y))), .0005, .06) + .5, 0., 1.));
      if (color.a < .05) discard;
    }`, { alphaToCoverage: true })), 1);

  // Words on every wing: three lines on the front one, two on the back one, each as large as fits.
  const list = [];
  for (const a of all) for (const side of [-1, 1]) for (const [turn, from, long, high] of [[1.02, 0.3, 0.68, 0.16], [0.73, 0.24, 0.8, 0.2], [0.45, 0.3, 0.68, 0.16], [-0.55, 0.24, 0.55, 0.19], [-0.97, 0.26, 0.5, 0.17]]) {
    const p = fit(long / high), h = Math.min(high * 1.15, long / wide(p));
    list.push({ p, h: h * SIZE, a, b: [turn, (from + (long - h * wide(p)) * 0.35) * SIZE, side, 0] });
  }
  act.words(list, /* glsl */ `
    ${FLY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      vec3 B, N, inner, outer; float f, side = aB.z;
      pose(aA, P, B, N, f); dye(aA, inner, outer);
      vec2 d = vec2(cos(aB.x), sin(aB.x)), p = d * (aB.y + (side > 0. ? q.x : 1. - q.x) * aSize.x) + vec2(-side * d.y, d.x) * vec2(side, 1.) * q.y * aSize.y;
      P += B * p.y + (cross(B, N) * side * cos(f) + N * sin(f)) * p.x;
      C = vec4(inner * .55 + vec3(.75, .8, .9), 1.);
      G = .12;
    }`, { order: 3, options: { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 } });

  // The meadow: daisies with a phrase for every petal, and rings of words for grass.
  const daisies = [[0, 1.05, 0.06, 0.62]], petals = [], stems = [];
  for (let tries = 0; daisies.length < 110 && tries < 5000; tries++) {
    const a = rnd() * 6.283, r = 1 + 13 * Math.sqrt(rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (daisies.every(f => Math.hypot(f[0] - x, f[2] - z) > 0.8)) daisies.push([x, 0.35 + rnd() * 0.65, z, 0.7 + rnd() * 0.3]);
  }
  daisies.forEach((f, i) => {
    for (let k = 0; k < 11; k++) { const p = fit(3), h = Math.min(0.15, 0.4 / wide(p)); petals.push({ p, h: h * f[3], a: f, b: [(k / 11) * 6.283 + i, 0, 0, 0] }); }
    const p = fit(9), h = Math.min(0.12, (f[1] * 0.95) / wide(p));
    stems.push({ p, h, a: f });
  });
  const SWAY = /* glsl */ `
    vec3 swayed(vec4 f, float up) { return vec3(f.x, f.y * up, f.z) + vec3(sin(uTime * 1.1 + f.x), 0., cos(uTime * .9 + f.z)) * .05 * up * up; }`;
  act.words(petals, /* glsl */ `
    ${SWAY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      vec3 N = normalize(vec3(sin(aA.x * 7.) * .3, 1., .55)), R = normalize(cross(N, vec3(0., 0., -1.))), U = cross(N, R), D = R * cos(aB.x) + U * sin(aB.x), T = cross(N, D);
      float r = .09 * aA.w + q.x * aSize.x;
      P = swayed(aA, 1.) + D * r + T * q.y * aSize.y + N * (.10 * r - .5 * r * r);
      C = vec4(mix(vec3(.75, .55, .95), vec3(1.0, .9, 1.05), q.x) * (.45 + .4 * aSize.z) * exp(-length(aA.xz) * .065), 1.);
      G = .05;
    }`);
  act.words(stems, /* glsl */ `
    ${SWAY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      P = swayed(aA, q.x * aSize.x / aA.y) + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.y * aSize.y;
      C = vec4(vec3(.05, .26, .13) * exp(-length(aA.xz) * .065), 1.);
      G = .05;
    }`);
  act.points(daisies.flat(), /* glsl */ `
    ${SWAY}
    void place(out vec3 P, out vec3 C, out float S) { P = swayed(aA, 1.) + vec3(0., .03, .01); C = vec3(1.1, .62, .10) * exp(-length(aA.xz) * .065); S = .22 * aA.w; }`, { cover: 1, order: 2 });
  act.rings([0.05, 0.22, 0.15], { from: 0.8, to: 14 });
  act.dust([0.75, 0.62, 0.22], { count: 220, wide: 8, high: 6, size: 1.1 });
  return act;
};
