// What you mean to me: an old tree on a small island, with light hanging in its crown, under the stars, and the lake around it for a mirror.
// Later the sun finds it.
import { Mesh } from "three";
import { HELP, NOISE, random, smooth } from "../kit.js";
import { grass, land, many, plants } from "./ground.js";
import { glow } from "./light.js";
import { TREE } from "./places.js";
import { LIGHT, thing } from "./real.js";
import { END, when } from "./words.js";
import { AIR } from "./world.js";

const HIGH = 8.5, SUNK = 0.20;

export function tree(film) {
  const { act, world, stock } = film, rnd = random(58), [ox, , oz] = TREE;
  const from = when("jar", "end"), to = END + 1, light = { value: 1 }, day = { value: 0 }, still = { value: 1 };
  const shared = { uTreeLight: light, uDay: day, uStill: still, uLeaf: { value: stock.textures["oldtree.leaves-c"] } };

  // ---- the wood ----
  const wood = thing(film, "oldtree.trunk", { look: "void look(inout Look s) { s.colour *= 1.25; s.rough = max(.55, s.rough); s.ao = mix(.45, 1., smoothstep(.0, .12, vAt.y - .06)); }" });
  const twigs = thing(film, "oldtree.twigs", { cut: true, look: "void look(inout Look s) { s.rough = .8; }" });
  for (const m of [wood, twigs]) { m.position.set(ox, -SUNK, oz); m.scale.setScalar(HIGH); }

  // ---- the leaves: every single one of the scanned tree's, with the lights that hang between them ----
  const m = stock.packs.leaves.m.leaves, d = new DataView(m.data.buffer), n = Math.floor(m.n * film.few), at = new Float32Array(n * 4), way = new Float32Array(n * 4), face = new Float32Array(n * 3), broad = 1 + 0.65 * (1 - film.few);
  for (let i = 0; i < n; i++) {
    const o = Math.floor(i / film.few) * 16, k = [0, 2, 4].map(q => (d.getInt16(o + q, true) / 32000) * HIGH);
    at.set([ox + k[0], k[1] - SUNK, oz + k[2], (d.getUint16(o + 6, true) / 65535) * m.far * HIGH * broad * (1.10 + 0.35 * rnd())], i * 4);
    way.set([d.getInt8(o + 8) / 127, d.getInt8(o + 9) / 127, d.getInt8(o + 10) / 127, rnd()], i * 4);
    face.set([d.getInt8(o + 12) / 127, d.getInt8(o + 13) / 127, d.getInt8(o + 14) / 127], i * 3);
  }
  const spot = () => { const i = Math.floor(rnd() * n) * 4; return [at[i], at[i + 1], at[i + 2]]; }, lamps = [[-1.7, 6.1, 1.1], [1.6, 6.5, 0.9], [0.1, 7.1, -0.5], [-1.0, 6.9, -2.0], [1.9, 6.0, -1.7], [0.2, 5.6, 2.4], [-2.6, 5.7, -0.4]].map(([x, y, z]) => [ox + x, y, oz + z]);
  const grid = [], index = [], U = film.few < 1 ? 2 : 4;
  for (let i = 0; i <= U; i++) for (const v of [-1, 0, 1]) { grid.push(i / U, v, 0); const n = i * 3 + v + 1; if (i < U && v < 1) index.push(n, n + 3, n + 1, n + 1, n + 3, n + 4); }
  const LEAF = /* glsl */ `
    #define DITHER (position.xy * 71.)
    ${HELP} ${NOISE} ${AIR} ${LIGHT}
    uniform float uTreeLight, uDay, uStill;
    const vec3 LAMPS[${lamps.length}] = vec3[${lamps.length}](${lamps.map(l => `vec3(${l.map(v => v.toFixed(2)).join(", ")})`).join(", ")});
    out vec3 vFront, vThrough, vP;
    out vec2 vUv;
    out float vDice;
    /** One leaf: its middle, which way it points and faces, how long it is. */
    void leaf(vec3 mid, vec3 D, vec3 F, float size, float dice, float bright) {
      vec3 S = normalize(cross(D, F)), N = cross(S, D);
      float u = position.x, v = position.y;
      vP = mid + size * (D * (u - .4) + S * v * .37 + N * (.10 * v * v - .22 * (u - .3) * (u - .3)) - vec3(0., .12 * u * u, 0.));
      N = normalize(N + S * v * -.35 + D * (u - .3) * .4);
      if (dot(N, cameraPosition - vP) < 0.) N = -N;
      vUv = vec2(v * .5 + .5, u); vDice = dice;
      lightOn(vP, N, .75, vFront, vThrough);
      for (int i = 0; i < ${lamps.length}; i++) {
        vec3 L = LAMPS[i] - vP; float far = dot(L, L), breath = .8 + .2 * sin(uTime * .7 + float(i) * 2.4);
        vec3 t = vec3(1., .63, .27) * uTreeLight * bright * breath * 1.45 / (far + .32); float a = dot(N, L) / sqrt(far);
        vFront += t * max(a, 0.); vThrough += t * (max(-a, 0.) + .12);
      }
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`;
  const COLOUR = /* glsl */ `
    ${HELP}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT}
    uniform sampler2D uLeaf;
    in vec3 vFront, vThrough, vP;
    in vec2 vUv;
    in float vDice;
    out vec4 color;
    void main() {
      vec4 t = texture(uLeaf, vUv);
      float cover = clamp((t.a * (1. + .25 * max(0., log2(max(fwidth(vUv.x), fwidth(vUv.y)) * 256.))) - .5) / max(fwidth(t.a), .06) + .5, 0., 1.);
      if (cover < .06) discard;
      // Early autumn: most of them gold, some still a little green, a few turning.
      vec3 dye = vDice < .55 ? vec3(.62, .37, .060) : vDice < .78 ? vec3(.70, .50, .14) : vDice < .92 ? vec3(.36, .36, .070) : vec3(.62, .22, .050);
      float l = dot(t.rgb, vec3(.4, .5, .1)) / .074;
      vec3 c = dye * (.45 + .55 * l);
      color = vec4(inAir(c * vFront + c * mix(vec3(1.), dye * 1.7, .55) * vThrough * 1.45, vP), cover);
    }`;
  const foliage = act.show(new Mesh(many(grid, index, { aA: [at, 4], aB: [way, 4], aC: [face, 3] }, n), act.material(/* glsl */ `
    in vec4 aA, aB;
    in vec3 aC;
    ${LEAF}
    uniform vec3 uRay;
    uniform float uTouch;
    void main() {
      float s = aB.w, t = uTime;
      vec3 to = aA.xyz - cameraPosition;
      float beside = length(to - uRay * dot(to, uRay)), touch = uTouch * exp(-beside * beside * 1.2), gust = noise(aA.xz * .5 + aA.y * .3 - vec2(t * .5, t * .1));
      // Leaves turn on their stalks: a little always, more when a gust or a hand passes.
      float restless = (.10 + .55 * smoothstep(.35, .9, gust)) * uStill + .7 * touch;
      vec3 wind = vec3(.05 * sin(t * .8 + aA.x * .9), .02 * sin(t * 1.3 + s * 40.), .04 * cos(t * .7 + aA.z)) * uStill;
      vec3 D = normalize(aB.xyz + vec3(sin(t * 2.1 + s * 50.), cos(t * 1.7 + s * 70.), sin(t * 1.9 + s * 90.)) * .22 * restless), F = normalize(aC + vec3(sin(t * 3.1 + s * 30.), 0., cos(t * 2.7 + s * 60.)) * .55 * restless);
      // Right in front of the camera a leaf would only be in the way.
      leaf(aA.xyz + wind * (aA.y - 2.) * .4, D, F, aA.w * smoothstep(.5, 1.5, length(to)), s, 1. + 1.1 * touch);
    }`, COLOUR, { alphaToCoverage: true, side: 2 }, shared)), 0);

  // The lights themselves, and small sparks between the leaves.
  const sparks = act.points([...lamps.map(l => [...l, 2 + rnd()]), ...Array.from({ length: 330 }, () => [...spot(), rnd()])].flat(), /* glsl */ `
    uniform float uTreeLight;
    void place(out vec3 P, out vec3 C, out float S) {
      float s = fract(aA.w), lamp = step(1.5, aA.w);
      P = aA.xyz + .12 * vec3(sin(uTime * .5 + s * 60.), cos(uTime * .4 + s * 80.), sin(uTime * .3 + s * 30.));
      C = mix(vec3(3.2, 1.95, .80) * pow(.5 + .5 * sin(uTime * (.5 + 1.2 * s) + s * 90.), 3.), vec3(3.4, 2.2, 1.0), lamp) * uTreeLight;
      S = mix(.022 + .045 * s * s, .17, lamp);
    }`, { uniforms: shared, order: 6 }), aura = glow(act, { order: 2 });
  // Some let go: they sway down to the lake and lie on it for a while.
  const fallen = Array.from({ length: 170 }, () => { const [x, y, z] = spot(); return [[x, y, z, 0.13 + 0.08 * rnd()], [rnd() * 6.283, 17 + 13 * rnd(), rnd() * 60, rnd()]]; });
  const falling = act.show(new Mesh(many(grid, index, { aA: [fallen.flatMap(f => f[0]), 4], aB: [fallen.flatMap(f => f[1]), 4] }, fallen.length), act.material(/* glsl */ `
    in vec4 aA, aB;
    ${LEAF}
    void main() {
      float s = aB.w, k = fract((uTime * (.35 + .65 * uStill) + aB.z) / aB.y), drop = min(1., k / .62), rest = smoothstep(.60, .66, k), a = aB.x;
      vec3 P = vec3(aA.x, mix(aA.y, .02, drop), aA.z) + vec3(cos(a), 0., sin(a)) * (2.2 * drop + .8 * max(0., k - .62)) + vec3(sin(k * 40. + a), 0., cos(k * 33. + a)) * .32 * drop * (1. - rest);
      P.y = max(P.y, .02 + .55 * smoothstep(3.4, 1.2, length(P.xz - vec2(${ox}., ${oz}.))));
      float turn = a + k * 9., there = smoothstep(0., .04, k) * smoothstep(1., .90, k);
      vec3 D = normalize(mix(vec3(cos(turn), -.4 + .8 * sin(k * 50. + a), sin(turn)), vec3(cos(a), .04, sin(a)), rest)), F = normalize(mix(vec3(sin(turn * 1.3), .7, cos(turn)), vec3(0., 1., .02), rest));
      leaf(P, D, F, aA.w * there, s, 1.);
    }`, COLOUR, { alphaToCoverage: true, side: 2 }, shared)), 0);

  // ---- the island ----
  const rim = a => 1 + 0.13 * Math.sin(a * 2 + 1) + 0.07 * Math.sin(a * 5) + 0.045 * Math.sin(a * 9 + 2);
  const height = (x, z) => { const X = (x - ox) / 1.22, Z = z - oz, r = Math.hypot(X, Z) / rim(Math.atan2(X, Z)) / 3.45; return 0.56 * (1 - r * r) * (1 - 0.35 * r * r) - 0.02 + 0.035 * Math.sin(x * 2.3 + z) * Math.max(0, 1 - r) + 0.03 * Math.sin(z * 3.1 - x) * Math.max(0, 1 - r) - Math.max(0, r - 1) * 0.5; };
  const hidden = `(1. - .55 * exp(-dot(p - vec2(${(ox - 0.35).toFixed(2)}, ${oz + 0.2}), p - vec2(${(ox - 0.35).toFixed(2)}, ${oz + 0.2})) * .9))`;
  const mound = land(film, height, [72, 26], (u, v) => { const a = u * 6.2832, r = 3.9 * Math.max(0.004, v) ** 0.8 * rim(a); return [ox + Math.sin(a) * r * 1.22, oz + Math.cos(a) * r]; }, { edge: 0.17, shut: hidden });
  const blades = [], stone = (x, z) => [[-3.1, 1.9, 0.75], [3.35, 1.3, 0.62], [2.3, -2.2, 0.7]].some(([a, b, r]) => Math.hypot(x - ox - a, z - oz - b) < r);
  while (blades.length < 5200 * film.few) {
    const a = rnd() * 6.283, r = 3.3 * Math.sqrt(rnd()), cx = ox + Math.sin(a) * r * 1.22, cz = oz + Math.cos(a) * r, turn = rnd() * 6.283, dry = rnd() ** 2.5, long = 0.13 + 0.20 * rnd();
    // They stand in tufts.
    for (let k = 0; k < 9; k++) { const x = cx + (rnd() - 0.5) * 0.17, z = cz + (rnd() - 0.5) * 0.17, y = height(x, z); if (y < 0.13 + 0.07 * rnd() || stone(x, z)) continue; blades.push([[x, y - 0.01, z, long * (0.6 + 0.7 * rnd())], [turn + (rnd() - 0.5) * 3, rnd(), Math.min(1, dry + 0.35 * rnd() ** 3), rnd()]]); }
  }
  const meadow = grass(film, blades, { still, shut: hidden });
  const reeds = Array.from({ length: Math.round(34 * film.few) }, () => { const a = rnd() * 6.283, r = (2.75 + 0.45 * rnd()) * rim(a), x = ox + Math.sin(a) * r * 1.22, z = oz + Math.cos(a) * r; return [[x, Math.max(0, height(x, z)) - 0.03, z, 0.34 + 0.40 * rnd()], [rnd() * 6.283, (rnd() - 0.5) * 0.25, rnd(), 0]]; });
  const tufts = plants(film, "tuft", reeds, { still, cut: false, look: "void look(inout Look s) { s.colour = mix(s.colour, vec3(.30, .26, .12), .25 + .5 * vB.x * vB.x) * mix(.35, 1., min(1., vB.y * 1.6)); s.rough = .6; }" });
  const rocks = [plants(film, "mossrock", [[[ox - 3.1, -0.10, oz + 1.9, 1.7], [0.6, 0, 0.3, 0]], [[ox + 2.3, -0.02, oz - 2.2, 1.5], [2.4, 0, 0.6, 0]]], { cut: false, thin: 0 }), plants(film, "greyrock", [[[ox + 3.35, -0.12, oz + 1.3, 1.35], [1.9, 0, 0.8, 0]], [[ox - 1.2, -0.14, oz + 3.3, 0.8], [4.0, 0, 0.8, 0]]], { cut: false, thin: 0 })];

  const all = [wood, twigs, foliage, falling, mound, meadow, tufts, ...rocks, sparks, aura.mesh];
  return {
    id: "tree", from, to, still: when("tree", 4),
    after: [
      [from, ox + 0.75, 6.3, oz + 2.2, ox - 0.4, 6.5, oz - 3], [from + 2.6, ox + 0.3, 5.7, oz + 4.4, ox, 6.1, oz], [when("tree", 1, 0.6), ox - 2.2, 4.1, oz + 11.0, ox, 4.6, oz],
      [when("tree", 3), ox - 1.8, 2.7, oz + 16.4, ox, 3.5, oz], [when("tree", 5, 2), ox - 0.4, 2.15, oz + 20.4, ox, 3.1, oz],
    ],
    gold: T => 1 - smooth(from + 0.1, from + 2.8, T),
    glare: () => 0.4,
    show(on) { for (const o of all) o.visible = on; },
    frame(T) {
      const calmer = smooth(when("chairs", 1), when("chairs", 4), T);
      day.value = smooth(when("sunrise", 1), when("sunrise", 3, 2), T);
      light.value = (0.75 + 0.35 * smooth(when("tree", 1), when("tree", 5), T) - 0.30 * calmer) * (1 - 0.90 * day.value);
      still.value = 1 - 0.72 * calmer * (1 - day.value);
      if (film.treeLight) film.treeLight.value = light.value;
      aura.set(ox, 6.3, oz - 0.5, 9, [1, 0.56, 0.24], light.value * 0.13);
      film.lamp(1, ox, 5.6, oz + 0.7, 1.9, [1, 0.60, 0.25], light.value * 11);
      world.uniforms.uLamp.value[1].set(ox, 3.6, oz + 1, light.value * 5.5);
      world.uniforms.uLampTint.value[1].set(1, 0.6, 0.26);
    },
  };
}
