// A winter night. Two people sit by their tent on an island in a lake, and above them hang curtains of light, woven from phrases.
import { AdditiveBlending, BufferAttribute, BufferGeometry, LatheGeometry, Mesh, PlaneGeometry, SphereGeometry, Vector2 } from "three";
import { Act, HELP, instanced, NOISE, random, wide, writer } from "../kit.js";

const HIGH = 6.4, FOLDS = 3;

const CURTAIN = /* glsl */ `
  /** A point on curtain k: u from its left end to its right one, v from its lower edge (0) to the top (1). They hang all around. */
  vec3 hang(float k, float u, float v) {
    float t = max(uT, uTime), behind = step(1.5, k), a = mix(k < .5 ? .12 : -.5, 2.95, behind) + (u - .5) * (2.5 + .25 * k) + .06 * sin(u * 14. + t * .18 + k);
    float r = 16.5 + 3.4 * k - 4. * behind + 1.9 * sin(u * 9. + t * .22 + k * 2.) + .8 * sin(u * 21. - t * .35 + k * 5.) + 1.6 * v;
    return vec3(sin(a) * r, 4.6 + 1.7 * k * (1. - .6 * behind) + 1.1 * sin(u * 7. + k * 1.7 + t * .15) + .25 * sin(u * 31. + t * .5) + v * ${HIGH.toFixed(1)}, -cos(a) * r);
  }
  /** How bright it is there: rays that wander along it and fade upwards. */
  float ray(float k, float u, float v) {
    float t = max(uT, uTime), x = u * 44. + k * 9., r = .5 + .5 * sin(x + 2.1 * sin(x * .37 + t * .5) + t * .55), fine = .5 + .5 * sin(x * 3.1 - t * .8 + 1.7 * sin(x * .9 + t * .3));
    float on = smoothstep(1.2 + k * 1.3 + abs(u - .5) * 5., 5.2 + k * 1.3 + abs(u - .5) * 5., uT);
    return on * (.20 + .80 * r * mix(.55, 1., fine)) * pow(max(0., 1. - v), 1.25) * smoothstep(0., .10, v) * smoothstep(0., .1, u) * smoothstep(1., .9, u);
  }
  vec3 dye(float v) { return mix(mix(vec3(.10, 1.05, .42), vec3(.06, .72, .74), smoothstep(.05, .38, v)), vec3(.62, .16, 1.05), smoothstep(.28, .85, v)); }
`;
/** The light the curtains throw on the snow. */
const SHEEN = /* glsl */ `float sheen() { return smoothstep(2., 9., uT) * (.85 + .15 * sin(uTime * .7)); }`;
const WARM = "vec3(-.35, .62, .30)"; // the lamp in the tent

