// A field at sunrise. The flowers open towards the sun, and then, one after another, turn to whoever is looking.
import { CylinderGeometry, Mesh, PlaneGeometry, SphereGeometry, Vector3 } from "three";
import { Act, HELP, instanced, random, wide, writer } from "../kit.js";

/** Half the width of a petal at u (0 at its base, 1 at its tip), for width 1. The same formula is in GLSL below. */
const outline = u => Math.sin(Math.PI * Math.min(1, Math.max(0, u)) ** 0.66) ** 0.8;

const FLOWER = /* glsl */ `
  uniform vec3 uEye;
  float outline(float u) { return pow(max(0., sin(3.14159265 * pow(clamp(u, 0., 1.), .66))), .8); }
  /** f: x, height, z and size of a flower. Its number for "random" comes from where it stands. */
  float seed(vec4 f) { return hash(f.x * 3.7 + f.z * 1.3 + 2.); }
  float grown(vec4 f) { return max(.02, ease((uT - seed(f) * 1.6 + .6) / 5.6)); }
  vec3 head(vec4 f) {
    float s = seed(f);
    return vec3(f.x + .05 * sin(uTime * .8 + s * 20.) * f.y * .4, f.y * grown(f), f.z + .04 * cos(uTime * .7 + s * 9.));
  }
  vec3 facing(vec4 f) {
    float s = seed(f), wake = ease((uT - 2. - s * 1.5) / 4.), turn = ease((uT - 8.3 - length(f.xz) * .14 - s * .8) / 2.4);
    vec3 down = vec3(sin(s * 40.), -1.1, cos(s * 40.)), sun = vec3(-.35, .22, -1.), you = normalize(uEye - head(f));
    return normalize(mix(mix(normalize(down), normalize(sun), wake), you, turn) + vec3(0., .55, 0.) * sin(3.14159 * turn));
  }
  float opened(vec4 f) { return ease((uT - 3.2 - seed(f) * 1.4) / 4.2); }
  /** A point on a petal of flower f: at angle a, u along, v across (-1 to 1), of length L and half-width W, in ring k (0 front, 1 behind). */
  vec3 onPetal(vec4 f, float a, float u, float v, float L, float W, float k) {
    vec3 F = facing(f), R = normalize(cross(vec3(0., 1., 0.), F)), U = cross(F, R), D = R * cos(a) + U * sin(a), T = U * cos(a) - R * sin(a);
    float o = opened(f), lean = mix(1.45, .12 + .16 * sin(a * 5.) - .12 * k, o) - .38 * u * o;
    return head(f) + f.w * grown(f) * (D * (.60 + L * u * cos(lean)) + F * (L * u * sin(lean) - .05 * k + .06 * v * v * outline(u)) + T * v * W * outline(u));
  }
  /** Flowers right in front of the camera make way. */
  float clear(vec4 f) { return f.w > .9 ? 1. : smoothstep(1.2, 2.4, distance(cameraPosition, head(f))); }
`;
const DAWN = /* glsl */ `float dawn() { return smoothstep(-1., 9.5, uT); }`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.08, 0.2], threshold: 0.7, radius: 0.6, reach: [1.9, 17], polar: [0.6, 1.5], spin: 0.4,
    shots: [
      [0, 1.3, 0, 4.0, -152, 4, 0.3],
      [4.2, 2.8, 0, 3.9, -140, 7, 0.3],
      [7.6, 3.2, 0, 3.5, -100, 5, 0.25],
      [10.8, 3.3, 0, 3.1, -26, 4, 0.12],
      [13.2, 3.3, 0, 3.4, 8, 6, 0.12],
      [18, 2.75, 0, 10.4, 20, 9, 0.5],
    ],
  });
  const eye = act.uniforms.uEye = { value: new Vector3() };
  act.tick = (t, step, camera) => { eye.value.lerp(camera.position, step && t ? 1 - Math.exp(-step * 2.4) : 1); };

  act.sky(/* glsl */ `
    ${DAWN}
    vec3 sky(vec3 d) {
      float k = dawn(), h = max(d.y, 0.), az = atan(d.x, d.z);
      vec3 sun = normalize(vec3(-.35, -.07 + .19 * k, -1.));
      float near = max(0., dot(normalize(vec3(d.x, d.y * 1.6, d.z)), normalize(vec3(sun.x, sun.y * 1.6, sun.z))));
      vec3 low = mix(vec3(.030, .022, .060), vec3(.92, .30, .085), k), mid = mix(vec3(.010, .010, .034), vec3(.38, .095, .135), k), top = mix(vec3(.002, .003, .012), vec3(.020, .040, .130), k);
      vec3 c = mix(low, mid, smoothstep(0., .22, h)); c = mix(c, top, smoothstep(.12, .75, h));
      c *= .55 + .45 * near + .25 * k;
      vec2 m = vec2(cos(az), sin(az));
      float cloud = smoothstep(.52, .85, noise(vec2(m.x * 3. + m.y * 5., h * 26.)) * .6 + noise(vec2(m.y * 9. - m.x * 4., h * 60.)) * .4) * smoothstep(.02, .10, h) * smoothstep(.55, .2, h);
      c = mix(c, mix(vec3(.02, .015, .035), vec3(1.05, .42, .20), near) * mix(.6, 1., k), cloud * .55);
      c += stars(d, 80.) * (1. - k) * smoothstep(.1, .4, h);
      c += k * (vec3(1.9, 1.15, .45) * smoothstep(.99885, .9991, dot(d, sun)) + vec3(1., .42, .10) * (.55 * pow(near, 60.) + .28 * pow(near, 9.)));
      // Hills far off in the haze, then the field.
      vec3 haze = mix(vec3(.010, .010, .022), vec3(.60, .21, .075), k) * (.38 + .85 * near);
      c = mix(c, haze * .72, smoothstep(.002, -.002, d.y - .018 - .030 * noise(m * 3.3 + 2.) - .008 * noise(m * 15.)));
      return mix(c, mix(haze * .55, mix(vec3(.005, .008, .008), vec3(.052, .048, .010), k), smoothstep(0., -.10, d.y)), smoothstep(.006, -.006, d.y));
    }`);

  const rnd = random(12), { fit, fill } = writer(rnd), flowers = [[0, 3.3, 0, 1]];
  for (let tries = 0; flowers.length < 74 && tries < 4000; tries++) {
    const a = rnd() * 6.283, r = 3 + 21 * Math.sqrt(rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (flowers.every(f => Math.hypot(f[0] - x, f[2] - z) > 1.7)) flowers.push([x, 1.75 + rnd() * 0.75, z, 0.5 + rnd() * 0.2]);
  }
  const petals = [], words = [], seeds = [], of = [];
  flowers.forEach((f, i) => {
    const n = i ? 15 : 19;
    for (let k = 0; k < (i ? 1 : 2); k++) for (let j = 0; j < n; j++) {
      const a = ((j + k * 0.5) / n) * 6.283 + (rnd() - 0.5) * 0.1, L = 0.98 + rnd() * 0.18, W = i ? 0.21 : 0.185;
      petals.push([f, [a, L, W, k]]);
      if (i) { // one phrase fills a petal
        const p = fit(4.6), h = Math.min(0.27, (L * 0.86) / wide(p));
        words.push({ p, h: h * f[3], a: f, b: [a, L, 0.08, 0] });
      } else for (let row = 0; row < 4; row++) {
        const v = -0.75 + row * 0.5;
        fill(0.05, L * (0.96 - 0.1 * Math.abs(v)), u => ((2 * W * outline(u / L)) / 4) * 1.45, (p, u, h) => words.push({ p, h, a: f, b: [a, k ? -L : L, u / L, v] }));
      }
    }
    const count = i ? 46 : 480;
    for (let j = 0; j < count; j++) { seeds.push(Math.sqrt((j + 0.5) / count) * 0.62, j * 2.39996, i ? 1 : 0, rnd()); of.push(...f); }
  });
  act.show(new Mesh(instanced(new PlaneGeometry(1, 2, 12, 4).translate(0.5, 0, 0), petals.length, { aA: [petals.flatMap(p => p[0]), 4], aB: [petals.flatMap(p => p[1]), 4] }), act.material(/* glsl */ `
    ${HELP} ${FLOWER}
    in vec4 aA, aB;
    out vec3 vAt;
    out float vShow, vBack;
    void main() {
      vec3 P = onPetal(aA, aB.x, position.x, position.y, aB.y, aB.z, aB.w);
      vAt = vec3(position.xy, aB.w); vShow = clear(aA);
      vBack = dot(facing(aA), normalize(cameraPosition - P));
      gl_Position = vShow < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(P, 1.);
    }`, /* glsl */ `
    precision highp float;
    uniform float uT;
    in vec3 vAt;
    in float vShow, vBack;
    out vec4 color;
    ${DAWN}
    void main() {
      float u = vAt.x, k = dawn();
      vec3 c = mix(vec3(.34, .085, .003), vec3(.62, .27, .010), smoothstep(0., .8, u)) * (1. - .35 * vAt.z) * mix(.25, 1., k);
      c += vec3(.55, .22, .02) * k * smoothstep(.2, -.6, vBack) * .8;          // the sun shines through from behind
      c *= .75 + .25 * smoothstep(0., .12, abs(vAt.y));
      color = vec4(c * vShow, 1.);
    }`)), 1);
  act.words(words, /* glsl */ `
    ${FLOWER} ${DAWN}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float k = step(aB.y, 0.), L = abs(aB.y), s = aA.w, u = aB.z + q.x * aSize.x / s / L, W = s > .9 ? .185 : .21;
      vec3 A = onPetal(aA, aB.x, u, aB.w, L, W, k), B = onPetal(aA, aB.x, u, aB.w + .1, L, W, k), F = facing(aA);
      vec3 across = normalize(B - A + 1e-6);
      // Petals on the left are written from the tip inwards, so nothing stands on its head.
      P = A + across * q.y * aSize.y * grown(aA) + F * .012 * s;
      C = vec4(mix(vec3(1.15, .52, .035), vec3(1.25, .82, .16), clamp(u, 0., 1.)) * (.72 + .4 * aSize.z) * mix(.35, 1., dawn()), 1.) * clear(aA);
      G = .06;
    }`);
  act.points(seeds, /* glsl */ `
    ${FLOWER} ${DAWN}
    void place(out vec3 P, out vec3 C, out float S) {
      vec3 F = facing(aB), R = normalize(cross(vec3(0., 1., 0.), F)), U = cross(F, R);
      float r = aA.x * mix(.5, 1., opened(aB)), g = grown(aB);
      P = head(aB) + aB.w * g * ((R * cos(aA.y) + U * sin(aA.y)) * r + F * (.17 * sqrt(max(0., 1. - r * r / .41)) + .02));
      C = mix(vec3(.20, .052, .008), vec3(1.1, .40, .035), smoothstep(.22, .6, r)) * (.6 + .6 * aA.w) * mix(.35, 1., dawn()) * clear(aB) * step(0., dot(F, cameraPosition - P));
      S = (aA.z > .5 ? .105 : .055) * aB.w * g;
    }`, { more: of });
  // The dark dome in the middle, and the stems.
  const flowerData = { aA: [flowers.flat(), 4] };
  act.show(new Mesh(instanced(new SphereGeometry(1, 20, 12), flowers.length, flowerData), act.material(/* glsl */ `
    ${HELP} ${FLOWER}
    in vec4 aA;
    out vec3 vN;
    out float vShow;
    void main() {
      vec3 F = facing(aA), R = normalize(cross(vec3(0., 1., 0.), F)), U = cross(F, R), p = position;
      vShow = clear(aA); vN = p;
      p.z *= p.z > 0. ? .17 : .30;
      gl_Position = vShow < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(head(aA) + aA.w * grown(aA) * .64 * (R * p.x + U * p.y + F * p.z / .64), 1.);
    }`, /* glsl */ `
    precision highp float;
    in vec3 vN;
    in float vShow;
    out vec4 color;
    void main() { color = vec4((vN.z > 0. ? mix(vec3(.020, .006, .001), vec3(.060, .018, .002), length(vN.xy)) : vec3(.012, .030, .006)) * vShow, 1.); }`)), 1);
  const STEM = /* glsl */ `
    /** The stem, t from 0 at the ground to 1 behind the flower; r: how thick, a: which side. */
    vec3 onStem(vec4 f, float t, float a, float r) {
      vec3 H = head(f) - facing(f) * .24 * f.w * grown(f), P = mix(vec3(f.x, 0., f.z), H, t);
      P.xz += vec2(sin(seed(f) * 30.), cos(seed(f) * 30.)) * .16 * sin(t * 3.14159) * f.y * .5;
      return P + vec3(sin(a), 0., cos(a)) * r;
    }`;
  act.show(new Mesh(instanced(new CylinderGeometry(1, 1, 1, 8, 12, true).translate(0, 0.5, 0), flowers.length, flowerData), act.material(/* glsl */ `
    ${HELP} ${FLOWER} ${STEM}
    in vec4 aA;
    out float vShow;
    void main() {
      vShow = clear(aA);
      gl_Position = vShow < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(onStem(aA, position.y, atan(position.x, position.z), .062 * aA.w * grown(aA)), 1.);
    }`, /* glsl */ `
    precision highp float;
    in float vShow;
    out vec4 color;
    void main() { color = vec4(vec3(.010, .026, .005) * vShow, 1.); }`)), 1);

  // Words up the stems, on the leaves, and as the green of the field.
  const green = [];
  flowers.forEach((f, i) => {
    const sides = i ? 3 : 6, h = i ? 0.1 : 0.095;
    for (let s = 0; s < sides; s++) fill(0.1, f[1] * 0.93, () => h, (p, at) => green.push({ p, h, a: f, b: [at / f[1], (s / sides) * 6.283, 0, 0] }));
    for (let leaf = 0; leaf < (i ? 3 : 5); leaf++) {
      const turn = leaf * 2.4 + rnd(), up = 0.22 + (leaf / 5) * 0.55, L = (i ? 0.95 : 1.15) * (1 - up * 0.45), rows = 5;
      for (let r = 0; r < rows; r++) {
        const v = (r + 0.5) / rows * 2 - 1;
        fill(0.12 + 0.05 * v * v, L * (1 - 0.35 * v * v), x => 0.1 * outline(0.12 + (x / L) * 0.8), (p, x, high) => green.push({ p, h: high, a: f, b: [up, turn, 1 + x / 4, v * 0.23 * outline(0.1 + x / L * 0.85)] }));
      }
    }
  });
  act.words(green, /* glsl */ `
    ${FLOWER} ${STEM} ${DAWN}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float g = grown(aA);
      if (aB.z < .5) {
        P = onStem(aA, aB.x + q.x * aSize.x / aA.y, aB.y + q.y * aSize.y / (.062 * aA.w), .068 * aA.w * g);
      } else {
        float x = ((aB.z - 1.) * 4. + q.x * aSize.x) * g;
        vec3 D = vec3(sin(aB.y), 0., cos(aB.y)), S = vec3(D.z, 0., -D.x);
        P = onStem(aA, aB.x, 0., 0.) + D * x + S * (aB.w * g + q.y * aSize.y) + vec3(0., .38 * x - .50 * x * x - abs(aB.w) * .25 + .02 * sin(uTime + aB.y * 5.) * x, 0.);
      }
      C = vec4(mix(vec3(.018, .070, .022), vec3(.12, .30, .035), dawn()) * (.5 + .7 * aSize.z), 1.) * clear(aA);
      G = .04;
    }`);
  const field = [];
  for (let z = 12, step = 0; z > -40; z -= 0.42 + step * 0.012, step++) {
    const h = 0.2 + 0.012 * Math.abs(z), half = 9 + 0.7 * Math.abs(z - 4);
    fill(-half, half, () => h, (p, x) => field.push({ p, h, a: [x, z, 0, 0] }));
  }
  act.words(field, /* glsl */ `
    ${DAWN}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float x = aA.x + q.x * aSize.x, z = aA.y - q.y * aSize.y * 1.3, wave = sin(x * .5 + uTime * .8 + z) * .5 + .5;
      P = vec3(x, .02 + .12 * wave * (.5 + q.y), z);
      float far = length(P.xz);
      C = vec4(mix(vec3(.004, .012, .008), mix(vec3(.035, .075, .010), vec3(.34, .15, .02), smoothstep(6., 34., -z) * .8 + .2 * wave), dawn()) * (.35 + .8 * aSize.z) * smoothstep(38., 20., far), 1.);
      G = .03;
    }`, { order: 0 });
  // Beyond them the field goes on: from there a flower is only a dot of yellow round a dark heart.
  const more = Array.from({ length: 2600 }, () => { const a = rnd() * 6.283, r = 15 + 50 * rnd() ** 0.8; return [Math.cos(a) * r, 1.5 + rnd() * 0.7, Math.sin(a) * r, rnd()]; });
  act.points(more.sort((a, b) => Math.hypot(b[0], b[2]) - Math.hypot(a[0], a[2])).flat(), /* glsl */ `
    ${DAWN}
    void place(out vec3 P, out vec3 C, out float S) {
      float far = smoothstep(18., 62., length(aA.xz)), k = dawn();
      P = aA.xyz * vec3(1., mix(.3, 1., k), 1.);
      C = mix(vec3(.62, .30, .015), vec3(.62, .24, .06), far) * (.65 + .5 * aA.w) * mix(.06, 1., k) * smoothstep(5., 8., distance(P, cameraPosition));
      S = (.62 + .25 * aA.w) * mix(.4, 1., k);
    }`, { order: 0, shape: "sunflower", cover: 1 });
  act.dust([0.7, 0.36, 0.1], { count: 160, from: 5, high: 6, size: 0.9 });
  return act;
};
