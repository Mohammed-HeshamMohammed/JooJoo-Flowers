// What grows by the water: scanned pebbles and turf, wet where the lake reaches them, and on them grass and flowers.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3 } from "three";
import { HELP, NOISE } from "../kit.js";
import { LIGHT, thing } from "./real.js";
import { AIR } from "./world.js";

/** A piece of land: height(x, z) over a grid of points at(i, j) -> [x, z]. `edge`: how high above the water the turf begins; `shut`: GLSL, how much of the sky things standing there hide. */
export function land(film, height, [ni, nj], at, { edge = 0.13, shut = "1." } = {}) {
  const { act, stock: { textures } } = film, pos = [], nor = [], index = [], a = new Vector3(), b = new Vector3(), e = 0.04;
  for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
    const [x, z] = at(i / ni, j / nj), y = height(x, z);
    a.set(2 * e, height(x + e, z) - height(x - e, z), 0); b.set(0, height(x, z + e) - height(x, z - e), 2 * e);
    pos.push(x, y, z); nor.push(...b.cross(a).normalize().toArray());
    if (i < ni && j < nj) { const n = j * (ni + 1) + i; index.push(n, n + ni + 1, n + 1, n + 1, n + ni + 1, n + ni + 2); }
  }
  const g = new BufferGeometry();
  g.setIndex(index);
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  return act.show(new Mesh(g, act.material(/* glsl */ `
    out vec3 vN, vP;
    void main() { vN = normal; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT}
    uniform sampler2D uPebble, uPebbleD, uTurf, uTurfD;
    in vec3 vN, vP;
    out vec4 color;
    /** A scan laid out twice, turned, so that nobody sees it repeat. d: its slope along x and z, and how high it is. */
    vec3 laid(sampler2D colour, sampler2D detail, vec2 p, float wide, out vec3 d) {
      mat2 r = rot(1.13);
      vec2 a = p / wide, b = r * p / (wide * 1.27) + 3.7;
      vec3 da = texture(detail, a).rgb, db = texture(detail, b).rgb;
      float w = smoothstep(-.14, .14, noise(p * 1.1 / wide + 21.) - .5 + (db.z - da.z) * .22);
      da.xy = (da.xy * 2. - 1.) * vec2(1., -1.); db.xy = transpose(r) * ((db.xy * 2. - 1.) * vec2(1., -1.));
      d = mix(da, db, w);
      return mix(texture(colour, a).rgb, texture(colour, b).rgb, w);
    }
    float shut(vec2 p) { return ${shut}; }
    void main() {
      if (vP.y < 0.) discard;
      vec2 p = vP.xz;
      vec3 stone, moss, pebble = laid(uPebble, uPebbleD, p, 1.25, stone), turf = laid(uTurf, uTurfD, p, 1.9, moss);
      float wide = noise(p * .7), small = noise(p * 3.1 + 5.), k = smoothstep(-.22, .22, (vP.y - ${edge.toFixed(3)}) * 7. + (wide - .5) * 1.1 + (small - .5) * .5 + (moss.z - stone.z) * .35);
      // Moss and short grass on the scanned soil.
      turf = mix(turf * vec3(.20, .23, .08), dot(turf, vec3(.36)) * mix(vec3(.12, .19, .035), vec3(.24, .29, .070), wide), .45 + .4 * small);
      vec3 c = mix(pebble, turf, k), d = mix(stone, moss, k);
      // Where the water has just been: dark and shining.
      float wet = smoothstep(.085, .012, vP.y - stone.z * .03 + (small - .5) * .03) * (1. - k);
      c *= mix(1., .36, wet);
      vec3 N = normalize(vN + vec3(d.x, 0., d.y) * mix(1.15, .8, k) * mix(1., .55, wet));
      color = vec4(inAir(surface(c, mix(mix(.72, .92, k), .10, wet), 0., N, vP, mix(.40, 1., d.z) * shut(p), 0.), vP), 1.);
    }`, {}, { uPebble: { value: textures["pebble-c"] }, uPebbleD: { value: textures["pebble-d"] }, uTurf: { value: textures["turf-c"] }, uTurfD: { value: textures["turf-d"] } })), 0);
}

/** Copies of a small shape, with numbers for each: { name: [array, how many] }. */
export function many(position, index, data, count) {
  const g = new InstancedBufferGeometry();
  g.setIndex(index);
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  for (const [name, [list, n]] of Object.entries(data)) g.setAttribute(name, new InstancedBufferAttribute(list instanceof Float32Array ? list : new Float32Array(list), n));
  g.instanceCount = count;
  return g;
}