export default stage => {
  const act = new Act(stage, {
    bloom: [0.12, 0.26], threshold: 0.45, radius: 0.7, reach: [2.6, 9.6], polar: [0.95, 1.655], spin: 0.3,
    shots: [
      [0, 0.8, 0, 3.5, 40, 10, 0.3],
      [4, 1.6, 0, 4.6, 24, 1, 0.3],
      [8, 4.0, 0, 7.2, 3, -20, 0.12],
      [12.4, 4.0, 0, 8.4, -13, -19, 0.1],
      [18, 1.95, 0, 9.2, 5, -5, 0.05],
    ],
  });
  act.sky(/* glsl */ `
    ${SHEEN}
    vec3 sky(vec3 d) {
      bool water = d.y < 0.;
      if (water) { d.y = -d.y; float k = 1. / (d.y + .04); d.y = abs(d.y + .004 * sin(k * 6. + uTime * 1.1)); d.x += .003 * sin(k * 9. + d.x * 30. + uTime * 1.5); }
      float az = atan(d.x, d.z), h = max(d.y, 0.);
      vec2 m = vec2(cos(az), sin(az));
      vec3 c = mix(vec3(.012, .034, .060), vec3(.002, .005, .018), smoothstep(0., .55, h)) + vec3(.008, .085, .050) * sheen() * exp(-h * 4.);
      c += stars(d, 80.) * vec3(.85, .92, 1.) + stars(d.zxy, 130.) * .5;
      // Mountains with snow on the sides that catch the light.
      float ridge = .10 + .13 * noise(m * 2.3 + 2.) + .05 * noise(m * 6.5) + .018 * noise(m * 19.) + .006 * noise(m * 60.), low = .055 + .05 * noise(m * 3.7 + 9.) + .012 * noise(m * 23.);
      float snow = smoothstep(.02, .10, h - low * .8) * smoothstep(.42, .58, noise(vec2(az * 26. + h * 38., h * 60.)) * .7 + .3 * noise(m * 90. + h * 40.));
      c = mix(c, mix(vec3(.006, .013, .026), vec3(.040, .070, .110) + vec3(.02, .17, .11) * sheen(), snow), smoothstep(.002, -.002, d.y - ridge));
      c = mix(c, vec3(.003, .009, .014) + vec3(.001, .008, .006) * sheen(), smoothstep(.002, -.002, d.y - low));
      return water ? c * vec3(.55, .62, .70) : c;
    }`);

  const rnd = random(19), { fit, fill } = writer(rnd);

  // ---- the lights ----
  const light = act.show(new Mesh(instanced(new PlaneGeometry(1, 1, 220, 10).translate(0.5, 0.5, 0), FOLDS, { aK: [[0, 1, 2], 1] }), act.material(/* glsl */ `
    ${HELP} ${CURTAIN}
    in float aK;
    out vec3 vAt;
    void main() { vAt = vec3(position.xy, aK); gl_Position = projectionMatrix * viewMatrix * vec4(inWater(hang(aK, position.x, position.y)), 1.); }`, /* glsl */ `
    ${HELP} ${CURTAIN.replace(/vec3 hang[\s\S]*?\n  }\n/, "")}
    in vec3 vAt;
    out vec4 color;
    void main() { color = vec4(dye(vAt.y) * ray(vAt.z, vAt.x, vAt.y) * (uMirror < 0. ? .12 : .34), 1.); }`, { transparent: true, depthWrite: false, blending: AdditiveBlending })), -4);
  act.reflect(light, -6);
  const woven = [], rows = 9;
  for (let k = 0; k < FOLDS; k++) for (let row = 0; row < rows; row++) {
    const long = (2.5 + 0.25 * k) * (16.5 + 3.4 * k - (k > 1 ? 4 : 0)) * 1.12, h = (HIGH / rows) * 0.98;
    fill(0.5, long - 0.5, () => h, (p, x) => woven.push({ p, h, a: [k, x / long, (row + 0.6) / rows, long] }));
  }
  act.reflect(act.words(woven, /* glsl */ `
    ${CURTAIN}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float u = aA.y + q.x * aSize.x / aA.w, v = aA.z + q.y * aSize.y / ${HIGH.toFixed(1)};
      P = hang(aA.x, u, v);
      C = vec4(dye(v) * (.10 + 1.55 * ray(aA.x, u, v)) * (.7 + .5 * aSize.z) * smoothstep(.02, .3, ray(aA.x, u, v) + .16 * smoothstep(5., 9., uT) * (1. - v)), 0.);
      G = .18;
    }`, { order: -3 }), -5);

  // ---- the shore all around, and the island: snow ----
  const ground = act.material(/* glsl */ `
    ${HELP}
    out vec3 vP, vN;
    void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(inWater(position), 1.); }`, /* glsl */ `
    ${HELP} ${NOISE} ${SHEEN}
    in vec3 vP, vN;
    out vec4 color;
    void main() {
      float soft = noise(vP.xz * 2.1) * .6 + noise(vP.xz * 7.) * .4, near = distance(vP, ${WARM});
      vec3 c = vec3(.050, .078, .125) * (.65 + .6 * soft) + vec3(.020, .150, .098) * sheen() * (.55 + .6 * soft);
      c += vec3(1.0, .42, .10) * .75 / (1. + 5. * near * near) * (.7 + .5 * soft) * (.95 + .05 * sin(uTime * 9.));
      color = vec4(c * smoothstep(-.02, .10, vP.y) * (uMirror < 0. ? .35 : 1.), 1.);
    }`);
  const line = points => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 96);
  for (const shape of [[[10.6, -0.06], [11.1, 0.16], [12.4, 0.42], [16, 0.85], [30, 1.9]], [[2.62, -0.05], [2.35, 0.13], [1.8, 0.3], [1, 0.41], [0.001, 0.44]]]) act.reflect(act.show(new Mesh(line(shape), ground), 0), -2);

  // ---- pines: a dark shape, and phrases round every row of branches ----
  const pines = [[1.3, -0.95, 0.3, 2.75], [-1.55, -0.95, 0.3, 2.2], [1.98, -0.1, 0.24, 1.35], [-0.25, -1.75, 0.24, 1.8]];
  for (let tries = 0; pines.length < 58 && tries < 3000; tries++) {
    const a = rnd() * 6.283, r = 12 + 7 * rnd() ** 1.3, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (pines.every(p => Math.hypot(p[0] - x, p[1] - z) > 1.1)) pines.push([x, z, 0.38 + (r - 12.4) * 0.115, 2.3 + rnd() * 2.4]);
  }
  const TIERS = 6, edge = [];
  for (let i = 0; i < TIERS; i++) { const y = 0.1 + 0.9 * (i / TIERS), r = 0.33 * (1 - i / TIERS) ** 0.9; edge.push([r, y], [r * (i < TIERS - 1 ? 0.55 : 0.12), y + 0.13]); }
  edge.push([0.001, 1.01]);
  act.reflect(act.show(new Mesh(instanced(line(edge.map(([x, y]) => [Math.max(0.001, x), y])), pines.length, { aA: [pines.flat(), 4] }), act.material(/* glsl */ `
    ${HELP}
    in vec4 aA;
    out vec3 vAt, vP;
    void main() {
      vec3 p = position;
      p.xz *= 1. + .035 * sin(atan(p.x, p.z) * 7. + aA.x * 9. + p.y * 20.);
      vAt = p; vP = vec3(aA.x, aA.z - .05, aA.y) + p * aA.w;
      gl_Position = projectionMatrix * viewMatrix * vec4(inWater(vP), 1.);
    }`, /* glsl */ `
    ${HELP} ${SHEEN}
    in vec3 vAt, vP;
    out vec4 color;
    void main() {
      float tier = fract((vAt.y - .1) / .9 * ${TIERS.toFixed(1)}), snow = smoothstep(.45, .05, tier), near = distance(vP, ${WARM});
      vec3 c = mix(vec3(.004, .014, .018), vec3(.055, .085, .12) + vec3(.02, .13, .09) * sheen(), snow * .75) + vec3(.8, .32, .07) * .30 / (1. + 5. * near * near);
      color = vec4(c * (uMirror < 0. ? .35 : 1.), 1.);
    }`)), 1), -1);
  const needles = [];
  pines.forEach(([x, z, y, H], n) => {
    const lines = n < 4 ? 2 : 1; // close by there is room for two in a row of branches
    for (let i = 0; i < TIERS; i++) for (let l = 0; l < lines; l++) {
      const up = lines > 1 ? 0.028 + 0.05 * l : 0.055, r = 0.33 * (1 - i / TIERS) ** 0.9 * H * (1 - 3.1 * up) * 1.045, h = (H * 0.115) / lines;
      fill(0, 6.283 * r, () => h, (p, s) => needles.push({ p, h, a: [x, z, y - 0.05 + H * (0.1 + 0.9 * (i / TIERS) + up), H], b: [s / r, r, 0.33 * (1 - i / TIERS) ** 0.9 * 3.1 * h, 0] }));
    }
  });
  act.reflect(act.words(needles, /* glsl */ `
    ${SHEEN}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float a = aB.x + q.x * aSize.x / aB.y, r = aB.y - q.y * aB.z;
      P = vec3(aA.x + sin(a) * r, aA.z + q.y * aSize.y, aA.y + cos(a) * r);
      float near = distance(P, ${WARM});
      C = vec4((vec3(.06, .19, .17) + vec3(.03, .42, .24) * sheen() + vec3(1., .5, .15) * .55 / (1. + 5. * near * near)) * (.6 + .6 * aSize.z), .5);
      G = .04;
    }`), -1);

  // ---- the tent, lit from inside, and the two in front of it ----
  const TENT = /* glsl */ `vec3 pitched(vec3 p) { p.xz = rot(-.62) * p.xz; return p + vec3(-.42, .40, .22); }`;
  const w = 0.62, top = 0.9, z0 = 0.8, corner = { a: [-w, 0, z0], b: [w, 0, z0], c: [0, top, z0 * 0.84], d: [-w, 0, -z0], e: [w, 0, -z0], f: [0, top, -z0 * 0.84] };
  const faces = [["a", "c", "f", "a", "f", "d"], ["b", "e", "f", "b", "f", "c"], ["a", "b", "c"], ["d", "f", "e"]], cloth = new BufferGeometry(), at = [], side = [];
  faces.forEach((f, i) => f.forEach(k => { at.push(...corner[k]); side.push(i); }));
  cloth.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  cloth.setAttribute("aSide", new BufferAttribute(new Float32Array(side), 1));
  act.reflect(act.show(new Mesh(cloth, act.material(/* glsl */ `
    ${HELP} ${TENT}
    in float aSide;
    out vec3 vAt;
    out float vSide;
    void main() { vAt = position; vSide = aSide; gl_Position = projectionMatrix * viewMatrix * vec4(inWater(pitched(position)), 1.); }`, /* glsl */ `
    ${HELP}
    in vec3 vAt;
    in float vSide;
    out vec4 color;
    void main() {
      float lamp = distance(vAt, vec3(0., .28, 0.)), y = vAt.y / ${top}, open = 1.;
      vec3 c = mix(vec3(1.25, .50, .11), vec3(.42, .085, .022), smoothstep(.15, .95, lamp)) * (.94 + .06 * sin(uTime * 9.) * sin(uTime * 5.3));
      if (vSide < 1.5) c *= .62 + .38 * smoothstep(0., .03, abs(abs(vAt.z) - .28)) * smoothstep(0., .03, ${z0 * 0.92} - abs(vAt.z));
      else if (vSide < 2.5) { float door = (1. - y / .80) * .30 - abs(vAt.x); c = mix(c * .8, vec3(1.7, .98, .36), smoothstep(0., .02, door)); c *= .55 + .45 * smoothstep(0., .02, abs(door)); }
      c *= .7 + .3 * smoothstep(1., .93, y);
      color = vec4(c * (uMirror < 0. ? .35 : 1.), 1.);
    }`)), 1), -1);
  const onTent = [];
  for (const s of [-1, 1]) for (let row = 0; row < 4; row++) fill(0.08, 1.38 - row * 0.03, () => 0.19, (p, x, h) => onTent.push({ p, h, a: [s, x - 0.7, 0.18 + row * 0.215, 0] }));
  act.words(onTent, /* glsl */ `
    ${TENT}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float s = aA.x, l = ${Math.hypot(w, top).toFixed(4)}, v = (aA.z + q.y * aSize.y) / l, x = aA.y + q.x * aSize.x;
      P = pitched(vec3(s * ${w} * (1. - v), ${top} * v, -s * x) + vec3(s * ${top}, ${w}, 0.) / l * .008);
      C = vec4(.10, .018, .006, .85);
      G = 0.;
    }`);
  // Each is a few soft shapes: a coat, a scarf, a head, a hat with a bobble. The one on the right leans over.
  const people = [], dress = [], shape = (x, y, z, sx, sy, colour) => { people.push(x, y, z, sx); dress.push(...colour, sy / sx); };
  for (const [x, lean, coat, hat] of [[0.72, 0, [0.09, 0.13, 0.26], [0.55, 0.30, 0.10]], [1.0, -0.055, [0.36, 0.10, 0.20], [0.62, 0.56, 0.50]]]) {
    shape(x, 0.55, 1.02, 0.155, 0.2, coat);
    shape(x + lean * 0.7, 0.735, 1.01, 0.085, 0.045, hat);
    shape(x + lean, 0.83, 1.0, 0.092, 0.098, [0.10, 0.045, 0.02]);
    shape(x + lean * 1.1, 0.88, 0.995, 0.1, 0.062, hat);
    shape(x + lean * 1.2, 0.965, 0.99, 0.032, 0.032, [0.6, 0.6, 0.62]);
  }
  shape(0.86, 0.41, 1.02, 0.42, 0.045, [0.16, 0.09, 0.24]);
  act.reflect(act.show(new Mesh(instanced(new SphereGeometry(1, 20, 14), people.length / 4, { aA: [people, 4], aB: [dress, 4] }), act.material(/* glsl */ `
    ${HELP}
    in vec4 aA, aB;
    out vec3 vN, vP, vC;
    void main() { vP = aA.xyz + position * aA.w * vec3(1., aB.w, .95); vN = normal / vec3(1., aB.w, 1.); vC = aB.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(inWater(vP), 1.); }`, /* glsl */ `
    ${HELP} ${SHEEN}
    in vec3 vN, vP, vC;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN), L = ${WARM} - vP;
      vec3 c = vC * (vec3(.10, .15, .24) + vec3(.10, .75, .50) * sheen() * max(0., .35 - .55 * N.z + .35 * N.y) + vec3(1.7, .75, .22) * max(0., dot(N, normalize(L)) * .8 + .2) / (.5 + 2. * dot(L, L)));
      color = vec4(c * (uMirror < 0. ? .35 : 1.), 1.);
    }`)), 1), -1);
  act.points([-0.35, 0.7, 0.3, 1], "void place(out vec3 P, out vec3 C, out float S) { P = aA.xyz; C = vec3(.30, .11, .025) * (.94 + .06 * sin(uTime * 9.)); S = 3.4; }", { order: 4 });

  // Snow, very little of it.
  const flakes = Array.from({ length: 420 }, () => [(rnd() - 0.5) * 17, rnd() * 9, (rnd() - 0.5) * 17, rnd()]).flat();
  act.points(flakes, /* glsl */ `
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, y = mod(aA.y - uTime * (.16 + .16 * s), 9.);
      P = vec3(aA.x + .4 * sin(uTime * .4 + s * 40.), y, aA.z + .4 * cos(uTime * .33 + s * 60.));
      C = vec3(.42, .52, .60) * (.5 + .5 * s) * smoothstep(0., .5, y) * smoothstep(9., 7., y);
      S = .018 + .028 * s;
    }`, { order: 5 });
  return act;
};
