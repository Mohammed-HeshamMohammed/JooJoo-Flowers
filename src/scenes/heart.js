// A heart fills up from the bottom with words out of the dark, and then begins to beat.
import { Mesh, PlaneGeometry } from "three";
import { Act, CURVE, HELP, heartLine, instanced, random, writer } from "../kit.js";

const R = 1.95, DEEP = 1.05, ROWS = 11;

export const BEAT = /* glsl */ `
  /** Lub-dub, once every 1.05 seconds, from when the heart is whole. */
  float pulse(float t) { float x = fract(t / 1.05); return exp(-pow((x - .12) / .055, 2.)) + .55 * exp(-pow((x - .37) / .065, 2.)); }
  float alive() { return smoothstep(7.4, 8.8, uT); }
  float beat(float late) { return alive() * pulse(max(uT, uTime) - late); }
`;
const BODY = /* glsl */ `
  ${CURVE} ${BEAT}
  /** A point on the heart. s: once round its outline; f: 0 in the middle, 1 at the edge; side: 1 in front, -1 behind. */
  vec3 onHeart(float s, float f, float side) {
    float a = f * 1.5708;
    return vec3(curve(s) * ${R} * sin(a), side * ${DEEP} * cos(a)) * (1. + .085 * beat(.10 * f)) + vec3(0., 3.1 + .05 * sin(uTime * .9), 0.);
  }
  /** Up to where it is filled. */
  float level() { return 3.1 + ${R} * mix(-1.12, 1.25, ease((uT - .4) / 7.2)); }
`;

/** A solid, glossy heart. `body` is GLSL with onHeart(s, f, side), beat(late) and level() as above. */
export const heartMesh = (act, body, uniforms) => act.show(new Mesh(instanced(new PlaneGeometry(1, 1, 110, 18).translate(0.5, 0.5, 0), 2, { aSide: [[1, -1], 1] }), act.material(/* glsl */ `
  ${HELP} ${body}
  in float aSide;
  out vec3 vN, vP;
  out float vBeat, vLevel;
  void main() {
    float s = position.x, f = position.y;
    vP = onHeart(s, f, aSide);
    vec3 a = onHeart(s + .004, max(f, .02), aSide) - onHeart(s - .004, max(f, .02), aSide), b = onHeart(s, f + .01, aSide) - onHeart(s, f - .01, aSide);
    vN = normalize(cross(a, b) + 1e-9) * aSide; vBeat = beat(.10 * f); vLevel = level();
    vP -= vN * .035;
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
  }`, /* glsl */ `
  precision highp float;
  uniform vec3 cameraPosition;
  uniform float uTime;
  in vec3 vN, vP;
  in float vBeat, vLevel;
  out vec4 color;
  void main() {
    float under = vLevel + .04 * sin(vP.x * 5. + uTime * 4.) + .03 * sin(vP.z * 7. - uTime * 5.) - vP.y;
    if (under < 0.) discard;
    vec3 N = normalize(vN), V = normalize(cameraPosition - vP), K = normalize(vec3(-.45, .75, .6));
    if (dot(N, V) < 0.) N = -N;
    vec3 c = vec3(.150, .006, .040) * (.25 + .85 * max(0., dot(N, K)));
    c += vec3(1., .10, .36) * pow(1. - max(0., dot(N, V)), 2.6) * .55 + vec3(1., .70, .78) * pow(max(0., dot(N, normalize(K + V))), 70.) * .45;
    c += vec3(.30, .02, .09) * vBeat + vec3(1.6, .45, .60) * exp(-under * 9.);
    color = vec4(c, 1.);
  }`, {}, uniforms)), 1);

