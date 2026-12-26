// A still lake at night. Paper lanterns light up on the water one after another and rise, phrases written round them in ink.
import { AdditiveBlending, LatheGeometry, Mesh, Vector2 } from "three";
import { Act, HELP, instanced, random, writer } from "../kit.js";

const TALL = 0.86;
/** Half the width of a lantern at height v (0 to 1). The same formula is in GLSL below. */
const girth = v => { const x = Math.min(1, v * 2); return 0.38 * Math.sqrt(1 - v ** 6) * (0.72 + 0.28 * x * x * (3 - 2 * x)); };

const FLY = /* glsl */ `
  float girth(float v) { return .38 * sqrt(max(0., 1. - pow(max(v, 0.), 6.))) * (.72 + .28 * smoothstep(0., .5, v)); }
  /** a: x and z on the lake, the second it rises, a random number (below 0: the one in the middle). Gives its foot, and how bright it burns. */
  vec4 fly(vec4 a) {
    float T = max(uT, uTime), t = max(0., T - a.z), s = abs(a.w);
    float bob = sin(T * .9 + s * 40.) * .03, lit = smoothstep(a.z - 2.2, a.z - .4, T) * (.9 + .1 * sin(T * 7. + s * 90.));
    if (a.w < 0.) return vec4(0., .04 + 4.6 * smoothstep(1.2, 16., T) + bob * 2., 0., lit);
    float y = (.42 + .3 * s) * t * t / (t + 2.5), h = mod(y, 17.);
    if (y > 17.) lit *= smoothstep(0., 2., h);
    vec3 P = vec3(a.x + sin(t * .23 + s * 30.) * min(1.2, t * .1), .04 + h + bob, a.y + cos(t * .19 + s * 50.) * min(1.2, t * .1));
    return vec4(P, lit * smoothstep(17., 13., h) * smoothstep(1.1, 2.2, distance(P + vec3(0., .4, 0.), cameraPosition)));
  }
`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.16, 0.36], threshold: 0.5, radius: 0.7, reach: [1.8, 24], polar: [0.7, 1.74], spin: 0.35,
    shots: [
      [0, 0.75, 0, 3.4, -42, 5, 0.2],
      [5, 1.45, 0, 3.0, -10, 2, 0.15],
      [9.5, 3.4, 0, 5.2, 24, -7, 0.3],
      [13.5, 4.7, 0, 10.5, 40, -9, 0.4],
      [18, 5.2, 0, 16.5, 54, 1, 0.3],
    ],
  });
  act.sky(/* glsl */ `
    vec3 sky(vec3 d) {
      bool water = d.y < 0.;
      if (water) { d.y = -d.y; d.x += .012 * sin(uTime * 1.4 + 9. / (d.y + .03)) + .006 * sin(d.x * 60. + uTime); }
      float az = atan(d.x, d.z), feast = smoothstep(1., 14., uT);
      vec3 c = mix(vec3(.034, .020, .046), vec3(.0022, .0034, .0135), pow(smoothstep(0., .75, d.y), .6));
      c += vec3(.20, .065, .020) * exp(-d.y * 7.) * (.25 + .75 * feast) * .8 + stars(d, 80.) * vec3(.75, .8, 1.) * smoothstep(.05, .35, d.y);
      vec2 m = vec2(cos(az), sin(az));
      float back = .085 + .10 * noise(m * 3.1 + 5.) + .025 * noise(m * 13.), front = .02 + .075 * noise(m * 2.3 + 11.) + .018 * noise(m * 19.);
      c = mix(c, vec3(.022, .012, .024) + vec3(.05, .016, .006) * feast, smoothstep(.003, -.003, d.y - back));
      c = mix(c, vec3(.0035, .0028, .0065), smoothstep(.003, -.003, d.y - front));
      return water ? c * vec3(.42, .45, .55) : c;
    }`);

  const rnd = random(5), { fill } = writer(rnd), all = [[0, 0, 1.2, -0.4]];
  for (let i = 0; i < 175; i++) {
    const r = 2.4 + 24 * rnd() ** 0.75, a = i * 2.39996 + rnd() * 0.5;
    all.push([Math.cos(a) * r, Math.sin(a) * r, 1.5 + r * 0.22 + rnd() * 8, 0.02 + 0.98 * rnd()]);
  }
  const paper = new LatheGeometry(Array.from({ length: 16 }, (_, i) => new Vector2(girth(i / 15), (i / 15) * TALL)), 20);
  const bodies = act.show(new Mesh(instanced(paper, all.length, { aA: [all.flat(), 4] }), act.material(/* glsl */ `
    ${HELP} ${FLY}
    in vec4 aA;
    out vec3 vN, vV, vAt, vW;
    out float vLit;
    void main() {
      vec4 f = fly(aA);
      vec3 P = f.xyz + position;
      vN = normal; vV = cameraPosition - P; vAt = position; vLit = f.w * (uMirror < 0. ? .34 * exp(-f.y * .25) : 1.); vW = inWater(P);
      gl_Position = f.w < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.);
    }`, /* glsl */ `
    precision highp float;
    uniform float uMirror, uTime;
    in vec3 vN, vV, vAt, vW;
    in float vLit;
    out vec4 color;
    void main() {
      float v = vAt.y / ${TALL.toFixed(2)}, face = abs(dot(normalize(vN), normalize(vV))), rib = abs(fract(atan(vAt.x, vAt.z) * .9549 + .5) - .5) * length(vAt.xz);
      vec3 c = mix(vec3(1.55, .62, .15), vec3(.62, .105, .016), smoothstep(-.05, .95, v)) * (.42 + .72 * face);
      c *= .62 + .38 * smoothstep(.0, .016, rib);
      c = mix(c, vec3(.35, .06, .01), smoothstep(.035, .02, v));
      if (gl_FrontFacing == (uMirror < 0.)) c = vec3(1.9, .85, .24) * (1.2 - .6 * v);
      // On the water the light breaks up into ripples.
      if (uMirror < 0.) c *= 1.2 * smoothstep(0., .35, abs(dot(normalize(vN), normalize(vV)))) * pow(.5 + .5 * sin(vW.y * 26. + sin(vW.x * 7. + uTime) * 1.6 + uTime * 2.4), 2.);
      color = vec4(c * vLit, 1.);
    }`)), 1);
  Object.assign(act.reflect(bodies).material, { transparent: true, depthWrite: false, blending: AdditiveBlending });

  const list = [];
  all.forEach((a, i) => [[0.2, 0.17], [0.43, 0.185], [0.66, 0.17]].forEach(([v, h], row) => {
    const around = Math.PI * 2 * girth(v), start = rnd() * 6.28;
    // Far away nobody can read it: fewer, larger phrases there.
    if (Math.hypot(a[0], a[1]) > 15 && row !== 1) return;
    fill(0, around, () => h, (p, at) => list.push({ p, h, a, b: [start + at / girth(v), v, i ? 0.12 * (rnd() - 0.5) : 0.09, 0] }));
  }));
  act.words(list, /* glsl */ `
    ${FLY}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      vec4 f = fly(aA);
      float v = aB.y + q.y * aSize.y / ${TALL.toFixed(2)}, r = girth(v) + .006, a = aB.x + uTime * aB.z + q.x * aSize.x / girth(aB.y);
      P = f.xyz + vec3(sin(a) * r, v * ${TALL.toFixed(2)}, cos(a) * r);
      C = f.w * vec4(.10, .008, .002, .93);
      G = 0.;
    }`);

  // The air glows round every lantern, and far off there are hundreds more.
  act.points(all.flat(), /* glsl */ `
    ${FLY}
    void place(out vec3 P, out vec3 C, out float S) { vec4 f = fly(aA); P = f.xyz + vec3(0., .35, 0.); C = vec3(.17, .046, .008) * f.w; S = 2.2; }`, { order: 3 });
  const far = Array.from({ length: 520 }, () => { const a = rnd() * 6.28, r = 26 + rnd() * 30; return [Math.cos(a) * r, Math.sin(a) * r, 2 + rnd() * 13, rnd()]; }).flat();
  act.reflect(act.points(far, /* glsl */ `
    void place(out vec3 P, out vec3 C, out float S) {
      float t = max(0., max(uT, uTime) - aA.z), h = mod(t * (.5 + .5 * aA.w), 24.);
      P = vec3(aA.x + sin(t * .1 + aA.w * 30.), .3 + h, aA.y);
      C = vec3(1.5, .52, .12) * smoothstep(0., 1.5, t) * smoothstep(24., 17., h);
      S = .55 + .3 * aA.w;
    }`, { order: 0 }));
  return act;
};