/** Grass. Each blade: [x, y, z, how long], [which way it bends, how much, how dry, chance]. */
export function grass(film, blades, { still = { value: 1 }, shut = "1." } = {}) {
  const { act } = film, strip = [0, -1, 0, 0, 1, 0, 0.28, -1, 0, 0.28, 1, 0, 0.56, -1, 0, 0.56, 1, 0, 0.8, -1, 0, 0.8, 1, 0, 1, 0, 0], index = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6, 5, 7, 6, 6, 7, 8];
  const mesh = act.show(new Mesh(many(strip, index, { aA: [blades.flatMap(b => b[0]), 4], aB: [blades.flatMap(b => b[1]), 4] }, blades.length), act.material(/* glsl */ `
    ${HELP} ${NOISE}
    #define DITHER (aA.xz * 517.)
    in vec4 aA, aB;
    ${AIR} ${LIGHT}
    uniform float uStill;
    out vec3 vC, vThrough, vP;
    float shut(vec2 p) { return ${shut}; }
    void main() {
      float u = position.x, v = position.y, t = uTime, bend = .25 + 1.35 * aB.y, s = aB.w;
      // The wind goes over the meadow in waves; every blade answers a little differently.
      float gust = noise(aA.xz * .35 - vec2(t * .55, t * .12)), sway = (gust - .35) * .9 * uStill + .10 * sin(t * (1.6 + s) + s * 40.) * (.3 + .7 * uStill);
      vec3 D = vec3(cos(aB.x), 0., sin(aB.x)), S = vec3(-D.z, 0., D.x), up = vec3(0., 1., 0.);
      float a = bend * u;
      vec3 T = up * cos(a) + D * sin(a), N = up * sin(a) - D * cos(a);
      vP = aA.xyz + aA.w * (up * sin(a) + D * (1. - cos(a))) / bend + vec3(.8, -.18, .25) * sway * u * u * aA.w;
      vec3 V = normalize(cameraPosition - vP), wide = normalize(mix(S, normalize(cross(T, V)) * sign(dot(cross(T, V), S) + 1e-4), .45));
      vP += wide * v * ${film.few < 1 ? "1.4" : "1."} * (.0042 + .0036 * s) * (1. - .75 * u * u) * (.6 + aA.w * 1.6);
      if (dot(N, V) < 0.) N = -N;
      N = normalize(N + S * v * .45 + up * .45);
      vec3 front, through, deep = mix(vec3(.030, .044, .012), vec3(.060, .050, .024), aB.z), tip = mix(mix(vec3(.105, .165, .034), vec3(.175, .215, .060), s), vec3(.36, .29, .135), aB.z * aB.z);
      lightOn(vP, N, mix(.22, 1., u) * shut(aA.xz), front, through);
      vec3 c = mix(deep, tip, smoothstep(0., .85, u));
      vC = c * front + around(reflect(-V, N), .5) * (.03 + .35 * pow(1. - max(dot(N, V), 0.), 5.)) * u;
      vThrough = c * vec3(1.25, 1.25, .55) * through * .95;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT}
    in vec3 vC, vThrough, vP;
    out vec4 color;
    void main() { color = vec4(inAir(vC + vThrough, vP), 1.); }`, {}, { uStill: still })), 0);
  mesh.userData.all = blades.length;
  return mesh;
}

/** Scanned plants or stones. Each: [x, y, z, how large], [turned, leaning, chance, when it opens]. `open`: how far the morning has opened them. */
export function plants(film, model, list, { still = { value: 0 }, open = { value: 1 }, cut = true, thin = 0.9, high = 1, low = 0.2, look = "", shade = false, both = true, deform = "", seen = "", each = "" } = {}) {
  const mesh = thing(film, model, {
    many: { aA: [list.flatMap(l => l[0]), 4], aB: [list.flatMap(l => l[1]), 4] }, count: list.length, cut, thin, both, shade,
    uniforms: { uStill: still, uOpen: open }, each: `in vec4 aA, aB; uniform float uStill, uOpen; out vec4 vB; ${each}`, seen: `in vec4 vB; ${seen}`,
    place: /* glsl */ `
    void place(inout vec3 p, inout vec3 n) {
      float open = ease(clamp((uOpen * 1.5 - aB.w) * 2.1, 0., 1.)), h = max(0., p.y) / ${high.toFixed(2)}, s = aB.z;
      vB = vec4(s, h, open, aB.w);
      ${deform}
      p.xz = rot(aB.x) * p.xz; n.xz = rot(aB.x) * n.xz;
      p.xy = rot(aB.y) * p.xy; n.xy = rot(aB.y) * n.xy;
      p *= aA.w * mix(${low.toFixed(2)}, 1., open);
      float gust = noise(aA.xz * .35 - vec2(uTime * .55, uTime * .12));
      p += vec3(.8, -.1, .25) * ((gust - .35) * .16 + .012 * sin(uTime * (1.4 + s) + s * 50.)) * uStill * h * h * aA.w;
      p += aA.xyz;
    }`,
    ...(look && { look }),
  });
  mesh.userData.all = list.length;
  return mesh;
}
