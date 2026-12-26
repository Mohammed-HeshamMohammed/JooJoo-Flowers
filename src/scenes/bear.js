// The rarest of all: a teddy made of stars. He gathers out of the night, wakes up on the moon, and gives you his heart.
import { Mesh, PlaneGeometry, SphereGeometry, Vector3, Vector4 } from "three";
import { Act, CURVE, HELP, heartLine, INK, instanced, mix, NOISE, random, smooth, writer } from "../kit.js";
import { aim, ON_PART, PARTS, rig, skin } from "../plush.js";
import { BEAT, heartMesh } from "./heart.js";

const ARC = 2.75, THICK = 0.98, HORNS = 1.88;   // the moon: how large its bend, how thick, and how far its horns reach (radians)
const MIDDLE = ARC - THICK + 0.1;              // height of the middle of that bend, when he sits at 0

const MOON = /* glsl */ `
  uniform float uRock;
  vec3 rocked(vec3 p) { p.y -= ${MIDDLE.toFixed(3)}; p.xy = rot(uRock) * p.xy; p.y += ${MIDDLE.toFixed(3)}; return p; }
  float thick(float a) { return ${THICK} * pow(max(0., cos(a / ${HORNS} * 1.5708)), .72); }
  /** A point on the moon. a: along its bend, 0 at the bottom; b: round it, 0 in front. */
  vec3 onMoon(float a, float b, float more) {
    vec3 out3 = vec3(sin(a), -cos(a), 0.);
    float r = thick(a) + more;
    return rocked(vec3(0., ${MIDDLE.toFixed(3)}, -.12) + out3 * ${ARC} + (vec3(0., 0., 1.) * cos(b) - out3 * sin(b)) * r);
  }
`;
const HELD = /* glsl */ `
  uniform vec4 uHeart;  // where it is, and its size
  ${CURVE} ${BEAT.replace("smoothstep(7.4, 8.8, uT)", "smoothstep(11.6, 12.6, uT)")}
  vec3 onHeart(float s, float f, float side) {
    float a = f * 1.5708;
    return uHeart.xyz + vec3(curve(s) * sin(a), side * .56 * cos(a)) * uHeart.w * (1. + .11 * beat(.1 * f));
  }
  float level() { return 99.; }
`;
const FACE = /* glsl */ `
  /** How much a point with normal N shows: what is on his far side is dimmed. */
  float shows(vec3 P, vec3 N) { return mix(.04, 1., smoothstep(-.15, .40, dot(N, normalize(cameraPosition - P)))); }
`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.12, 0.3], threshold: 0.6, radius: 0.65, reach: [2.8, 18], polar: [0.8, 1.8], spin: 0.35,
    shots: [
      [0, 1.5, 0, 9.4, -44, 6, 0.35],
      [5.6, 1.9, 0, 7.4, -18, 3, 0.4],
      [8.8, 2.25, 0, 5.2, 3, 1, 0.3],
      [12.8, 1.85, 0, 4.9, 13, 3, 0.3],
      [18, 1.62, 0, 7.3, -5, 2, 0.6],
    ],
  });
  act.sky(/* glsl */ `
    vec3 sky(vec3 d) {
      vec3 n = normalize(vec3(.45, .80, .38));
      float band = dot(d, n), az = atan(d.x, d.z);
      vec2 m = vec2(cos(az), sin(az)) * sqrt(max(0., 1. - d.y * d.y));
      float cloud = noise(m * 2.6 + d.y * 2.) * .5 + noise(m * 6. - d.y * 5. + 4.) * .3 + noise(m * 15. + d.y * 12.) * .2, milk = exp(-band * band * 9.);
      vec3 c = mix(vec3(.012, .015, .052), vec3(.003, .005, .024), smoothstep(-.5, .6, d.y));
      c += milk * (mix(vec3(.050, .026, .100), vec3(.022, .055, .110), noise(m * 3. + 8.)) * smoothstep(.25, .75, cloud) * 1.3);
      return c + stars(d, 62.) * vec3(1., .93, .82) + stars(d.yzx, 100.) * vec3(.75, .84, 1.) * (.35 + 1.1 * milk);
    }`);

  const rnd = random(52), { fill } = writer(rnd), { root, joints: j, uniforms: parts } = rig(), { points } = heartLine(128);
  act.scene.add(root);
  const uniforms = { ...parts, uRock: { value: 0 }, uHeart: { value: new Vector4(0, 1.3, 1, 0) }, uCurve: { value: points } };

  // ---- what he does ----
  const eyes = [], held = new Vector3();
  act.tick = t => {
    const T = Math.max(t, act.uniforms.uTime.value), there = (a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
    const awake = smooth(6.7, 7.8, t), wave = there(8.1, 8.7, 10.3, 10.9), hold = smooth(10.9, 11.8, t), give = smooth(13, 14.4, t), rock = 0.045 * Math.sin(T * 0.8), breath = Math.sin(T * 1.7);
    uniforms.uRock.value = rock;
    root.rotation.z = rock;
    root.position.set(Math.sin(rock) * MIDDLE, MIDDLE - Math.cos(rock) * MIDDLE, 0);
    j.body.scale.set(1 + 0.006 * breath, 1 + 0.008 * breath, 1 + 0.012 * breath);
    j.body.rotation.x = 0.07 * give;
    j.head.rotation.set(mix(0.52, -0.05, awake) + 0.34 * hold * (1 - give) + 0.012 * breath, 0.1 * Math.sin(T * 0.45) * awake, 0.1 * Math.sin(T * 0.8 + 1.2) * awake + 0.15 * wave + 0.12 * give);
    for (const [side, l] of [[-1, "L"], [1, "R"]]) {
      const w = side > 0 ? wave : 0, to = (rest, waved, near, out) => rest.map((v, i) => mix(mix(mix(v, waved[i], w), near[i], hold), out[i], give));
      const [x, y, z] = to([0.66, 0.84, 0.8], [1.24 + 0.2 * Math.sin(T * 10), 2.02, 0.5], [0.36, 1.18, 1.02], [0.44, 1.22, 1.3]), palm = to([-0.8, -0.3, -0.4], [0, 0.1, 1], [-1, 0.5, 0], [-0.9, 0.8, 0]);
      aim(j[`arm${l}`], [x * side, y, z], [palm[0] * side, palm[1], palm[2]]);
      j[`leg${l}`].rotation.set(-1.42 - 0.07 * Math.sin(T * 1.6 + side), side * 0.42 + 0.05 * Math.sin(T * 1.6), 0);
      j[`ear${l}`].rotation.set(-0.1 * awake, side * 0.24, -side * (0.6 - 0.18 * awake));
    }
    const blink = T % 4.3 > 4.14 ? 0.12 : 1, open = Math.max(0.1, awake * blink);
    eyes.forEach(e => { e.scale.y = 0.132 * open; });
    root.updateMatrixWorld(true);
    held.set(0, mix(1.26, 1.44, give), mix(1.12, 1.56, give)).applyMatrix4(root.matrixWorld);
    uniforms.uHeart.value.set(held.x, held.y, held.z, 0.44 * smooth(11.2, 12.4, t) * (1 + 0.12 * give));
  };

  // ---- his body: night inside, gold along the edge ----
  act.show(new Mesh(skin(), act.material(/* glsl */ `
    ${HELP} ${ON_PART}
    in vec2 aSkin;
    out vec3 vN, vP, vAt;
    void main() {
      mat4 M = uPart[int(aSkin.x + .5)];
      vAt = position + aSkin.x * 3.;
      vN = normalize(mat3(M) * normal);
      vP = (M * vec4(position, 1.)).xyz - vN * .012;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 cameraPosition;
    uniform vec4 uHeart;
    in vec3 vN, vP, vAt;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP), L = uHeart.xyz - vP;
      float edge = pow(1. - max(0., dot(N, V)), 2.4), there = smoothstep(3.6, 6.4, uT), mist = noise(vAt.xy * 2.3 + vAt.z) * .6 + noise(vAt.yz * 5.) * .4;
      vec3 c = mix(vec3(.010, .012, .048), mix(vec3(.080, .026, .150), vec3(.018, .060, .150), noise(vAt.zx * 1.7)), smoothstep(.35, .8, mist));
      c += vec3(1.15, .60, .20) * edge * .85 + vec3(.30, .26, .20) * max(0., dot(N, normalize(vec3(-.4, .8, .45)))) * .16;
      c += vec3(1.3, .16, .42) * max(0., dot(N, normalize(L)) * .75 + .25) / (.35 + 3. * dot(L, L)) * uHeart.w;
      color = vec4(c, there);
      if (there < .02) discard;
    }`, { alphaToCoverage: true }, uniforms)), 1);

  // ---- the stars he is made of ----
  const dots = [], from = [], area = PARTS.map(({ size: [a, b, c] }) => a * b + b * c + a * c), all = area.reduce((x, y) => x + y);
  PARTS.forEach((_, i) => {
    const n = Math.round((11500 * area[i]) / all);
    for (let k = 0; k < n; k++) {
      const y = 1 - (2 * (k + 0.5)) / n, r = Math.sqrt(1 - y * y), a = k * 2.39996 + rnd() * 0.3, b = rnd() * 6.283, far = 5 + 13 * rnd();
      dots.push(Math.cos(a) * r, y, Math.sin(a) * r, i + rnd() * 0.98);
      from.push(Math.cos(b) * far, (rnd() - 0.35) * 9, Math.sin(b) * far, 0.1 + 3.4 * rnd());
    }
  });
  act.points(dots, /* glsl */ `
    ${ON_PART} ${FACE}
    void place(out vec3 P, out vec3 C, out float S) {
      int i = int(aA.w);
      float s = fract(aA.w) / .98, k = ease((uT - aB.w) / 2.9), glint = pow(.5 + .5 * sin(uTime * (1. + 2.5 * s) + s * 200.), 6.);
      vec3 to = onPart(i, aA.xyz), N = normalize(mat3(uPart[i]) * (aA.xyz / uSize[i])), start = aB.xyz;
      start.xz = rot(-3.4 * (1. - k)) * start.xz;
      P = mix(start, to, k);
      C = mix(vec3(1.0, .52, .16), vec3(1.0, .86, .62), s * s) * (.26 + .55 * pow(fract(s * 37.), 2.) + 1.1 * glint * step(.8, fract(s * 91.)));
      if (i == 2 || ((i == 3 || i == 4) && aA.z > .2)) C = mix(C, vec3(1.0, .74, .62) * .55, .6);
      C *= mix(1., shows(to, N), k) * smoothstep(0., .8, uT);
      S = mix(.05, .022 + .034 * pow(fract(s * 53.), 4.), k);
    }`, { more: from, uniforms, order: 3 });

  // ---- phrases round his tummy, his head and his limbs ----
  const list = [], around = (part, lat, r, h, from_ = -Math.PI, to = Math.PI) => fill(0, (to - from_) * r, () => h, (p, x) => list.push({ p, h, a: [part, from_ + x / r, lat, r], b: [5.2 + rnd() * 1.6, 0, 0, 0] }));
  for (let row = -4; row <= 4; row++) around(0, row * 0.2 - 0.04, 0.84 * Math.cos(row * 0.2) * (row < 0 ? 1.06 : 0.97), 0.165);
  for (const lat of [0.98, 0.78, 0.58]) around(1, lat, 0.9 * Math.cos(lat), 0.155);
  for (const lat of [0.36, 0.14, -0.08, -0.3]) around(1, lat, 0.88 * Math.cos(lat), 0.155, 0.95, Math.PI * 2 - 0.95);
  for (const part of [5, 6, 7, 8]) for (const lat of [0.55, 0.22, -0.12, -0.48]) around(part, lat, (part < 7 ? 0.27 : 0.36) * Math.cos(lat), part < 7 ? 0.14 : 0.16);
  act.words(list, /* glsl */ `
    ${ON_PART} ${FACE}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      int i = int(aA.x + .5);
      float a = aA.y + q.x * aSize.x / aA.w, b = aA.z + q.y * aSize.y / (uSize[i].y * (uForm[i].y > .5 ? 1.15 : 1.));
      vec3 d = vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b)), N = normalize(mat3(uPart[i]) * (d / uSize[i]));
      P = onPart(i, d) + N * .012;
      C = vec4(mix(vec3(1.15, .66, .24), vec3(1.2, .95, .66), aSize.z) * .95, .5) * shows(P, N) * smoothstep(aB.x, aB.x + 1.2, uT);
      G = .10;
    }`, { uniforms, order: 4 });

  // ---- his face ----
  const glass = (base, rim, gleam) => act.material(/* glsl */ `
    out vec3 vAt, vN, vP;
    void main() {
      vec4 P = modelMatrix * vec4(position, 1.);
      vAt = position; vP = P.xyz; vN = transpose(inverse(mat3(modelMatrix))) * position;
      gl_Position = projectionMatrix * viewMatrix * P;
    }`, /* glsl */ `
    precision highp float;
    uniform vec3 cameraPosition, uBase, uRim;
    uniform float uGleam, uT;
    in vec3 vAt, vN, vP;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP), e = normalize(vAt);
      vec3 c = uBase * (.55 + .45 * N.y) + uRim * pow(1. - max(0., dot(N, V)), 1.6);
      c += vec3(1.5, 1.4, 1.25) * uGleam * (smoothstep(.30, .24, acos(dot(e, normalize(vec3(-.40, .46, .80))))) + .7 * smoothstep(.14, .09, acos(dot(e, normalize(vec3(.36, -.40, .84))))));
      c += vec3(1., .8, .6) * (1. - uGleam) * pow(max(0., dot(N, normalize(vec3(-.4, .8, .5) + V))), 40.);
      color = vec4(c, smoothstep(5., 6.6, uT));
      if (color.a < .02) discard;
    }`, { alphaToCoverage: true }, { uBase: { value: new Vector3(...base) }, uRim: { value: new Vector3(...rim) }, uGleam: { value: gleam } });
  const ball = new SphereGeometry(1, 32, 24), add = (material, at, size) => { const m = new Mesh(ball, material); m.position.set(...at); m.scale.set(...size); m.renderOrder = 2; j.head.add(m); return m; };
  for (const side of [-1, 1]) { const e = add(glass([0.004, 0.004, 0.014], [1.3, 0.72, 0.26], 1), [side * 0.33, 0.755, 0.815], [0.118, 0.132, 0.085]); e.rotation.y = side * 0.34; eyes.push(e); }
  add(glass([0.75, 0.36, 0.1], [1.2, 0.7, 0.3], 0), [0, 0.6, 0.945], [0.135, 0.092, 0.08]);
  // A smile of small stars, and a blush.
  const on = (x, y) => [x, y, 0.64 + 0.31 * Math.sqrt(Math.max(0, 1 - (x / 0.4) ** 2 - ((y - 0.45) / 0.3) ** 2)) + 0.03], smile = [];
  for (let i = -9; i <= 9; i++) { const x = i * 0.021; smile.push(...on(x, 0.372 - 0.062 * Math.sin((Math.abs(x) / 0.189) * Math.PI) + 0.4 * x * x), 0); }
  for (let i = 1; i < 6; i++) smile.push(...on(0, 0.52 - i * 0.027), 0);
  for (const side of [-1, 1]) smile.push(side * 0.6, 0.5, 0.66, 1);
  act.points(smile, /* glsl */ `
    ${ON_PART}
    void place(out vec3 P, out vec3 C, out float S) {
      P = (uPart[1] * vec4(aA.xyz, 1.)).xyz;
      vec3 N = mat3(uPart[1]) * vec3(aA.x, 0., 1.);
      C = (aA.w > .5 ? vec3(.62, .13, .20) : vec3(1.3, .95, .6)) * smoothstep(5.8, 7., uT) * smoothstep(0., .3, dot(normalize(N), normalize(cameraPosition - P)));
      S = aA.w > .5 ? .50 : .052;
    }`, { uniforms, order: 5 });

  // ---- the heart he gives you ----
  heartMesh(act, HELD, uniforms).material.uniforms.uHeart = uniforms.uHeart;
  act.points([0, 0, 0, 1.9, 0, 0, 0, 0.8], /* glsl */ `
    uniform vec4 uHeart;
    ${BEAT.replace("smoothstep(7.4, 8.8, uT)", "smoothstep(11.6, 12.6, uT)")}
    void place(out vec3 P, out vec3 C, out float S) { P = uHeart.xyz; S = aA.w * (1. + .15 * beat(.05)); C = vec3(.42, .035, .13) * uHeart.w * (1. + .8 * beat(.05)); }`, { uniforms, order: 6, options: { depthTest: false } });

  // ---- the moon he sits on, with phrases along its bend ----
  act.show(new Mesh(new PlaneGeometry(2, 1, 120, 28), act.material(/* glsl */ `
    ${HELP} ${MOON}
    out vec3 vN, vP, vAt;
    void main() {
      float a = position.x * ${HORNS} * .9995, b = position.y * 6.28319;
      vP = onMoon(a, b, 0.);
      vN = cross(onMoon(a + .01, b, 0.) - vP, onMoon(a, b + .01, 0.) - vP); vAt = vec3(a, b, thick(a));
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 cameraPosition;
    uniform vec4 uHeart;
    in vec3 vN, vP, vAt;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      if (dot(N, V) < 0.) N = -N;
      vec2 p = vec2(vAt.x * 2.75, vAt.y * vAt.z);
      float spots = smoothstep(.45, .75, noise(p * 1.7 + 3.)) * .6 + smoothstep(.5, .8, noise(p * 4.3)) * .4, there = smoothstep(.3, 3.2, uT);
      vec3 c = mix(vec3(.78, .62, .36), vec3(.52, .39, .22), spots) * (.38 + .55 * max(0., dot(N, normalize(vec3(-.35, .55, .75)))) + .12 * N.y);
      // His shadow, so he sits on it instead of floating over it.
      c *= 1. - .55 * exp(-2.2 * dot(vP.xz * vec2(.9, 1.), vP.xz * vec2(.9, 1.))) * smoothstep(-.5, .1, vP.y) * smoothstep(3.6, 6.4, uT);
      c += vec3(1., .72, .36) * pow(1. - max(0., dot(N, V)), 3.) * .35;
      color = vec4(c * there, 1.);
    }`, {}, uniforms)), 1);
  const onMoon = [], thick = a => THICK * Math.max(0, Math.cos((a / HORNS) * (Math.PI / 2))) ** 0.72;
  for (let row = -4; row <= 2; row++) fill(0.12, 2 * HORNS * ARC - 0.12, s => 0.235 * thick(s / ARC - HORNS), (p, s, h) => onMoon.push({ p, h, a: [s / ARC - HORNS, row * 0.235 - 0.06, 1 + rnd() * 2.4, 0] }));
  act.words(onMoon, /* glsl */ `
    ${MOON}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float a = aA.x + q.x * aSize.x / ${ARC};
      P = onMoon(a, aA.y + q.y * aSize.y / max(.05, thick(a)), .008);
      C = vec4(.155, .060, .018, .92) * smoothstep(aA.z, aA.z + 1., uT);
      G = 0.;
    }`, { uniforms });

  // ---- a sea of cloud below, words turning in it, and a shooting star now and then ----
  const puffs = Array.from({ length: 64 }, () => { const a = rnd() * 6.283, r = 1.5 + 10 * Math.sqrt(rnd()); return [Math.cos(a) * r, -2.1 - rnd() * 1.1 - r * 0.06, Math.sin(a) * r, rnd()]; }).flat();
  act.show(new Mesh(instanced(new PlaneGeometry(2, 2), puffs.length / 4, { aA: [puffs, 4] }), act.material(/* glsl */ `
    ${HELP}
    in vec4 aA;
    out vec2 vP;
    out vec4 vC;
    void main() {
      vP = position.xy;
      vec3 c = aA.xyz;
      c.xz = rot(uTime * .012) * c.xz;
      vec4 m = viewMatrix * vec4(c, 1.);
      m.xy += position.xy * vec2(2.7, 1.25) * (.8 + .7 * aA.w);
      vC = vec4(mix(vec3(.050, .045, .130), vec3(.125, .080, .160), fract(aA.w * 7.)) * exp(-length(aA.xz) * .07), aA.w) * smoothstep(0., 3., uT);
      gl_Position = projectionMatrix * m;
    }`, /* glsl */ `
    precision highp float;
    ${NOISE}
    in vec2 vP;
    in vec4 vC;
    out vec4 color;
    void main() {
      float d = max(0., 1. - dot(vP, vP)), n = noise(vP * 2.4 + vC.w * 40.) * .6 + noise(vP * 6. + vC.w * 90.) * .4, k = d * smoothstep(.15, .8, n + d * .4);
      color = vec4(vC.rgb * k * (1. + .7 * vP.y), k * .55);
    }`, INK)), 0);
  act.rings([0.50, 0.29, 0.12], { from: 1.3, to: 13, begins: 0, more: "P.y -= 2.0 + .10 * sin(r * 1.4 - uTime * .6);" });
  const trail = Array.from({ length: 4 }, (_, i) => Array.from({ length: 26 }, (_, k) => [k * 0.02, i, rnd(), rnd()])).flat(2);
  act.points(trail, /* glsl */ `
    void place(out vec3 P, out vec3 C, out float S) {
      float t = uTime + aA.y * 2.7 - aA.x, n = floor(t / 10.8), f = mod(t, 10.8), h1 = hash(n + aA.y * 7.), h2 = hash(n * 3. + aA.y);
      P = vec3(mix(-15., 9., h1), mix(6.5, 11., h2), -13.) + vec3(1., -.42, 0.) * f * 13.;
      C = vec3(1.1, 1.0, .85) * pow(1. - aA.x / .52, 2.) * smoothstep(0., .15, f) * smoothstep(1.1, .5, f);
      S = f > 1.1 ? 0. : .10 * (1. - aA.x);
    }`, { order: 1 });
  return act;
};
