// Fireworks over a bay at night. Words fly out of every burst, some bursts are hearts, and the water shows it all again.
import { Vector3, Vector4 } from "three";
import { Act, CURVE, heartLine, random, tint, writer } from "../kit.js";

const GOLD = "#ffb040", PINK = "#ff4f8f", BLUE = "#4f9bff", VIOLET = "#a95cff", MINT = "#45ffb4", WHITE = "#ffe9c8", CORAL = "#ff6242";
/** When it bursts, where (x, height, z), what it is, how large, and its colour. After 18 seconds it all begins again. */
const SHOW = [
  [1.9, 0, 5.2, 0, "ball", 2.5, GOLD], [3.4, -2.9, 4.4, -1.5, "ring", 2, BLUE], [4.2, 2.7, 5.6, -0.8, "ball", 2.1, PINK],
  [5.6, 0.2, 5.5, 0.4, "heart", 2, PINK], [6.9, -3.2, 6, -1, "willow", 2.4, GOLD], [7.6, 2.4, 4.2, 0.2, "ball", 1.9, MINT],
  [8.7, -0.8, 6.3, -1.4, "ring", 2.3, VIOLET], [9.6, 3.5, 6.2, -1.6, "willow", 2.4, WHITE], [10.3, -2.6, 4.4, 0.3, "ball", 2, CORAL],
  [11.5, 0.8, 5.4, 0.2, "heart", 1.9, VIOLET], [12.6, -4.6, 5.4, -1.8, "ball", 2.2, BLUE], [13.3, 4.4, 4.6, -0.6, "ring", 2.1, GOLD],
  [14.2, -3.4, 6.6, -2, "willow", 2.7, GOLD], [15.4, 5.6, 6.2, -1.9, "ball", 2.3, MINT], [15.9, -6.4, 5.6, -1.6, "ball", 2.4, VIOLET],
  [16.6, 0, 4.5, 0.8, "heart", 3, PINK], [17, 6.9, 3.7, -2.4, "ring", 2.1, BLUE], [17.2, -4.9, 3, -2.4, "ball", 2, CORAL],
];