export default stage => {
  const { points, length } = heartLine(128), uniforms = { uCurve: { value: points } };
  const act = new Act(stage, {
    bloom: [0.06, 0.2], threshold: 0.55, radius: 0.6, reach: [2.4, 17], polar: [0.5, 1.72], spin: 0.5,
    shots: [
      [0, 2.2, 0, 4.4, -46, 8, 0.35],
      [4.6, 2.9, 0, 4.4, -20, 4, 0.35],
      [8.4, 3.35, 0, 3.0, 12, 2, 0.2],
      [11.2, 3.1, 0, 5.8, 28, 4, 0.4],
      [18, 2.75, 0, 8.4, -5, 7, 0.6],
    ],
  });
  act.backdrop([0.010, 0.003, 0.013], [0.105, 0.012, 0.062], { at: 0.12, from: 0, to: 9 });

  heartMesh(act, BODY, uniforms);

  const rnd = random(14), { fill } = writer(rnd), list = [], arc = 2.45, h = (arc / ROWS) * 1.13;
  for (const side of [1, -1]) for (let row = 1; row < ROWS; row++) {
    const f = (row + 0.55) / ROWS, round = length * R * Math.sin(f * Math.PI / 2);
    fill(0, round, () => h, (p, x) => {
      const y = points[Math.floor((x / round) * 128) * 2 + 1] * Math.sin(f * Math.PI / 2);
      list.push({ p, h, a: [x / round, f, side, 0.1 + 5.6 * (y + 1.1) / 2.2 + rnd() * 0.7], b: [(rnd() - 0.5) * 9, (rnd() - 0.3) * 6, (rnd() - 0.5) * 9, rnd()] });
    });
  }
  act.words(list, /* glsl */ `
    ${BODY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float s = aA.x + q.x * aSize.x / (${(length * R).toFixed(4)} * sin(aA.y * 1.5708)), f = aA.y + q.y * aSize.y / ${arc}, k = ease((uT - aA.w) / 1.9);
      P = onHeart(s, f, aA.z);
      vec3 N = normalize(vec3(curve(s) * sin(f * 1.5708), aA.z * cos(f * 1.5708) * 1.5));
      P += N * .012;
      // Out of the dark it comes in a wide turn.
      vec3 from = P + aB.xyz;
      from.xz = rot(2.2 * (1. - k)) * from.xz;
      P = mix(from, P, k);
      float day = .34 + .72 * max(0., dot(N, normalize(vec3(-.45, .75, .6)))) + .25 * pow(1. - abs(N.z), 2.);
      C = vec4(mix(vec3(1.35, .46, .60), vec3(1.15, .075, .33), smoothstep(.1, 1., aA.y)) * (.72 + .5 * aSize.z) * day * (1. + .75 * beat(.10 * aA.y)), .8) * smoothstep(0., .25, k);
      C.rgb += vec3(.9, .4, .45) * smoothstep(.55, .95, k) * smoothstep(1., .96, k);
      G = .10;
    }`, { uniforms, order: 2 });

  // Golden rings of words turn around its tip, where they cover nothing.
  const orbits = [];
  [[2.35, 0.09, 0.3, 1.62], [3.05, -0.07, -0.22, 1.2]].forEach(([r, lean, speed, y], i) => fill(0, Math.PI * 2 * r, () => 0.25, (p, x) => orbits.push({ p, h: 0.25, a: [x / r, r, lean, speed], b: [i * 2.1, 8.6 + i * 0.7 + (x / r) * 0.35, y, 0] })));
  act.words(orbits, /* glsl */ `
    ${BEAT}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float r = aA.y + .10 * beat(.16), a = aA.x + uTime * aA.w + q.x * aSize.x / aA.y;
      P = vec3(sin(a) * r, q.y * aSize.y, cos(a) * r);
      P.xy = rot(aA.z) * P.xy; P.yz = rot(.07 * sin(aB.x + uTime * .3)) * P.yz;
      P.y += aB.z;
      C = vec4(vec3(1.05, .58, .20) * (.55 + .6 * aSize.z) * (1. + .5 * beat(.16)), .4) * smoothstep(aB.y, aB.y + .8, uT);
      G = .12;
    }`, { order: 3 });

  // Every beat runs out over the ground, and little hearts rise.
  act.rings([0.52, 0.05, 0.20], { from: 0.7, to: 12, help: BEAT, more: /* glsl */ `
    float front = fract(max(uT, uTime) / 1.05 - .12) * 6., wave = (exp(-pow((r - front) * 1.5, 2.)) + .6 * exp(-pow((r - front - 6.) * 1.3, 2.))) * alive();
    P.y += .14 * wave; C.rgb *= 1. + 3.2 * wave;` });
  const hearts = Array.from({ length: 210 }, () => { const a = rnd() * 6.283, r = 1.2 + 5.5 * Math.sqrt(rnd()); return [Math.cos(a) * r, Math.sin(a) * r, rnd() * 9, rnd()]; }).flat();
  act.points(hearts, /* glsl */ `
    ${BEAT}
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, y = mod(aA.z + uTime * (.28 + .3 * s), 9.);
      P = vec3(aA.x + sin(uTime * .8 + s * 40.) * .2, y, aA.y + cos(uTime * .7 + s * 60.) * .2);
      C = mix(vec3(1., .10, .34), vec3(1.1, .45, .55), s) * (.45 + .5 * beat(.2)) * alive() * smoothstep(0., 1., y) * smoothstep(9., 6., y);
      S = .07 + .13 * s * s;
    }`, { shape: "heart", order: 4 });
  act.dust([0.6, 0.14, 0.28], { count: 160 });
  return act;
};
