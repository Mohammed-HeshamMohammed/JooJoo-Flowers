// One bright point bursts, and out of it turns a galaxy: stars, and phrases along its arms, round a heart of gold.
import { Mesh, PlaneGeometry } from "three";
import { Act, CURVE, HELP, heartLine, INK, instanced, random, tint, writer } from "../kit.js";

const ARMS = 4, WIND = 0.34;                       // how tightly the arms are wound
const RISE = WIND / Math.sqrt(1 + WIND * WIND);    // how fast one moves outwards along an arm

const SPIRAL = /* glsl */ `
  const float WIND = ${WIND}, RISE = ${RISE.toFixed(5)};
  float turning() { return max(uT, uTime) * .042; }
  /** How far a thing that ends at radius r has come since the burst. */
  float out_(float r) { return ease((uT - 1.0 - r * .10) / 3.4); }
  /** Before it settles, everything is thrown up and round. */
  vec3 settle(vec3 P, float r, float s) {
    float k = out_(r), u = 1. - k;
    P.xz = rot(-2.6 * u * u) * P.xz;
    P *= mix(.02, 1., k);
    P.y += 9. * k * u * u * (s - .5) * min(1.5, r * .4);
    return P;
  }
  /** Inside gold, then rose, then blue. */
  vec3 dye(float r, float s) {
    vec3 c = mix(vec3(1.15, .66, .26), vec3(1.0, .30, .55), smoothstep(.8, 3.6, r + s));
    return mix(c, mix(vec3(.30, .42, 1.25), vec3(.62, .30, 1.15), s), smoothstep(3., 7., r + 1.2 * s));
  }
`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.14, 0.42], threshold: 0.42, radius: 0.65, reach: [2.2, 26], polar: [0.12, 1.5], spin: 0.35,
    shots: [
      [0, 0, 0, 5.4, -78, 14, 0.25],
      [3.4, 0.1, 0, 5.0, -50, 20, 0.25],
      [8, 0.12, 0, 4.3, 4, 13, 0.2],
      [11.8, 0.05, 0, 6.4, 46, 24, 0.3],
      [18, -0.4, 0, 17.6, 88, 40, 0.6],
    ],
  });
  act.sky(/* glsl */ `
    vec3 sky(vec3 d) {
      float az = atan(d.x, d.z);
      vec2 m = vec2(cos(az), sin(az)) * sqrt(max(0., 1. - d.y * d.y));
      float cloud = noise(m * 2.1 + d.y * 1.7) * .55 + noise(m * 4.7 - d.y * 3.9 + 5.) * .3 + noise(m * 11. + d.y * 9.) * .15;
      vec3 c = vec3(.0025, .003, .011) + mix(vec3(.016, .006, .034), vec3(.004, .016, .040), noise(m * 1.7 + d.y * 2. + 9.)) * smoothstep(.42, .8, cloud);
      return c + stars(d, 60.) * vec3(1., .92, .85) + stars(d.yzx, 95.) * vec3(.7, .8, 1.) * .7;
    }`);

  const rnd = random(77), { fill } = writer(rnd), bell = () => (rnd() + rnd() + rnd() - 1.5) / 0.75;
  const onArm = (arm, r) => (arm / ARMS) * 6.283 + Math.log(r / 0.9) / WIND;
  const stars = [];
  for (let i = 0; i < 15500; i++) {
    const kind = rnd();
    let r, a, y;
    if (kind < 0.66) { r = 0.9 + 9.4 * rnd() ** 0.85; a = onArm(Math.floor(rnd() * ARMS), r) + (bell() * (0.42 + 0.03 * r)) / (0.55 + 0.32 * r); y = bell() * 0.13; }
    else if (kind < 0.84) { r = 10.5 * Math.sqrt(rnd()); a = rnd() * 6.283; y = bell() * 0.12; }
    else { r = 2.1 * rnd() ** 1.6 + 0.25; a = rnd() * 6.283; y = bell() * 0.55 * Math.exp(-r * 0.9); }
    stars.push(r, a, y, rnd());
  }
  act.points(stars, /* glsl */ `
    ${SPIRAL}
    void place(out vec3 P, out vec3 C, out float S) {
      float r = aA.x, a = aA.y + turning(), s = aA.w, big = step(.985, fract(s * 71.));
      P = settle(vec3(sin(a) * r, aA.z, cos(a) * r), r, s);
      C = dye(r, fract(s * 13.)) * (.30 + .9 * pow(fract(s * 37.), 3.)) * (.8 + .2 * sin(uTime * (1. + 3. * s) + s * 90.)) + big * vec3(.9, .25, .5);
      C *= smoothstep(1., 1.3, uT);
      S = .034 + .05 * pow(fract(s * 53.), 6.) + .07 * big;
    }`, { order: 2 });

  // Clouds of gas along the arms.
  const gas = Array.from({ length: 84 }, (_, i) => { const r = 1.1 + 8.2 * rnd(); return [r, onArm(i % ARMS, r) + bell() * 0.12, bell() * 0.08, rnd()]; }).flat();
  act.show(new Mesh(instanced(new PlaneGeometry(2, 2), gas.length / 4, { aA: [gas, 4] }), act.material(/* glsl */ `
    ${HELP} ${SPIRAL}
    in vec4 aA;
    out vec2 vP;
    out vec3 vC;
    void main() {
      float r = aA.x, a = aA.y + turning(), size = .75 + 1.1 * aA.w;
      vP = position.xy; vC = dye(r, fract(aA.w * 13.)) * .085 * out_(r);
      vec3 P = settle(vec3(sin(a) * r, aA.z, cos(a) * r), r, .5) + vec3(position.x, 0., position.y) * size * vec3(1., 1., 1.);
      gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
    }`, /* glsl */ `
    precision highp float;
    in vec2 vP;
    in vec3 vC;
    out vec4 color;
    void main() { float d = max(0., 1. - dot(vP, vP)); color = vec4(vC * d * d, 0.); }`, INK)), 1);

  // Phrases, line beside line along every arm.
  const size = r => 0.095 + 0.034 * r, list = [];
  for (let arm = 0; arm < ARMS; arm++) for (let lane = -3; lane <= 3; lane++) {
    const from = 1.15 + Math.abs(lane) * 0.22 + rnd() * 0.3, to = 9.7 - Math.abs(lane) * 0.55;
    fill(0, (to - from) / RISE, s => size(from + s * RISE), (p, s, h) => list.push({ p, h, a: [from + s * RISE, (arm / ARMS) * 6.283, lane, rnd()] }));
  }
  act.words(list, /* glsl */ `
    ${SPIRAL}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float r = aA.x + q.x * aSize.x * RISE, a = aA.y + log(r / .9) / WIND + turning(), h = .095 + .034 * r;
      vec3 out3 = vec3(sin(a), 0., cos(a)), along = normalize(vec3(cos(a), 0., -sin(a)) + out3 * WIND), in3 = cross(vec3(0., 1., 0.), along);
      P = out3 * r + in3 * (aA.z * h * 1.05 + q.y * aSize.y) + vec3(0., .05 * sin(r * 2.2 - uTime * .5 + aA.z), 0.);
      P = settle(P, r, aA.w);
      C = vec4((dye(r, aA.w) * 1.05 + .08) * (.55 + .6 * aSize.z) * (1.15 - .14 * abs(aA.z)), .35) * out_(r) * smoothstep(1.1, 1.9, uT);
      G = .12;
    }`, { order: 3 });

  // The heart in the middle. It stands upright and always faces the viewer.
  const { points } = heartLine(128), gold = [];
  for (let i = 0; i < 3000; i++) gold.push(rnd(), i % 5 < 3 ? 0.93 + 0.07 * rnd() : Math.sqrt(rnd()), rnd() * 2 - 1, rnd());
  act.points(gold, /* glsl */ `
    ${CURVE} ${SPIRAL}
    void place(out vec3 P, out vec3 C, out float S) {
      float T = max(uT, uTime), k = ease((uT - 5.2 - aA.w) / 2.6), beat = 1. + .05 * pow(.5 + .5 * sin(T * 3.1), 8.);
      vec3 N = normalize(vec3(cameraPosition.x, 0., cameraPosition.z)), R = vec3(N.z, 0., -N.x);
      vec2 c = curve(aA.x) * aA.y * .74 * beat;
      P = (R * c.x + vec3(0., c.y + .12, 0.) + N * aA.z * .30 * sqrt(max(0., 1. - aA.y * aA.y))) * mix(.05, 1., k);
      C = mix(vec3(1.25, .62, .20), vec3(1.3, .95, .6), aA.w * aA.w) * (.35 + .5 * fract(aA.w * 31.)) * (.8 + .2 * sin(T * 3. + aA.w * 80.)) * k;
      S = .030 + .022 * aA.w;
    }`, { uniforms: { uCurve: { value: points } }, order: 5, options: { depthTest: false } });
  // The point it all comes from, the flash, and the glow that stays.
  act.points([0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2], /* glsl */ `
    void place(out vec3 P, out vec3 C, out float S) {
      float t = uT - 1., before = smoothstep(.1, 1., uT) * (1. + .3 * sin(uT * 40.)), flash = t < 0. ? 0. : exp(-t * 1.5);
      P = vec3(0., .1, 0.);
      if (aA.w < .5) { S = .5; C = vec3(1.4, 1.1, .8) * (t < 0. ? before : flash); }
      else if (aA.w < 1.5) { S = 6. * smoothstep(-.02, .5, t); C = vec3(1.5, 1.0, .8) * flash; }
      else { S = 4.4; C = vec3(.42, .20, .08) * smoothstep(1.5, 6., uT); }
    }`, { order: 4, options: { depthTest: false } });
  act.dust(tint("#6d7dff", 0.5), { count: 200, wide: 9, high: 5, size: 0.7 });
  return act;
};