const BURST = /* glsl */ `
  uniform vec4 uShell[${SHOW.length}], uLook[${SHOW.length}];
  /** Seconds since shell i burst; below 0: not yet. */
  float since(int i) { float t = max(uT, uTime) - uShell[i].w; return t < 0. ? -1. : mod(t, 18.); }
  float spread(float t) { return 1. - exp(-max(0., t) * 2.5); }
  vec3 rightOf(vec3 p) { vec3 v = cameraPosition - p; return normalize(vec3(v.z, 0., -v.x)); }
`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.2, 0.42], threshold: 0.4, radius: 0.65, reach: [5, 27], polar: [0.9, 1.6], spin: 0.3,
    shots: [
      [0, 2.6, 0, 12.5, -16, 0, 0.35],
      [3.6, 4.9, 0, 9.4, -9, -12, 0.35],
      [8, 5.3, 0, 8.4, 8, -15, 0.35],
      [12.5, 4.0, 0, 12.2, 15, -12, 0.4],
      [18, 1.75, 0, 19.5, 0, -2, 0.42],
    ],
  });
  const uniforms = {
    uShell: { value: SHOW.map(([t, x, y, z]) => new Vector4(x, y, z, t)) },
    uLook: { value: SHOW.map(s => new Vector4(...tint(s[6]), s[5])) },
  };
  const flash = { value: new Vector3() };
  act.tick = t => { // how much light there is in the air right now, and its colour
    flash.value.set(0, 0, 0);
    const now = Math.max(t, act.uniforms.uTime.value);
    for (const [at, , , , kind, size, colour] of SHOW) {
      const age = now < at ? -1 : (now - at) % 18;
      if (age >= 0) flash.value.addScaledVector(new Vector3(...tint(colour)), size * 0.5 * Math.exp(-age * (kind === "willow" ? 1 : 1.9)));
    }
  };
  act.sky(/* glsl */ `
    uniform vec3 uFlash;
    vec3 sky(vec3 d) {
      bool water = d.y < 0.;
      if (water) { d.y = -d.y; float k = 1. / (d.y + .03); d.y = abs(d.y + .006 * sin(k * 7. + uTime * 1.7)); d.x += .004 * sin(k * 11. + d.x * 40. + uTime * 2.3) * (1. + d.y * 6.); }
      float az = atan(d.x, d.z), h = max(d.y, 0.);
      vec2 m = vec2(cos(az), sin(az));
      vec3 c = mix(vec3(.030, .016, .044), vec3(.003, .004, .018), smoothstep(0., .5, h)) + vec3(.085, .036, .014) * exp(-h * 15.);
      c += stars(d, 80.) * vec3(.8, .85, 1.) * smoothstep(.12, .45, h) * max(0., 1. - dot(uFlash, vec3(.5)));
      float smoke = noise(m * 3. + vec2(uTime * .03, h * 5.)) * .6 + noise(m * 8. + vec2(-uTime * .04, h * 11.)) * .4;
      c += uFlash * (.010 + .085 * smoke * smoke * smoothstep(.9, .15, h));
      c = mix(c, vec3(.010, .008, .022) + uFlash * .012, smoothstep(.003, -.003, d.y - .035 - .035 * noise(m * 3. + 4.) - .01 * noise(m * 17.)));
      // The town across the bay.
      float x = az * 30., id = floor(x), f = fract(x), tall = .010 + .020 * grid(vec2(id, 1.)) + .060 * pow(grid(vec2(id, 5.)), 5.);
      float house = step(h, tall) * step(.05, f) * step(f, .95);
      c = mix(c, vec3(.010, .010, .024) + uFlash * .030 * f, house);
      vec2 w = vec2(f * 5., h * 190.), cell = floor(w);
      float lit = step(.62, grid(cell + id * 13.)) * step(.25, fract(w.x)) * step(fract(w.x), .8) * step(.25, fract(w.y)) * step(fract(w.y), .75);
      c += house * lit * mix(vec3(.60, .34, .11), vec3(.50, .46, .38), grid(cell + 7.)) * .75;
      return water ? c * vec3(.46, .48, .56) : c;
    }`, { uFlash: flash });

  const rnd = random(9), { fit, fill } = writer(rnd), { points, length } = heartLine(128), sparks = [], more = [], radial = [], round = [];
  SHOW.forEach(([, , , , kind, size], i) => {
    const n = kind === "heart" ? 190 : 170, tilt = rnd() * 6.28, lean = 0.5 + rnd() * 0.6;
    for (let k = 0; k < n; k++) {
      const y = 1 - (2 * (k + 0.5)) / n, r = Math.sqrt(1 - y * y), a = k * 2.39996, s = rnd() * 0.98;
      let d = [Math.cos(a) * r, y, Math.sin(a) * r].map(v => v * (0.86 + 0.18 * rnd())), life = 1.7, fall = 0.26;
      if (kind === "heart") { // on the outline, and a few inside; 9 marks it as flat, facing the viewer
        const q = Math.floor(rnd() * 128) * 2, w = rnd() < 0.8 ? 1.02 + 0.05 * rnd() : 0.9 * Math.sqrt(rnd());
        d = [points[q] * w, points[q + 1] * w, 9]; life = 2.5; fall = 0.07;
      } else if (kind === "ring") {
        if (k < 100) { const b = (k / 100) * 6.283, u = Math.cos(b), v = Math.sin(b); d = [u * Math.cos(tilt) - v * Math.cos(lean) * Math.sin(tilt), u * Math.sin(tilt) + v * Math.cos(lean) * Math.cos(tilt), v * Math.sin(lean)]; }
        else d = d.map(v => v * 0.42);
        life = 1.9;
      } else if (kind === "willow") { life = 3.4; fall = 0.36; }
      const lives = life * (0.8 + 0.4 * rnd());
      (kind === "willow" ? [0, 0.06, 0.13, 0.21, 0.3, 0.4] : [0, 0.045, 0.1, 0.17]).forEach((late, j, all) => { sparks.push(...d, i + s); more.push(late, lives, fall, (1 - j / all.length) ** 1.6); });
    }
    if (kind === "heart") for (const w of [1, 0.66, 0.34]) { const h = 0.17 * size; fill(0, length * size * w, () => h, (p, x) => round.push({ p, h, a: [x / (length * size * w), w, i, 0] })); }
    else for (let k = 0, m = kind === "ring" ? 16 : 20; k < m; k++) radial.push({ p: fit(5), h: 0.135 * size, a: [((k + (rnd() - 0.5) * 0.5) / m) * 6.283, k % 2 ? 0.2 : 0.42, i, 0] });
  });

  const light = act.points(sparks, /* glsl */ `
    ${BURST}
    void place(out vec3 P, out vec3 C, out float S) {
      int i = int(aA.w);
      float s = fract(aA.w), age = since(i), a = age - aB.x, left = 1. - a / aB.y;
      vec3 d = aA.z > 5. ? rightOf(uShell[i].xyz) * aA.x + vec3(0., aA.y, 0.) : aA.xyz;
      P = uShell[i].xyz + d * uLook[i].w * 1.08 * spread(a) - vec3(0., aB.z * a * a, 0.);
      C = mix(uLook[i].rgb * 1.7, vec3(2.4, 2.0, 1.5), exp(-max(0., a) * 5.)) * max(0., left) * aB.w * (left < .45 ? .55 + .45 * sin(uTime * 30. + s * 400.) : 1.);
      S = age < 0. || a < 0. || left < 0. || P.y < .02 ? 0. : .15;
    }`, { more, uniforms, order: 4 });
  const rockets = SHOW.flatMap((_, i) => Array.from({ length: 24 }, (_, k) => [k * 0.022, rnd(), rnd(), i]).flat());
  const rising = act.points(rockets, /* glsl */ `
    ${BURST}
    void place(out vec3 P, out vec3 C, out float S) {
      int i = int(aA.w + .5);
      float t = max(uT, uTime) - uShell[i].w + 1.3, u = (mod(t, 18.) - aA.x) / 1.3;
      P = mix(vec3(uShell[i].x * .75, 0., uShell[i].z + .6), uShell[i].xyz, 1. - (1. - u) * (1. - u));
      P.xz += (aA.yz - .5) * aA.x * .5;
      C = vec3(1.7, .95, .42) * pow(1. - aA.x / .55, 2.);
      S = t < 0. || u < 0. || u > 1. ? 0. : .10 * (1. - aA.x);
    }`, { uniforms });
  const outward = act.words(radial, /* glsl */ `
    ${BURST}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      int i = int(aA.z);
      float age = since(i), g = spread(age), c = cos(aA.x), s = sin(aA.x);
      if (c < 0.) q = vec2(1. - q.x, -q.y);
      vec3 R = rightOf(uShell[i].xyz), D = R * c + vec3(0., s, 0.), U = vec3(0., c, 0.) - R * s;
      P = uShell[i].xyz + (D * (uLook[i].w * aA.y + q.x * aSize.x) + U * q.y * aSize.y) * g - vec3(0., .12 * age * age, 0.);
      C = vec4(mix(uLook[i].rgb * 1.25 + .12, vec3(2.), exp(-age * 5.)), 0.) * (age < 0. ? 0. : smoothstep(2.6, 1.1, age));
      G = .22;
    }`, { uniforms, order: 5 });
  const hearts = act.words(round, /* glsl */ `
    ${CURVE} ${BURST}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      int i = int(aA.z);
      float age = since(i), g = spread(age), size = uLook[i].w * aA.y, s = aA.x + q.x * aSize.x / (${length.toFixed(4)} * size);
      vec2 c = curve(s), t = normalize(curve(s + .008) - curve(s - .008)), p = (c * size + vec2(-t.y, t.x) * q.y * aSize.y) * g;
      P = uShell[i].xyz + rightOf(uShell[i].xyz) * p.x + vec3(0., p.y - .07 * age * age, 0.);
      C = vec4(mix(uLook[i].rgb * 1.35 + .10, vec3(2.), exp(-age * 4.)), 0.) * (age < 0. ? 0. : smoothstep(3.2, 1.7, age));
      G = .22;
    }`, { uniforms: { ...uniforms, uCurve: { value: points } }, order: 5 });
  [light, rising, outward, hearts].forEach(o => act.reflect(o));
  return act;
};
