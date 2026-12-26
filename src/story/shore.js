// The words that have to wait: two empty chairs by the water, with a lantern between them. Then the night ends, and everything around them opens.
import { BufferAttribute, BufferGeometry, Mesh } from "three";
import { copies } from "../flowers.js";
import { HELP, NOISE, random, smooth } from "../kit.js";
import { grass, land, many, plants } from "./ground.js";
import { LANTERN, SEATS } from "./places.js";
import { LIGHT, made, Shade, thing } from "./real.js";
import { END, when } from "./words.js";
import { AIR } from "./world.js";

const water = x => -79.3 + 0.38 * Math.sin(x * 0.55 + 0.5) + 0.18 * Math.sin(x * 1.3 + 2) - 0.03 * x * x * 0.4;
const ground = (x, z) => { const d = z - water(x); return d < 0 ? d * 0.3 : 0.40 * (1 - Math.exp(-d * 0.8)) + 0.012 * d + 0.030 * Math.sin(x * 1.9 + z * 0.7) * smooth(0, 1.5, d) + 0.022 * Math.sin(z * 2.3 - x * 0.8) * smooth(0, 1.5, d); };
const S = SEATS[2], APART = 0.86, TURN = 0.15, STUMP = [0, S + 0.02], TOP = 0.47;

/** A blanket thrown over the round top of a chair's back: a little askew, short in front, hanging free behind. */
function blanket() {
  const W = 30, L = 72, at = [], uv = [], index = [], LONG = 1.0, WIDE = 0.43, FRONT = 0.34, OVER = 0.085;
  for (let j = 0; j <= L; j++) for (let i = 0; i <= W; i++) {
    const u = i / W - 0.5, s = (j / L) * LONG + 0.045 * u, hang = smooth(FRONT + OVER, LONG, s), x = u * WIDE * (1 - 0.10 * hang) - 0.035 + 0.030 * hang;
    // The top of the back is round: at the sides the cloth lies lower.
    const top = 1.040 - 1.5 * x * x, back = -0.296 - (top - 0.30) * 0.262;
    let y, z;
    if (s < FRONT) { const d = FRONT - s; y = top - d * 0.968; z = back + d * 0.254 + 0.024; }
    else if (s < FRONT + OVER) { const a = ((s - FRONT) / OVER) * Math.PI; y = top + Math.sin(a) * 0.014; z = back - 0.003 + Math.cos(a) * 0.027; }
    else { const d = s - FRONT - OVER; y = top - d; z = back - 0.030 + 0.012 * smooth(0, 0.25, d); }
    // Folds begin where it hangs free, and grow deeper below.
    z -= hang * (0.016 + 0.026 * Math.sin(i * 0.62 + 0.6 + 0.6 * Math.sin(j * 0.04)) + 0.009 * Math.sin(i * 1.55 + j * 0.06)) + 0.004 * Math.sin(j * 0.42 + i * 0.35);
    at.push(x + 0.010 * hang * Math.cos(i * 0.62), y + 0.014 * hang * Math.sin(i * 0.31 + 1), z); uv.push(i / W, j / L);
    if (i < W && j < L) { const n = j * (W + 1) + i; index.push(n, n + 1, n + W + 1, n + 1, n + W + 2, n + W + 1); }
  }
  const g = new BufferGeometry();
  g.setIndex(index); g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.computeVertexNormals();
  return made(g, { rough: 0.95 });
}

