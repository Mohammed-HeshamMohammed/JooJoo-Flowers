// Deep under water. Jellyfish rise out of the dark, words round their bells and down every tentacle.
import { Mesh, PlaneGeometry, Vector3, Vector4 } from "three";
import { Act, HELP, INK, instanced, random, tint, writer } from "../kit.js";

/** Where each one floats, how large it is, and its colour. */
const JELLIES = [
  [0, 4.35, 0, 1.12, "#ff7fc4"], [-3.3, 5.3, -1.6, 0.66, "#8f7bff"], [3.1, 3.7, -1.2, 0.6, "#59d8ff"], [2.4, 6.1, -3.4, 0.72, "#ffa06b"],
  [-2.5, 2.7, 1.3, 0.4, "#5cffd2"], [-4.9, 3.6, -4.2, 0.62, "#ff8fb0"], [5, 5.2, -4.4, 0.58, "#a48bff"],
];
const LONG = 3.3; // of the tentacles, for size 1

const JELLY = /* glsl */ `
  uniform vec4 uJelly[${JELLIES.length}];
  uniform vec3 uHue[${JELLIES.length}];
  float phase(int j) { return max(uT, uTime) * (2.0 - .35 * min(1.3, uJelly[j].w)) + float(j) * 2.1; }
  vec3 centre(int j) {
    float T = max(uT, uTime), f = float(j), k = f * .45;
    return uJelly[j].xyz + vec3(.32 * sin(T * .23 + f), .10 * uJelly[j].w * sin(phase(j) - 1.2) + .22 * sin(T * .31 + f * 1.7) - 2.8 * (1. - ease((uT + 1. - k) / 7.5)), .32 * cos(T * .19 + f * 2.));
  }
  vec3 leaned(int j, vec3 p) {
    float T = max(uT, uTime), f = float(j);
    p.xy = rot(.15 * sin(T * .35 + f * 1.3)) * p.xy; p.yz = rot(.13 * cos(T * .29 + f * 2.3)) * p.yz;
    return p + centre(j);
  }
  /** The bell, from the top (v 0) to its rim (v 1). It draws itself in, and the wave runs down to the rim. */
  vec3 bell(int j, float a, float v) {
    float s = .5 + .5 * sin(phase(j) - v * 1.4), k = v * 1.88;
    s *= s;
    return vec3(sin(a), 0., cos(a)) * sin(k) * (1. - .30 * s * v) * (1. + .035 * cos(a * 16.) * smoothstep(.75, 1., v)) * uJelly[j].w + vec3(0., (cos(k) * .80 * (1. + .16 * s) - .06 * s) * uJelly[j].w, 0.);
  }
  /** A tentacle at angle a, s down from where it hangs. inner: 1 for the thick ones under the middle. */
  vec3 arm(int j, float a, float s, float inner) {
    float z = uJelly[j].w, T = phase(j) * .72, w = .13 * s + .05 * s * s;
    vec3 P = inner > .5 ? vec3(sin(a) * .22 * z, .05 * z, cos(a) * .22 * z) : bell(j, a, .985);
    P.xz *= mix(1., .62, smoothstep(0., 2.6, s));
    return P + z * vec3(w * sin(s * 2.1 - T * 1.5 + a * 2.), -s, w * cos(s * 1.8 - T * 1.3 + a * 3.));
  }
  float fog(vec3 p) { return exp(-max(0., distance(p, cameraPosition) - 3.) * .075); }
  float there(int j) { return smoothstep(.1 + float(j) * .5, 2.6 + float(j) * .5, uT); }
`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.08, 0.36], threshold: 0.4, radius: 0.7, reach: [1.9, 17], polar: [0.7, 1.95], spin: 0.35,
    shots: [
      [0, 3.0, 0, 5.4, -52, -16, 0.3],
      [5, 4.2, 0, 3.7, -24, 3, 0.25],
      [8.6, 3.1, 0, 3.5, 6, 2, 0.25],
      [12.6, 3.4, 0, 7.2, 27, -7, 0.35],
      [18, 3.6, 0, 8.9, 7, -4, 0.5],
    ],
  });
  act.sky(/* glsl */ `
    vec3 sky(vec3 d) {
      vec3 c = mix(vec3(.001, .005, .018), vec3(.004, .050, .088), smoothstep(-.5, .65, d.y)) + vec3(.03, .20, .24) * pow(max(0., d.y), 2.2);
      // Light falls in from far above.
      vec2 p = d.xz / (d.y + 1.25);
      float shaft = noise(p * 7. + vec2(uTime * .10, 0.)) * .6 + noise(p * 15. - vec2(uTime * .14, 3.)) * .4;
      return c + vec3(.020, .115, .130) * pow(shaft, 3.) * 2.4 * smoothstep(-.35, .6, d.y);
    }`);
  const uniforms = {
    uJelly: { value: JELLIES.map(([x, y, z, size]) => new Vector4(x, y, z, size)) },
    uHue: { value: JELLIES.map(j => new Vector3(...tint(j[4]))) },
  };

  // The bells: thin as glass, brightest at the edge.
  act.show(new Mesh(instanced(new PlaneGeometry(1, 1, 64, 22).translate(0.5, 0.5, 0), JELLIES.length, { aJ: [JELLIES.map((_, i) => i), 1] }), act.material(/* glsl */ `
    ${HELP} ${JELLY}
    in float aJ;
    out vec3 vN, vP, vC;
    out vec2 vAt;
    void main() {
      int j = int(aJ + .5);
      float a = position.x * 6.28319, v = max(position.y, .002);
      vP = leaned(j, bell(j, a, v));
      vN = cross(leaned(j, bell(j, a, v + .01)) - vP, leaned(j, bell(j, a + .02, v)) - vP);
      vAt = vec2(a, v); vC = uHue[j] * there(j) * fog(vP);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    precision highp float;
    uniform vec3 cameraPosition;
    in vec3 vN, vP, vC;
    in vec2 vAt;
    out vec4 color;
    void main() {
      float face = abs(dot(normalize(vN + 1e-7), normalize(cameraPosition - vP))), edge = pow(1. - face, 2.2), a = vAt.x, v = vAt.y;
      float rib = pow(abs(cos(a * 8.)), 24.) * smoothstep(.25, .9, v), clover = exp(-pow((v - .24 - .10 * abs(cos(a * 2.))) * 17., 2.));
      vec3 c = vC * (.045 + .62 * edge + .13 * rib + .20 * clover) + (vC + .25 * dot(vC, vec3(.33))) * .5 * smoothstep(.94, 1., v);
      color = vec4(c, .10 + .35 * edge);
    }`, INK, uniforms)), 1);

  const rnd = random(27), { fill } = writer(rnd), rows = [], arms = [];
  JELLIES.forEach(([, , , size], j) => {
    for (const [v, h] of size > 1 ? [[0.3, 0.15], [0.43, 0.16], [0.56, 0.17], [0.69, 0.17], [0.82, 0.17]] : [[0.36, 0.2], [0.58, 0.24], [0.8, 0.24]]) {
      const r = Math.sin(v * 1.88);
      fill(0, Math.PI * 2 * r, () => h, (p, x) => rows.push({ p, h: h * size, a: [j, x / r + v * 5, v, r] }));
    }
    const outer = size > 1 ? 18 : 10, inner = size > 1 ? 5 : 3;
    for (let k = 0; k < outer; k++) fill(0.04, LONG * (0.62 + 0.38 * rnd()), () => 0.115, (p, s, h) => arms.push({ p, h: h * size, a: [j, (k / outer) * 6.283, s, 0] }));
    for (let k = 0; k < inner; k++) fill(0, LONG * 0.72, s => 0.27 - 0.045 * s, (p, s, h) => arms.push({ p, h: h * size, a: [j, (k / inner) * 6.283 + 0.4, s, 1] }));
  });
  act.words(rows, /* glsl */ `
    ${JELLY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      int j = int(aA.x + .5);
      float z = uJelly[j].w, a = aA.y + q.x * aSize.x / (aA.w * z) + uTime * .05, v = aA.z - q.y * aSize.y / (1.62 * z);
      P = leaned(j, bell(j, a, v) * 1.012);
      vec3 N = normalize(P - centre(j)), V = normalize(cameraPosition - P);
      C = vec4((uHue[j] * 1.15 + .12) * (.7 + .5 * aSize.z) * mix(.16, 1., smoothstep(-.25, .45, dot(N, V))) * there(j) * fog(P), 0.);
      G = .16;
    }`, { uniforms, order: 3 });
  act.words(arms, /* glsl */ `
    ${JELLY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      int j = int(aA.x + .5);
      float z = uJelly[j].w, s = aA.z + q.x * aSize.x / z;
      P = leaned(j, arm(j, aA.y, s, aA.w));
      vec3 T = normalize(leaned(j, arm(j, aA.y, s + .03, aA.w)) - P), across = normalize(cross(cameraPosition - P, T));
      P += across * q.y * aSize.y;
      C = vec4(mix(uHue[j], vec3(.75, .85, 1.) * dot(uHue[j], vec3(.4)), aA.w * .4) * (aA.w > .5 ? .85 : .68) * (.6 + .6 * aSize.z) * smoothstep(${(LONG * 1.05).toFixed(2)}, .6, s) * there(j) * fog(P), 0.);
      G = .14;
    }`, { uniforms, order: 2 });

  // On the ground: rings of words, and seaweed that is a phrase upon a phrase.
  act.rings([0.018, 0.15, 0.17], { from: 0.9, to: 13 });
  const weed = [];
  for (let k = 0; k < 58; k++) {
    const a = rnd() * 6.283, r = 3.6 + 8 * Math.sqrt(rnd()), high = 1.2 + rnd() * 2.6;
    fill(0, high, () => 0.2, (p, y, h) => weed.push({ p, h, a: [Math.cos(a) * r, Math.sin(a) * r, y, rnd()], b: [k, high, 0, 0] }));
  }
  act.words(weed, /* glsl */ `
    ${JELLY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float y = aA.z + q.x * aSize.x;
      P = vec3(aA.x + .16 * y * sin(y * 1.3 - uTime * .9 + aB.x), y, aA.y + .12 * y * cos(y * 1.1 - uTime * .7 + aB.x * 2.));
      P += vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.y * aSize.y * mix(1.2, .6, y / aB.y);
      C = vec4(mix(vec3(.010, .11, .10), vec3(.05, .34, .24), y / aB.y) * (.5 + .6 * aSize.z) * fog(P) * smoothstep(3., 5.5, distance(P, cameraPosition)), 0.);
      G = .06;
    }`, { uniforms, order: 0 });
  const bubbles = Array.from({ length: 120 }, () => [(rnd() - 0.5) * 13, rnd() * 10, (rnd() - 0.5) * 11, rnd()]).flat();
  act.points(bubbles, /* glsl */ `
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, y = mod(aA.y + uTime * (.35 + .5 * s), 10.);
      P = vec3(aA.x + .10 * sin(uTime * 2. + s * 40.), y, aA.z);
      C = vec3(.10, .36, .42) * smoothstep(0., .6, y) * smoothstep(10., 8., y);
      S = .03 + .07 * s;
    }`);
  act.dust([0.16, 0.42, 0.46], { count: 420, wide: 8, high: 9, size: 0.8 });
  return act;
};
