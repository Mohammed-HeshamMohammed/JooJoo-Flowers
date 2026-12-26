// Roses come in from all sides and gather into a bouquet. Paper folds up around them, a ribbon ties it all, and then they open.
// What there is to see (the bow, baby's breath, sparkles, falling hearts and the "for you") follows Ascii Flower Bouquet by Alish Sharma
// (MIT licence), https://github.com/alishsharma17/Ascii-Flower-Bouquet-, which types its bouquet out of letters. The code here is new.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, SphereGeometry, SRGBColorSpace } from "three";
import { copies, EDGE, leafMaterial, looseMaterial, patch, rose, roseMaterial, SHAPE, unit } from "../flowers.js";
import { Act, HELP, INK, instanced, NOISE, random, writer } from "../kit.js";

const NECK = 1.2;                                  // how high the ribbon goes round
const MIDDLE = 2.50, ROUND = 1.05, FLAT = 0.88;    // the dome the roses form: its middle, how wide, and how much lower than a ball
const MANY = 27, RIM = 15, SLOPE = 0.90;           // how many roses, and how many more round the edge; how steep the paper stands

const BUNCH = /* glsl */ `
  /** It hangs in the air. */
  vec3 settle(vec3 p) { p.y += .035 * sin(uTime * .9); return p; }
  /** 0 while a flower is still far away, 1 once it is in its place. */
  float arrived(float when) { float x = clamp((uT - when) / 2.3, 0., 1.); return 1. - (1. - x) * (1. - x) * (1. - x); }
  /** It comes in on a curve, stem and all: way is from which side (x, z), from how far, and how much of a turn it makes. */
  vec3 fly(vec3 p, vec4 way, float k) { p.xz = rot((1. - k) * way.w) * p.xz; return p + vec3(way.x, .25, way.y) * way.z * (1. - k); }
`;
const STUDIO = /* glsl */ `
  /** The light turns with the viewer: a large lamp from the upper left, a reflector below, a cooler lamp from behind on the right. */
  vec3 studio(vec3 base, vec3 N, vec3 P, float thin) {
    mat3 eye = mat3(viewMatrix);
    vec3 V = normalize(cameraPosition - P), K = normalize(vec3(-.55, .78, .62)) * eye, R = normalize(vec3(.80, .25, -.62)) * eye;
    if (dot(N, V) < 0.) N = -N;
    float d = dot(N, K);
    vec3 F = normalize(vec3(.30, -.40, .85)) * eye;
    return base * (vec3(.070, .060, .090) + vec3(1.22, 1.04, .94) * pow(max(0., .26 + .74 * d), 1.8) + vec3(.40, .30, .33) * max(0., dot(N, F))) + base * sqrt(base) * vec3(.42, .25, .20) * max(0., -d) * thin
      + (base * .8 + .06) * vec3(.80, .48, .62) * pow(1. - max(0., dot(N, V)), 3.) * smoothstep(-.2, .9, dot(N, R));
  }
`;
const LIGHT = /* glsl */ `uniform vec3 cameraPosition; uniform mat4 viewMatrix; ${STUDIO}`;
/** Between the flowers it is dark. */
const FLOWERS = /* glsl */ `
  ${LIGHT}
  vec3 lit(vec3 base, vec3 N, vec3 P, float thin) {
    float deep = length((P - vec3(0., ${MIDDLE}, 0.)) / vec3(1., ${FLAT}, 1.));
    return studio(base, N, P, thin) * mix(.10, 1.12, smoothstep(${(ROUND * 0.78).toFixed(3)}, ${(ROUND * 1.20).toFixed(3)}, deep));
  }
`;
const PAPER = /* glsl */ `
  float corner(float a, float layer) { return 1. - pow(abs(fract(a * .95493 + layer * .5) * 2. - 1.), 1.5); }   // six of them
  /** The paper. a: round the bouquet; l: how far up from the ribbon, below 0 down from it; layer: 0 outside, 1 inside. */
  vec3 paper(float a, float l, float layer) {
    float k = ease((uT - 3.8 + .3 * layer) / 2.4), up = max(l, 0.), slope = mix(-.34, ${SLOPE} + .035 * layer, k), tight = exp(-abs(l) * 2.7);
    float fold = abs(fract(a * 2.86479 + layer * .37) - .5) * 2.;                                                // eighteen pleats
    float r = .170 - .012 * layer + up * cos(slope) + .16 * k * sin(min(1., up / 2.1) * 3.14159) + max(0., -l) * .42;
    r *= 1. + (.34 * tight + .040) * (fold - .5);
    r += up * (.030 * cos(a * 6.) - .040 * layer) + k * .17 * smoothstep(.95, 1.75, up);
    return vec3(sin(a) * r, ${NECK} + (l > 0. ? up * sin(slope) : l * .94) + .02 * up * (fold - .5), cos(a) * r);
  }
`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.05, 0.13], threshold: 0.86, radius: 0.6, reach: [2.6, 15], polar: [0.35, 1.72], spin: 0.9,
    shots: [
      [0, 2.3, 0, 8.6, -30, 6, 0.25],
      [3.4, 2.35, 0, 7.4, 8, 14, 0.25],
      [6.8, 1.72, 0, 5.0, 12, 5, 0.3],
      [9.6, 2.95, 0, 3.7, -22, 34, 0.35],
      [12.4, 2.65, 0, 4.5, 14, 26, 0.35],
      [18, 2.02, 0, 7.5, 10, 11, 0.42],
    ],
  });
  const rnd = random(8), { fill } = writer(rnd);
  act.backdrop([0.007, 0.007, 0.017], [0.050, 0.034, 0.092], { at: 0.10, from: -4, to: 4 });

  // ---- the roses, closest to the top first ----
  const heads = [], petals = [], stems = [], greens = [];
  const GOLDEN = 2.39996, on = (polar, a, k = 1) => [Math.sin(polar) * Math.cos(a) * ROUND * k, MIDDLE + Math.cos(polar) * ROUND * FLAT * k, Math.sin(polar) * Math.sin(a) * ROUND * k];
  const facing = (p, lift = 0.12) => unit(p[0], p[1] - MIDDLE + lift, p[2]);
  for (let i = 0; i < MANY + RIM; i++) {
    const edge = i >= MANY, polar = edge ? 1.37 + (i % 2) * 0.05 : Math.acos(1 - (0.65 * (i + 0.35)) / MANY), a = edge ? ((i - MANY) * 6.283 * 4) / RIM + 0.2 : i * GOLDEN, at = on(polar, a, edge ? 0.95 : 0.97 + rnd() * 0.06), F = facing(at, edge ? 0.40 : 0.12), t = 0.05 + i * 0.056;
    const side = rnd() * 6.283, way = [Math.cos(side), Math.sin(side), 7 + rnd() * 2, (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd())];
    heads.push(at);
    petals.push(...rose(at, 0.196 + rnd() * 0.022, F, t, 0, 27, rnd(), way));
    stems.push([[...at.map((v, k) => v - F[k] * 0.02), t], [Math.cos(a) * 0.10, Math.sin(a) * 0.10, Math.cos(a + 2.6) * (0.14 + 0.12 * rnd()), Math.sin(a + 2.6) * (0.14 + 0.12 * rnd())], [0.022, 0.02 + rnd() * 0.14, 0, rnd()], way]);
    for (const u of [0.30, 0.52, 0.74]) { const w = rnd() * 6.283, neck = [Math.cos(a) * 0.10, NECK, Math.sin(a) * 0.10]; greens.push([[...at.map((v, k) => v + (neck[k] - v) * u), 0.30], [...unit(Math.cos(w), 0.55, Math.sin(w)), rnd() - 0.5], [0, 0.36, rnd(), t], way]); }
  }
  const still = [0, 0, 0, 0];
  act.show(new Mesh(copies(patch(8, 6), petals), roseMaterial(act, {
    help: BUNCH, light: FLOWERS,
    place: /* glsl */ `
      float k = arrived(aB.w);
      at = fly(at, aD, k); F.xz = rot((1. - k) * aD.w) * F.xz;
      open = mix(.20, .80 + .10 * aC.w, ease((uT - 7.0 - aB.w * 1.5) / 2.6)); size *= mix(1.42, 1., open);`,
  })), 1);

  // ---- leaves: between the roses, a collar under them, and eucalyptus ----
  for (let i = 0; i < 150; i++) {
    const polar = Math.acos(1 - 0.84 * rnd()), a = rnd() * 6.283, at = on(polar, a, 0.80), F = facing(at), w = rnd() * 6.283;
    greens.push([[...at, 0.30 + rnd() * 0.10], [...unit(F[0] + Math.cos(w) * 0.75, F[1] + Math.sin(w) * 0.5, F[2] + Math.sin(w * 1.7) * 0.75), rnd() * 2 - 1], [0, 0.40, rnd(), 2.8 + rnd() * 1.4], still]);
  }
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * 6.283 + rnd() * 0.3, at = on(1.42 + rnd() * 0.10, a, 0.86);
    greens.push([[...at, 0.50 + rnd() * 0.10], [...unit(Math.cos(a), 0.05 + rnd() * 0.25, Math.sin(a)), rnd() * 0.9 - 0.45], [0, 0.42, rnd(), 6.0 + rnd() * 1.2], still]);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.55 + rnd() * 0.3, out = 0.66 + rnd() * 0.16, t = 6.4 + rnd() * 1.4, from = on(1.50, a, 0.92), step = u => [from[0] + Math.cos(a) * out * u, from[1] + 0.42 * u - 0.50 * u * u, from[2] + Math.sin(a) * out * u];
    for (let k = 0; k < 6; k++) { const p = step(k / 6), q = step((k + 1) / 6); stems.push([[...p, t + k * 0.16], [...q, 0], [0.009, 0.16, 1, 0], still]); }
    for (let k = 0; k < 11; k++) { const u = 0.20 + 0.80 * (k / 10), s = k % 2 ? 1 : -1, w = a + s * 1.25; greens.push([[...step(u), 0.225 - 0.105 * u], [...unit(Math.cos(w) + Math.cos(a) * 0.5, 0.40, Math.sin(w) + Math.sin(a) * 0.5), s * 0.5], [3, 0.46, rnd(), t + u * 0.96], still]); }
  }
  act.show(new Mesh(copies(patch(5, 2), greens), leafMaterial(act, { help: BUNCH, light: FLOWERS, place: /* glsl */ `
    if (aD.z > 0.) { float k = arrived(aC.w); at = fly(at, aD, k); D.xz = rot((1. - k) * aD.w) * D.xz; }
    else L *= ease((uT - aC.w) / 1.4);` })), 1);
  act.show(new Mesh(new SphereGeometry(1, 24, 14), act.material(/* glsl */ `
    ${HELP} ${BUNCH}
    void main() { gl_Position = projectionMatrix * viewMatrix * vec4(settle(vec3(0., ${MIDDLE}, 0.) + position * vec3(1., ${FLAT}, 1.) * ${(ROUND * 0.78).toFixed(3)} * ease((uT - 5.) / 1.)), 1.); }`, /* glsl */ `
    precision highp float;
    out vec4 color;
    void main() { color = vec4(.004, .009, .004, 1.); }`)), 1);

  // ---- baby's breath ----
  const breath = [];
  const gaps = [], apart = (p, list) => Math.min(9, ...list.map(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
  const spots = Array.from({ length: 900 }, () => on(Math.acos(1 - 0.95 * rnd()), rnd() * 6.283));
  for (let i = 0; i < 34; i++) {
    const room = p => Math.min(apart(p, heads), 0.55 * apart(p, gaps));
    gaps.push(spots.reduce((best, p) => { const r = room(p); return r > best[0] ? [r, p] : best; }, [-1])[1]);
  }
  for (const gap of gaps) {
    const from = gap.map((v, k) => (k === 1 ? MIDDLE + (v - MIDDLE) * 0.88 : v * 0.88)), F = facing(from), t = 8.2 + rnd() * 2.2, high = 0.33 + rnd() * 0.10;
    for (let b = 0; b < 5; b++) {
      const lean = [(rnd() - 0.5) * 0.75, (rnd() - 0.5) * 0.55, (rnd() - 0.5) * 0.75], D = unit(F[0] + lean[0], F[1] + lean[1], F[2] + lean[2]), start = from.map((v, k) => v + F[k] * high * 0.35), end = start.map((v, k) => v + D[k] * high * (0.5 + 0.35 * rnd()));
      stems.push([[...start, t], [...end, 0], [0.0042, 0.6, 1, 0], still]);
      for (let f = 0; f < 5; f++) {
        const tip = end.map(v => v + (rnd() - 0.5) * 0.14);
        breath.push([[...tip, 0.026 + 0.018 * rnd()], [...unit(D[0] + (rnd() - 0.5) * 1.1, D[1] + 0.3 + (rnd() - 0.5) * 0.8, D[2] + (rnd() - 0.5) * 1.1), t + 0.5 + rnd() * 0.8], [rnd(), 0, 0, 0]]);
      }
    }
  }
  act.show(new Mesh(copies(new PlaneGeometry(2, 2, 2, 2), breath), act.material(/* glsl */ `
    ${HELP} ${BUNCH} ${SHAPE}
    in vec4 aA, aB, aC;
    out vec2 vAt;
    out vec3 vN, vP;
    out float vOne;
    void main() {
      float k = ease((uT - aB.w) / .9), r = dot(position.xy, position.xy);
      vP = settle(aA.xyz + stand(aB.xyz, vec3(position.x, .35 * r, position.y)) * aA.w * k);
      vN = stand(aB.xyz, normalize(vec3(-.7 * position.x, 1., -.7 * position.y))); vAt = position.xy; vOne = aC.x;
      gl_Position = k < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${EDGE}
    in vec2 vAt;
    in vec3 vN, vP;
    in float vOne;
    out vec4 color;
    void main() {
      float r = length(vAt), a = atan(vAt.y, vAt.x) + vOne * 6.28, cover = inside(mix(.62, .98, pow(abs(cos(a * 2.5)), .6)) - r);
      if (cover < .06) discard;
      vec3 c = mix(vec3(.52, .56, .34), vec3(.70, .68, .70), smoothstep(.10, .42, r + .08 * sin(a * 10.)));
      color = vec4(studio(c, normalize(vN), vP, 1.) * (.62 + .38 * smoothstep(.1, .8, r)), cover);
    }`, { alphaToCoverage: true })), 1);

  // ---- stems ----
  act.show(new Mesh(copies(patch(12, 1), stems), act.material(/* glsl */ `
    ${HELP} ${BUNCH}
    in vec4 aA, aB, aC, aD;
    out vec3 vN, vP;
    out vec2 vWhat;
    /** From a rose through the ribbon to the cut end; or, where aC.z is 1, a twig from one point to another. */
    vec3 along(float u) {
      if (aC.z > .5) return mix(aA.xyz, aB.xyz, u * clamp((uT - aA.w) / aC.y, 0., 1.));
      vec3 neck = vec3(aB.x, ${NECK}, aB.y), end = vec3(aB.z, aC.y, aB.w), p = u < .62 ? mix(aA.xyz, neck, u / .62) : mix(neck, end, (u - .62) / .38);
      return fly(p, aD, arrived(aA.w));
    }
    void main() {
      vec3 A = settle(along(position.x)), D = normalize(along(position.x + .01) - along(position.x - .01) + 1e-6), S = normalize(cross(D, cameraPosition - A));
      vN = normalize(cross(S, D) + S * position.y * .95); vP = A + S * position.y * aC.x; vWhat = vec2(position.x, aC.z);
      gl_Position = aC.z > .5 && uT < aA.w ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT}
    in vec3 vN, vP;
    in vec2 vWhat;
    out vec4 color;
    void main() { color = vec4(studio(mix(vec3(.060, .150, .032), vec3(.17, .30, .10), max(vWhat.y * .6, smoothstep(.985, 1., vWhat.x))), normalize(vN), vP, .4), 1.); }`)), 1);

  // ---- the paper, and what is printed on it ----
  act.show(new Mesh(instanced(new PlaneGeometry(1, 1, 288, 30).translate(0.5, 0.5, 0), 2, { aLayer: [[0, 1], 1] }), act.material(/* glsl */ `
    ${HELP} ${BUNCH} ${PAPER}
    in float aLayer;
    out vec3 vN, vP;
    out vec4 vAt;
    vec3 wrap(float x, float y) { float a = x * 6.28319, grown = ease((uT - 2.6 + .3 * aLayer) / 1.7); return paper(a, mix(-.36 - .07 * corner(a + .3, aLayer), 1.42 + .13 * aLayer + .20 * corner(a, aLayer), y) * grown, aLayer); }
    void main() {
      float x = position.x, y = position.y;
      vec3 p = wrap(x, y);
      vN = normalize(cross(wrap(x + .0018, y) - wrap(x - .0018, y), wrap(x, y + .01) - wrap(x, y - .01)) + 1e-9);
      vP = settle(p); vAt = vec4(x, y, aLayer, p.y);
      gl_Position = uT < 2.3 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${NOISE}
    in vec3 vN, vP;
    in vec4 vAt;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN);
      bool outside = dot(N, cameraPosition - vP) > 0.;
      float fibre = noise(vec2(vAt.x * 210., vAt.y * 34.)) * .5 + noise(vec2(vAt.x * 60., vAt.y * 190.)) * .5;
      vec3 c = vAt.z < .5 ? vec3(.93, .80, .65) : vec3(.95, .70, .69);
      c *= .93 + .12 * fibre;
      c = (studio(c, N, vP, .5) + c * vec3(.42, .37, .36) * abs(dot(N, normalize(cameraPosition - vP)))) * (outside ? mix(.62, 1., smoothstep(0., .5, abs(vP.y - ${NECK}))) : mix(1., mix(.10, .95, smoothstep(${(MIDDLE - 0.9).toFixed(2)}, ${(MIDDLE + 0.25).toFixed(2)}, vAt.w)), ease((uT - 3.8) / 2.2)));
      color = vec4(c * .84 + c * .25 * smoothstep(.982, 1., vAt.y), 1.);
    }`)), 1);
  const printed = [];
  for (let l = 0.34; l < 1.40; l += 0.160) {
    const h = 0.112, r = 0.170 + l * Math.cos(SLOPE) + 0.16 * Math.sin((l / 2.1) * Math.PI) + 0.17 * Math.max(0, Math.min(1, (l - 0.95) / 0.8)) ** 2, start = rnd() * 6.283;
    fill(0, Math.PI * 2 * r - 0.04, () => h, (p, x) => printed.push({ p, h, a: [start + x / r, l, r, 0] }));
  }
  act.words(printed, /* glsl */ `
    ${BUNCH} ${PAPER} ${STUDIO}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float a = aA.x + q.x * aSize.x / aA.z, l = aA.y + q.y * aSize.y;
      P = paper(a, l, 0.);
      vec3 N = normalize(cross(paper(a + .011, l, 0.) - paper(a - .011, l, 0.), paper(a, l + .02, 0.) - paper(a, l - .02, 0.)));
      P = settle(P + N * .010);
      C = vec4(studio(vec3(.56, .030, .085), N, P, 0.), 1.) * .95 * smoothstep(l * .8 + 2.6, l * .8 + 3.6, uT);
      G = 0.;
    }`, { order: 3 });

  // ---- the ribbon: once round, four loops, two tails and the knot ----
  act.show(new Mesh(instanced(new PlaneGeometry(1, 2, 72, 6).translate(0.5, 0, 0), 7, { aA: [[0, 1, 6.1, 0, 1, -1, 7.1, 0, 1, 1, 7.25, 0, 1, -1, 7.5, 1, 1, 1, 7.6, 1, 2, -1, 7.0, 0.3, 2, 1, 7.15, 0.8], 4] }), act.material(/* glsl */ `
    ${HELP} ${BUNCH}
    in vec4 aA;
    out vec2 vAt;
    out vec3 vN, vP;
    out float vKind;
    /** u along the ribbon, v across. The loops open towards the viewer. */
    vec3 ribbon(float u, float v) {
      float side = aA.y, t = uT - aA.z;
      vec3 knot = vec3(0., ${NECK}, .255);
      if (aA.x < .5) { float a = u * 6.28319 * ease(t / 1.1) - .1; return vec3(sin(a), 0., cos(a)) * (.226 + .034 * v * v + .006 * sin(a * 5.)) + vec3(0., ${NECK} + v * (.070 + .008 * sin(a * 7.)) + .02 * sin(a), 0.); }
      if (aA.x < 1.5) {
        // A loop, a little too large at first, like something that springs open.
        float a = u * 6.28319, far = .5 - .5 * cos(a), low = aA.w, w = mix(.034, mix(.150, .115, low), pow(far, .6)), x = clamp(t / 1.3, 0., 1.), k = 1. - exp(-6. * x) * cos(9. * x);
        vec3 p = vec3(side * mix(.66, .47, low) * far, sin(a) * mix(.175, .125, low) * (.25 + .75 * far), .03 * far * far - .02 * low);
        p.xy = rot(side * mix(-.30, .42, low)) * p.xy;
        p += normalize(vec3(-side * .55 * far, -.34, .80)) * v * w;
        p.y += .012 * sin(uTime * 1.6 + side + low) * far;
        return knot + p * k;
      }
      float drop = u * ease(t / 1.5), wave = sin(drop * 5.2 + aA.w * 5. + .4 * sin(uTime * 1.1 + side));
      return knot + vec3(side * (.05 + .26 * drop) + .045 * wave, -.98 * drop, .02 + .52 * min(drop, .42) + .08 * drop * sin(drop * 4. + aA.w * 9. + .5 * sin(uTime * .9))) + v * mix(.045, .098, smoothstep(0., .3, drop)) * normalize(vec3(1., side * .10, .35 * wave));
    }
    void main() {
      float u = position.x, v = position.y;
      vP = ribbon(u, v); vN = normalize(cross(ribbon(u + .006, v) - ribbon(u - .006, v), ribbon(u, v + .05) - ribbon(u, v - .05)) + 1e-9);
      vP = settle(vP); vAt = position.xy; vKind = aA.x;
      gl_Position = uT < aA.z ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT}
    in vec2 vAt;
    in vec3 vN, vP;
    in float vKind;
    out vec4 color;
    void main() {
      if (vKind > 1.5 && vAt.x > .90 + .10 * abs(vAt.y)) discard;                          // cut like a swallow's tail
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP), K = normalize(vec3(-.55, .78, .62)) * mat3(viewMatrix);
      if (dot(N, V) < 0.) N = -N;
      float shine = max(0., dot(N, normalize(K + V))), edge = smoothstep(.97, .90, abs(vAt.y));
      vec3 c = studio(vec3(.70, .060, .165), N, vP, .3) * mix(.72, 1., edge) + vec3(1., .52, .60) * (.42 * pow(shine, 22.) + .16 * pow(shine, 5.));
      color = vec4(c * (vKind > .5 && vKind < 1.5 ? mix(.45, 1., smoothstep(.0, .22, min(vAt.x, 1. - vAt.x))) : 1.), 1.);
    }`)), 1);
  act.show(new Mesh(new SphereGeometry(1, 24, 16), act.material(/* glsl */ `
    ${HELP} ${BUNCH}
    out vec3 vN, vP;
    void main() {
      float x = clamp((uT - 7.) / .9, 0., 1.);
      vec3 p = position; p.xy *= 1. - .10 * cos(p.y * 9. + p.x * 2.);
      vN = normalize(normal * vec3(1., .85, 1.3)); vP = settle(vec3(0., ${NECK}, .275) + p * vec3(.092, .100, .072) * (1. - exp(-6. * x) * cos(9. * x)));
      gl_Position = uT < 7. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT}
    in vec3 vN, vP;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP), K = normalize(vec3(-.55, .78, .62)) * mat3(viewMatrix);
      color = vec4(studio(vec3(.70, .060, .165), N, vP, 0.) + vec3(1., .52, .60) * .40 * pow(max(0., dot(N, normalize(K + V))), 20.), 1.);
    }`)), 1);

  // ---- a card on a string ----
  const card = document.createElement("canvas"), pen = card.getContext("2d");
  card.width = 640; card.height = 400;
  const text = new CanvasTexture(card);
  Object.assign(text, { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 8 });
  act.trash.push(text);
  const write = () => {
    pen.fillStyle = "#fff6ec"; pen.fillRect(0, 0, 640, 400);
    pen.strokeStyle = "#d9a07e"; pen.lineWidth = 5; pen.beginPath(); pen.roundRect(24, 24, 592, 352, 30); pen.stroke();
    pen.fillStyle = "#a3182f"; pen.textAlign = "center"; pen.font = 'italic 400 132px "Lora", Georgia, serif'; pen.fillText("for you", 320, 214);
    pen.translate(320, 262); pen.scale(3.1, 3.1); pen.beginPath(); pen.moveTo(0, 26); pen.bezierCurveTo(-34, 4, -20, -16, 0, 0); pen.bezierCurveTo(20, -16, 34, 4, 0, 26); pen.fill(); pen.resetTransform();
    text.needsUpdate = true;
  };
  write();
  document.fonts?.load('italic 400 132px "Lora"').then(write, () => {});
  const HANG = /* glsl */ `
    /** Hangs from the knot and swings a little. */
    vec3 hang(vec2 p) {
      float x = clamp((uT - 7.9) / 1.6, 0., 1.), a = .30 + .06 * sin(uTime * 1.25) + (1. - x) * (1. - x) * 1.2 * cos(x * 11.), b = .12 + .14 * sin(uTime * .8);
      p = rot(a) * p;
      return settle(vec3(.02, ${NECK - 0.06}, .345) + vec3(p.x * cos(b), p.y * .94, .36 * -p.y + p.x * sin(b)) * ease((uT - 7.6) / .8));
    }`;
  act.show(new Mesh(new PlaneGeometry(0.72, 0.45, 8, 1).translate(0, -0.53, 0), act.material(/* glsl */ `
    ${HELP} ${BUNCH} ${HANG}
    out vec2 vAt;
    out vec3 vN, vP;
    void main() {
      vAt = vec2(position.x, position.y + .53) / vec2(.72, .45) + .5;
      vP = hang(position.xy); vN = normalize(cross(hang(position.xy + vec2(.01, 0.)) - vP, hang(position.xy + vec2(0., .01)) - vP) + 1e-9);
      gl_Position = uT < 7.6 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${EDGE}
    uniform sampler2D uCard;
    in vec2 vAt;
    in vec3 vN, vP;
    out vec4 color;
    void main() {
      vec2 size = vec2(.36, .225), p = abs((vAt - .5) * 2. * size) - size + .035;
      float cover = inside(-(length(max(p, 0.)) + min(max(p.x, p.y), 0.) - .035)), hole = length((vAt - vec2(.5, .935)) * vec2(.72, .45)) - .011;
      if (cover < .06 || hole < 0.) discard;
      vec3 N = normalize(vN);
      bool front = dot(N, cameraPosition - vP) > 0.;
      color = vec4(studio(texture(uCard, front ? vAt : vec2(1. - vAt.x, vAt.y)).rgb * .86, N, vP, .3), cover);
    }`, { alphaToCoverage: true }, { uCard: { value: text } })), 1);
  act.show(new Mesh(patch(6, 1), act.material(/* glsl */ `
    ${HELP} ${BUNCH} ${HANG}
    out float vV;
    void main() {
      vec2 p = vec2(0., -.334) * position.x;
      vec3 A = hang(p), D = hang(p + vec2(0., -.01)) - A, S = normalize(cross(D, cameraPosition - A) + 1e-9);
      vV = position.y;
      gl_Position = uT < 7.6 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(A + S * position.y * .0045, 1.);
    }`, /* glsl */ `
    precision highp float;
    in float vV;
    out vec4 color;
    void main() { color = vec4(vec3(.70, .42, .30) * (1. - .6 * vV * vV), 1.); }`)), 1);

  // ---- a pool of light below with petals in it; hearts and sparkles in the air ----
  act.show(new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), act.material(/* glsl */ `
    out vec2 vAt;
    void main() { vAt = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position.x * 5., -.12, position.z * 5., 1.); }`, /* glsl */ `
    ${HELP}
    in vec2 vAt;
    out vec4 color;
    void main() { float r = length(vAt), k = pow(max(0., 1. - r), 2.4); color = vec4(vec3(.16, .060, .13) * k * mix(1., .30, exp(-r * r * 60.)) * smoothstep(0., 5., uT), 0.); }`, INK)), -1);
  const loose = [];
  for (let i = 0; i < 130; i++) { const a = rnd() * 6.283, r = 0.35 + 2.7 * rnd() ** 0.8; loose.push([[Math.cos(a) * r, -0.10 + 0.015 * rnd(), Math.sin(a) * r, 0.11 + 0.05 * rnd()], [rnd() * 6.283, 0, 0, rnd()]]); }
  for (let i = 0; i < 24; i++) { const a = rnd() * 6.283, r = 1.6 + 1.9 * rnd(); loose.push([[Math.cos(a) * r, rnd() * 5.2, Math.sin(a) * r, 0.075 + 0.03 * rnd()], [0, 0, 1, rnd()]]); }
  act.show(new Mesh(copies(patch(3, 2), loose), looseMaterial(act, {
    help: "", light: /* glsl */ `${LIGHT} vec3 lit(vec3 base, vec3 N, vec3 P, float thin) { return studio(base, N, P, thin) * mix(1., exp(-length(P.xz) * .42), smoothstep(.1, -.05, P.y)); }`,
    fall: /* glsl */ `
      at.y = mod(aA.y - t * .6, 5.2) - .1;
      size *= smoothstep(-.1, .2, at.y) * smoothstep(5.1, 4.6, at.y) * smoothstep(10., 12., uT) * smoothstep(2., 4.5, distance(at, cameraPosition));`,
  })), 1);
  const hearts = Array.from({ length: 120 }, () => { const a = rnd() * 6.283, r = 1.9 + 4.2 * Math.sqrt(rnd()); return [Math.cos(a) * r, Math.sin(a) * r, rnd() * 7, rnd()]; }).flat();
  act.points(hearts, /* glsl */ `
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, y = mod(aA.z - uTime * (.20 + .22 * s), 7.);
      P = vec3(aA.x + sin(uTime * .7 + s * 40.) * .22, y - .4, aA.y + cos(uTime * .6 + s * 60.) * .22);
      C = mix(vec3(.90, .05, .18), vec3(1., .42, .60), fract(s * 7.)) * (.55 + .4 * s);
      S = (.070 + .085 * s * s) * smoothstep(3., 6., distance(P, cameraPosition)) * smoothstep(8.5, 11., uT) * smoothstep(0., .9, y) * smoothstep(7., 6., y);
    }`, { shape: "heart", order: 4, cover: 0.85 });
  const sparks = Array.from({ length: 70 }, () => { const a = rnd() * 6.283, r = 1.15 + 1.2 * rnd(); return [Math.cos(a) * r, 0.5 + rnd() * 3.9, Math.sin(a) * r, rnd()]; }).flat();
  act.points(sparks, /* glsl */ `
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, on = pow(max(0., sin(uTime * (1.2 + 2.2 * s) + s * 90.)), 6.);
      P = aA.xyz; C = mix(vec3(1.5, 1.15, .80), vec3(1.4, 1.2, 1.35), fract(s * 13.));
      S = (.055 + .06 * s) * on * smoothstep(9., 11.5, uT);
    }`, { shape: "star", order: 5 });
  act.dust([0.9, 0.42, 0.46], { count: 170, wide: 6, high: 6, size: 0.8 });
  return act;
};