export function shore(film) {
  const { act, world, few } = film, rnd = random(83), from = when("tree", 4), to = END + 1;
  const bloom = { value: 0 }, still = { value: 1 }, flame = film.lantern;
  film.treeLight = { value: 0.6 };
  const box = (x, z, w, d) => `exp(-pow(abs((p.x - ${x.toFixed(2)}) / ${w.toFixed(2)}), 3.) - pow(abs((p.y - ${z.toFixed(2)}) / ${d.toFixed(2)}), 3.))`;
  // Where the sky does not get to: under the chairs, around the stump.
  const shut = `((1. - .62 * ${box(-APART, S, 0.42, 0.52)}) * (1. - .62 * ${box(APART, S, 0.42, 0.52)}) * (1. - .55 * ${box(0, STUMP[1], 0.40, 0.40)}))`;

  // ---- the bank ----
  const bank = land(film, ground, [150, 84], (u, v) => { const t = u * 2 - 1; return [21 * Math.sign(t) * Math.abs(t) ** 1.45, -80.6 + 21.4 * v ** 1.35]; }, { edge: 0.20, shut });
  const taken = (x, z) => Math.min(Math.hypot(x, z - STUMP[1]) - 0.29, ...[-1, 1].map(s => Math.max(Math.abs(x - s * APART) - 0.36, Math.abs(z - S) - 0.46)));
  const blades = [];
  while (blades.length < 30000 * few) {
    const z0 = -69.9 - 9.3 * rnd() ** 0.72, x0 = (rnd() + rnd() - 1) * (3.6 + (z0 + 70.2) * -0.85) * (few < 1 ? 0.74 : 1), turn = rnd() * 6.283, dry = rnd() ** 4, long = 0.12 + 0.18 * rnd() + 0.10 * rnd() ** 4;
    for (let k = 0; k < 10; k++) {
      const x = x0 + (rnd() - 0.5) * 0.19, z = z0 + (rnd() - 0.5) * 0.19, d = z - water(x);
      if (d < 0.62 + 0.45 * rnd()) continue;
      blades.push([[x, ground(x, z) - 0.012, z, long * (0.55 + 0.75 * rnd()) * (taken(x, z) < 0 ? 0.42 : 1) * smooth(0.4, 1.5, d)], [turn + (rnd() - 0.5) * 3.2, rnd(), Math.min(1, dry + 0.4 * rnd() ** 3), rnd()]]);
    }
  }
  const meadow = grass(film, blades, { still, shut });
  // Taller grass by the water, and a few stones.
  const reeds = [];
  while (reeds.length < 46 * few) { const x = (rnd() < 0.5 ? -1 : 1) * (1.9 + 7.5 * rnd()), z = water(x) + 0.35 + 0.8 * rnd(); reeds.push([[x, ground(x, z) - 0.03, z, 0.42 + 0.42 * rnd()], [rnd() * 6.283, (rnd() - 0.5) * 0.25, rnd(), 0]]); }
  const tufts = plants(film, "tuft", reeds, { still, cut: false, look: "void look(inout Look s) { s.colour = mix(s.colour, vec3(.30, .26, .12), .25 + .5 * vB.x * vB.x) * mix(.35, 1., min(1., vB.y * 1.6)); s.rough = .6; }" });
  const by = (x, off, size, turn, sunk) => { const z = water(x) + off; return [[x, ground(x, z) - sunk, z, size], [turn, 0, rnd(), 0]]; };
  const rocks = [plants(film, "mossrock", [by(-3.7, 0.55, 1.5, 0.4, 0.16), by(5.4, 0.35, 2.1, 2.2, 0.20)], { cut: false, thin: 0 }), plants(film, "greyrock", [by(2.55, 0.10, 1.05, 1.2, 0.10), by(-2.3, -0.10, 0.7, 3.1, 0.08), by(-6.6, 0.2, 1.7, 5.0, 0.14)], { cut: false, thin: 0 })];

  // ---- the chairs, the stump, the lantern, the cups ----
  const stand = (mesh, x, z, turn, size = [1, 1, 1], y = ground(x, z)) => { mesh.position.set(x, y, z); mesh.rotation.y = turn; mesh.scale.set(...size); return mesh; };
  const old = "void look(inout Look s) { s.rough = max(.55, s.rough); s.ao = mix(.6, 1., smoothstep(.0, .35, vAt.y)); }";
  const chairs = [-1, 1].map(s => stand(thing(film, "chair", { look: old, shade: true }), s * APART, S, Math.PI - s * TURN));
  const cloth = thing(film, blanket(), {
    shade: true, both: true, thin: 0.25, look: /* glsl */ `
    void look(inout Look s) {
      // Wool: broad bands, thin lines beside them, and the threads.
      float t = vUv.y * 1.02, k = fract(t * 5.2 + .1), band = smoothstep(.0, .03, k) - smoothstep(.40, .43, k), line = smoothstep(.012, .004, abs(k - .52)) + smoothstep(.012, .004, abs(k - .90));
      vec3 cream = vec3(.62, .53, .41), blue = vec3(.085, .115, .215), rust = vec3(.42, .175, .070);
      vec2 w = vUv * vec2(150., 380.); float near = smoothstep(1.2, .3, max(fwidth(w.x), fwidth(w.y))), weave = mix(.5, .5 + .5 * sin(w.x * 3.14159) * sin(w.y * 3.14159 + 1.57 * mod(floor(w.x), 2.)), near);
      s.colour = mix(mix(cream, blue, band), rust, line) * (.72 + .45 * weave) * (.9 + .2 * noise(vUv * vec2(24., 60.)));
      s.ao = .8; s.N = normalize(s.N + (vec3(noise(vUv * 70.), noise(vUv * 70. + 9.), noise(vUv * 70. + 21.)) - .5) * .35);
    }` });
  cloth.position.copy(chairs[0].position); cloth.rotation.copy(chairs[0].rotation);
  const foot = ground(...STUMP), stump = stand(thing(film, "stump", { shade: true, look: "void look(inout Look s) { s.rough = .92; s.ao = mix(.5, 1., smoothstep(.25, .8, vAt.y)); }" }), 0, STUMP[1], 0.7, [0.335, (TOP + 0.12) / 0.93, 0.335], foot - 0.13);
  const top = foot + TOP, LAMP = LANTERN;
  const lantern = stand(thing(film, "lantern", { shade: true, seen: "uniform float uFlame;", uniforms: { uFlame: flame }, look: /* glsl */ `
    void look(inout Look s) {
      s.rough = clamp(s.rough, .22, .8);
      // The glass: lit up from inside.
      if (abs(vPiece - 2.) < .5) { float h = vAt.y * 2.05; s.colour = vec3(.05, .055, .06); s.metal = 0.; s.rough = .08; s.glow = vec3(1., .52, .17) * uFlame * (.32 + 1.5 * exp(-pow((h - .40) * 6.5, 2.))) * (.55 + .45 * abs(dot(s.N, normalize(cameraPosition - vP)))); }
    }` }), LAMP[0], LAMP[2], 0.5, [1, 1, 1], top - 0.004);
  const cups = [[-0.165, 0.10, 2.6], [0.17, 0.075, 0.5]].map(([x, z, turn]) => stand(thing(film, "cup", { shade: true, look: "void look(inout Look s) { s.colour *= .92; s.rough = .16; }" }), x, STUMP[1] + z, turn, [0.135, 0.135, 0.135], top - 0.002));
  const steam = act.points(cups.flatMap(({ position: { x, y, z } }) => Array.from({ length: 34 }, () => [x, y + 0.05, z, rnd()])).flat(), /* glsl */ `
    uniform float uFlame;
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, k = fract(uTime * .11 + s), a = s * 40. + uTime * .5;
      P = aA.xyz + vec3(sin(a + k * 4.) * .022 * k + .03 * k * k, k * .23, cos(a * .8 + k * 3.) * .022 * k);
      C = vec3(.60, .48, .40) * .055 * uFlame * smoothstep(0., .15, k) * smoothstep(1., .35, k);
      S = .020 + .045 * k;
    }`, { uniforms: { uFlame: flame }, order: 7 });

  // ---- the flowers: low and shut in the dark, open in the sun ----
  const spots = [], place = (n, near, wide, apart) => {
    n = Math.round(n * few);
    const list = [];
    for (let tries = 0; list.length < n && tries < 9000; tries++) {
      const z = near - (near + 79.0) * rnd() ** 0.85, x = (rnd() < 0.5 ? -1 : 1) * (0.1 + wide * rnd() ** 1.15), d = z - water(x);
      if (d < 0.75 || taken(x, z) < 0.10 || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < Math.max(apart, s[2]))) continue;
      spots.push([x, z, apart]);
      // The view to the lake stays free.
      list.push({ x, z, y: ground(x, z), low: Math.abs(x) < 1.9 && z < -75.5 ? 0.72 : 1, at: 0.5 * ((z + 79) / 9) + 0.28 * rnd() });
    }
    return list;
  };
  const row = (list, small, large, lean) => list.map(p => [[p.x, p.y - 0.02, p.z, (small + (large - small) * rnd()) * p.low], [rnd() * 6.283, (rnd() - 0.5) * lean, rnd(), p.at]]);
  const shutting = "s.colour *= mix(vec3(.40, .46, .34), vec3(1.), smoothstep(.2, .9, vB.z));";
  // Lupins stand in families; the lower half of the scanned bush is under the grass.
  const families = place(17, -71.2, 6.8, 0.75).flatMap(p => Array.from({ length: 2 + Math.floor(3 * rnd()) }, () => { const a = rnd() * 6.283, r = 0.10 + 0.22 * rnd(), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; return { ...p, x, z, y: ground(x, z) }; })).filter(p => taken(p.x, p.z) > 0.05 && p.z - water(p.x) > 0.7);
  const lupines = plants(film, "lupine", families.map(p => { const size = (0.46 + 0.30 * rnd()) * p.low; return [[p.x, p.y - size * 0.40, p.z, size], [rnd() * 6.283, (rnd() - 0.5) * 0.22, rnd(), p.at]]; }), { still, open: bloom, low: 0.62, thin: 0.8, look: `
    void look(inout Look s) {
      float l = dot(s.colour, vec3(.3, .6, .1)), leaf = smoothstep(-.01, .05, s.colour.g - s.colour.b);
      vec3 spike = mix(s.colour * vec3(1.35, 1.10, 1.30), l * vec3(2.4, 1.35, 1.95), smoothstep(.62, .80, vB.x));
      s.colour = mix(spike, l * mix(vec3(.50, .62, .20), vec3(.70, .72, .30), noise(vAt.xz * 9.)), leaf);
      s.rough = .62; s.ao = mix(.16, 1., smoothstep(.34, .85, vB.y)); ${shutting}
    }` });
  // The same scan three times: white with a golden middle, golden all over, lilac.
  const daisies = plants(film, "daisy", row(place(250, -70.6, 6.8, 0.145), 0.27, 0.47, 0.35), { still, open: bloom, low: 0.40, thin: 0.9, look: `
    void look(inout Look s) {
      float white = smoothstep(.10, .02, abs(s.colour.r - s.colour.b)) * smoothstep(.12, .30, s.colour.b), l = dot(s.colour, vec3(.33));
      vec3 dye = vB.x < .52 ? vec3(1.) : vB.x < .74 ? vec3(1.10, .62, .075) : vec3(.62, .44, .98);
      s.colour = mix(s.colour * (l < .3 ? vec3(.62, .66, .40) : vec3(1.)), l * dye, white);
      s.rough = .65; s.ao = mix(.30, 1., vB.y); ${shutting}
    }` });
  // Cosmos: a scanned flower on a stalk of its own.
  const COSMOS = place(210, -70.5, 6.6, 0.135).map(p => { const high = (0.25 + 0.27 * rnd()) * p.low; return [[p.x, p.y, p.z, high], [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.4, rnd(), p.at]]; }), pair = { aA: [COSMOS.flatMap(c => c[0]), 4], aB: [COSMOS.flatMap(c => c[1]), 4] };
  const STALK = /* glsl */ `
    float opening() { return ease(clamp((uOpen * 1.5 - aB.w) * 2.1, 0., 1.)); }
    /** The end of the stalk, and which way the flower looks: up, and a little to the sun. */
    vec3 head(float open, out vec3 F) {
      float s = aB.z, gust = noise(aA.xz * .35 - vec2(uTime * .55, uTime * .12)), sway = ((gust - .35) * .5 + .06 * sin(uTime * (1.4 + s) + s * 50.)) * uStill, high = aA.w * mix(.45, 1., open);
      F = normalize(vec3(aB.x * .8 + .30 * sway + .06, 1., aB.y * .7 - .42 * open + .20));
      return aA.xyz + vec3(aB.x * high * .6 + .18 * sway * high, high, aB.y * high * .5);
    }`;
  const cosmos = thing(film, "cosmos", { many: pair, count: COSMOS.length, both: true, thin: 1.1, uniforms: { uOpen: bloom, uStill: still }, seen: "in vec3 vB;", each: `in vec4 aA, aB; uniform float uOpen, uStill; out vec3 vB; ${STALK}`, place: /* glsl */ `
    void place(inout vec3 p, inout vec3 n) {
      float open = opening(), r = length(p.xz), size = .095 + .035 * fract(aB.z * 7.3);
      vec3 F, P = head(open, F), R = normalize(cross(F, vec3(sin(aB.z * 20.), .1, cos(aB.z * 20.)))), Q = cross(R, F);
      // Shut, the petals stand up around the middle.
      float a = (1. - open) * 1.05 * smoothstep(.05, .5, r); vec2 o = p.xz / max(r, 1e-3);
      p = vec3(o.x * r * cos(a), p.y + r * sin(a), o.y * r * cos(a));
      vB = vec3(aB.z, r, open);
      p = P + (R * p.x + F * (p.y - .12) + Q * p.z) * size * mix(.55, 1., open); n = R * n.x + F * n.y + Q * n.z;
    }`, look: `
    void look(inout Look s) {
      // Scanned in dark red; here they are rose, pale pink and white.
      float petal = smoothstep(.0, .06, s.colour.r - s.colour.g), l = dot(s.colour, vec3(.5, .2, .3));
      vec3 dye = vB.x < .45 ? vec3(1.02, .40, .60) : vB.x < .75 ? vec3(1.05, .68, .78) : vec3(1.05, .95, .97);
      s.colour = mix(s.colour, dye * (.16 + 2.3 * l) / (1. + 1.35 * l) * mix(vec3(.62, .30, .42), vec3(1.), smoothstep(.10, .34, vB.y)), petal);
      s.rough = .55; ${shutting}
    }` });
  const stalks = act.show(new Mesh(many([0, -1, 0, 0, 1, 0, 0.25, -1, 0, 0.25, 1, 0, 0.5, -1, 0, 0.5, 1, 0, 0.75, -1, 0, 0.75, 1, 0, 1, -1, 0, 1, 1, 0], [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6, 6, 7, 8, 7, 9, 8], pair, COSMOS.length), act.material(/* glsl */ `
    ${HELP} ${NOISE}
    #define DITHER (aA.xz * 517.)
    in vec4 aA, aB;
    uniform float uOpen, uStill;
    ${AIR} ${LIGHT} ${STALK}
    out vec3 vC, vP;
    void main() {
      float u = position.x, open = opening();
      vec3 F, top = head(open, F), base = aA.xyz - vec3(0., .02, 0.), mid = mix(base, top, .55) + vec3(0., aA.w * .10, 0.), front, through;
      vP = mix(mix(base, mid, u), mix(mid, top, u), u);
      vec3 V = normalize(cameraPosition - vP), S = normalize(cross(top - base, V));
      vP += S * position.y * .0030 * (1.15 - .4 * u);
      lightOn(vP, normalize(V + S * position.y * .7), mix(.3, 1., u), front, through);
      vC = vec3(.085, .150, .040) * (front + .4 * through);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT}
    in vec3 vC, vP;
    out vec4 color;
    void main() { color = vec4(inAir(vC, vP), 1.); }`, {}, { uOpen: bloom, uStill: still })), 0);
  // Between them, very small ones: a few petals each, cupped.
  const tiny = [];
  while (tiny.length < 2200 * few) { const z = -70.4 - 8.8 * rnd() ** 0.8, x = (rnd() + rnd() - 1) * 9; if (z - water(x) < 0.75 || taken(x, z) < 0) continue; tiny.push([[x, ground(x, z) + 0.05 + 0.13 * rnd(), z, 0.009 + 0.010 * rnd()], [rnd() - 0.5, rnd() - 0.5, rnd(), 0.5 * ((z + 79) / 9) + 0.35 * rnd()]]); }
  const petals = [], wings = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, n = petals.length / 3; for (const [r, w] of [[0.08, 0], [0.62, -0.42], [0.62, 0.42], [1, -0.20], [1, 0.20]]) petals.push(Math.cos(a + w) * r, r * r * 0.30 + (w ? 0.10 : 0), Math.sin(a + w) * r); wings.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); }
  const carpet = act.show(new Mesh(many(petals, wings, { aA: [tiny.flatMap(t => t[0]), 4], aB: [tiny.flatMap(t => t[1]), 4] }, tiny.length), act.material(/* glsl */ `
    ${HELP} ${NOISE}
    #define DITHER (aA.xz * 517.)
    in vec4 aA, aB;
    uniform float uOpen;
    ${AIR} ${LIGHT}
    out vec3 vC, vP;
    void main() {
      float open = ease(clamp((uOpen * 1.5 - aB.w) * 2.4, 0., 1.)), s = aB.z, r = length(position.xz);
      vec3 F = normalize(vec3(aB.x, 1., aB.y - .2)), R = normalize(cross(F, vec3(.2, .1, 1.))), Q = cross(R, F), front, through;
      vP = aA.xyz + (R * position.x + F * position.y + Q * position.z) * aA.w * open + vec3(.012 * sin(uTime + aA.x * 2.), 0., 0.);
      vec3 N = normalize(F - (R * position.x + Q * position.z) * .5);
      if (dot(N, cameraPosition - vP) < 0.) N = -N;
      lightOn(vP, N, .9, front, through);
      vec3 c = s < .42 ? vec3(.86, .84, .82) : s < .72 ? vec3(.36, .33, .84) : s < .88 ? vec3(.92, .62, .10) : vec3(.88, .42, .55);
      vC = mix(vec3(.90, .55, .06), c, smoothstep(.15, .40, r)) * (front + .8 * through);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT}
    in vec3 vC, vP;
    out vec4 color;
    void main() { color = vec4(inAir(vC, vP), 1.); }`, { side: 2 }, { uOpen: bloom })), 0);

  cosmos.userData.all = stalks.userData.all = COSMOS.length;
  carpet.userData.all = tiny.length;

  // ---- a few birds, far away, when it is light ----
  const wing = new BufferGeometry(), birds = Array.from({ length: 7 }, (_, i) => [[(i % 2 ? 1 : -1) * Math.ceil(i / 2) * (1.7 + 0.5 * rnd()), -Math.ceil(i / 2) * (0.5 + 0.4 * rnd()), Math.ceil(i / 2) * 1.4, 0.55 + 0.12 * rnd()], [rnd(), 0, 0, 0]]);
  wing.setIndex([0, 1, 2, 0, 2, 3]);
  wing.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, -0.22, 0, 0, 0.30, 1, 0, 0.12, 0.55, 0, -0.14]), 3));
  const pairs = birds.flatMap(([p, q]) => [[p, [...q.slice(0, 1), 1, 0, 0]], [p, [...q.slice(0, 1), -1, 0, 0]]]);
  const flock = act.show(new Mesh(copies(wing, pairs), act.material(/* glsl */ `
    ${HELP}
    uniform float uFly;
    in vec4 aA, aB;
    void main() {
      float beat = sin(uTime * 5.2 + aB.x * 9.) * smoothstep(-.25, .35, sin(uTime * .8 + aB.x * 7.)), x = abs(position.x);
      vec3 p = vec3(position.x * aB.y, x * (.18 + .62 * beat) - x * x * .30, position.z) * aA.w;
      p.xz = rot(-1.25) * p.xz;
      vec3 mid = vec3(-46. + 92. * uFly, 17. + 5. * uFly + .5 * sin(uTime * .5), -150.) + aA.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(mid + p, 1.);
    }`, /* glsl */ `
    precision highp float;
    uniform vec3 uMid;
    out vec4 color;
    void main() { color = vec4(uMid * .32, 1.); }`, {}, { uFly: { value: 0 } })), 0);

  const all = [bank, meadow, tufts, ...rocks, ...chairs, cloth, stump, lantern, ...cups, steam, lupines, daisies, cosmos, stalks, carpet], sun = when("sunrise");
  // Grass and small flowers are too far from the water to be seen in it.
  for (const o of [meadow, lupines, daisies, cosmos, stalks, carpet]) o.layers.set(3);
  const shade = new Shade(film, [0, 0.35, S + 0.6], 5.2);
  act.trash.push(shade);
  return {
    id: "chairs", from, to, still: when("chairs", 4),
    after: [
      [when("tree", "end", -0.4), 0, 2.15, S + 1.2, 0, 2.6, -100], [when("chairs", 1, 1), 0.12, 1.95, S + 4.6, 0, 3.0, -100], [when("chairs", 3), 0.05, 1.86, S + 6.6, 0, 3.25, -100], [when("chairs", "end", -6), 0, 1.84, S + 7.0, 0, 3.3, -100],
      [when("sunrise", 1), 0, 1.86, S + 7.05, 0.2, 3.4, -100], [when("sunrise", 3), 0.1, 2.1, S + 7.7, 0.5, 2.7, -100], [when("sunrise", 5, 2), 0, 2.45, S + 8.4, 0.8, 1.5, -100], [END, 0, 2.95, S + 9.0, 0.9, 1.0, -100],
    ],
    glare: T => 0.45 - 0.22 * smooth(sun, when("sunrise", 3), T),
    show(on) { for (const o of all) o.visible = on; flock.visible = on; if (!on) shade.off(); },
    frame(T) {
      const calmer = smooth(when("chairs", 1), when("chairs", 4), T), day = smooth(sun, when("sunrise", 2), T), t = act.uniforms.uTime.value;
      still.value = 1 - 0.75 * calmer * (1 - day);
      bloom.value = smooth(when("sunrise", 1, 1.5), when("sunrise", 4), T);
      flame.value = smooth(when("chairs", 1, 0.5), when("chairs", 2, 2), T) * (1 - 0.75 * smooth(when("sunrise", 1), when("sunrise", 3), T)) * (0.94 + 0.06 * Math.sin(t * 7) * Math.sin(t * 4.3));
      film.lamp(2, LAMP[0] + 0.004 * Math.sin(t * 5.1), LAMP[1], LAMP[2], 0.14, [1, 0.56, 0.21], flame.value * 0.80);
      // The moon's shadows fade out before the sun's come.
      const dawn = world.uniforms.uDawn.value.x, sunny = dawn > 0.02;
      shade.draw(sunny);
      act.uniforms.uShadeOn.value.set(sunny ? 0 : 1 - smooth(sun - 2, sun + 3, T), smooth(0.02, 0.3, dawn), sunny ? 0.0022 : 0.0014, 0);
      const fly = (T - when("sunrise", 2)) / (END - when("sunrise", 2) + 6);
      flock.visible = fly > 0;
      flock.material.uniforms.uFly.value = fly;
    },
  };
}
