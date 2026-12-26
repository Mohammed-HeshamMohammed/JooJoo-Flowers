// A dandelion in the moonlight. A gust of wind takes its seeds, and each one carries its phrase away like a banner.
import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, LineSegments, Mesh, SphereGeometry } from "three";
import { Act, HELP, INK, instanced, random, writer } from "../kit.js";

const SEEDS = 260, HAIRS = 22;

const SEED = /* glsl */ `
  const vec3 WIND = normalize(vec3(1., .20, -.22));
  float gust(float t) { return smoothstep(5.8, 7.2, t) * (1. - .55 * smoothstep(9., 13., t)); }
  vec3 head() { float t = max(uT, uTime); return vec3(.05 * sin(t * .9), 3.2 - .05 * gust(uT), .04 * cos(t * .7)) + WIND * vec3(.42, 0., .42) * gust(uT) * (.8 + .2 * sin(t * 5.)); }
  /**
   * a: which way a seed points on the head, and a random number. Gives its parachute's middle P and which way it stands (A),
   * how far it has let go (0 to 1), and how much of it there is: after a flight it grows again on the head.
   */
  void seed(vec4 a, out vec3 P, out vec3 A, out float loose, out float there) {
    // The gust takes almost half of them at once. The others follow one by one, and those that are gone grow again.
    float T = max(uT, uTime), s = a.w, u = fract(s * 37.), begin = u < .42 ? 6.5 + 1.6 * (.5 - .5 * dot(a.xyz, WIND)) + 2. * u : 7.8 + 12.5 * (u - .42) / .58, t = T - begin, f = t < 0. ? 0. : mod(t, 17.);
    there = smoothstep(.3 + 1.6 * s, 2.6 + 1.6 * s, uT);
    if (f > 9.5) { there = smoothstep(9.6, 12., f); f = 0.; } else there *= smoothstep(9.5, 7.5, f);
    loose = ease(f / 1.5);
    vec3 up = normalize(vec3(.45 + .3 * sin(f * 1.1 + s * 40.), 1., .3 * cos(f * .9 + s * 60.)));
    A = normalize(mix(a.xyz, up, loose));
    P = head() + a.xyz * mix(.55, 1.36, there);
    P += WIND * 2.7 * f * f / (f + 1.7) + vec3(0., .11 * f + .55 * sin(f * .8 + s * 20.) * min(1., f * .3), (s - .5) * .75 * f + .5 * sin(f * .7 + s * 50.) * min(1., f * .3));
  }
`;

export default stage => {
  const act = new Act(stage, {
    bloom: [0.07, 0.26], threshold: 0.6, radius: 0.55, reach: [1.7, 20], polar: [0.6, 1.72], spin: 0.35,
    shots: [
      [0, 3.0, 0, 3.6, -46, -6, 0.25],
      [4.4, 3.25, 0, 3.0, -24, 5, 0.25],
      [7.4, 3.3, 0, 4.1, -8, 2, 0.3],
      [11, 3.9, 0, 6.4, 12, -5, 0.35],
      [18, 3.55, 0, 8.6, -12, -5, 0.5],
    ],
  });
  act.sky(/* glsl */ `
    vec3 sky(vec3 d) {
      float h = max(d.y, 0.), az = atan(d.x, d.z);
      vec2 m = vec2(cos(az), sin(az));
      vec3 moon = normalize(vec3(.36, .30, -1.)), c = mix(vec3(.030, .085, .115), vec3(.004, .012, .036), smoothstep(0., .6, h));
      float to = max(0., dot(d, moon)), r = acos(min(1., to));
      c += vec3(.07, .12, .14) * pow(to, 26.) + vec3(.035, .065, .085) * pow(to, 5.) + stars(d, 80.) * vec3(.8, .9, 1.) * smoothstep(.08, .4, h) * smoothstep(.10, .4, r);
      vec2 q = vec2(d.x * -moon.z + d.z * moon.x, d.y - moon.y) / .085;
      float spots = noise(q * 2.2 + 7.) * .6 + noise(q * 5. + 3.) * .4;
      c = mix(c, vec3(.62, .60, .50) * (.62 + .46 * spots), smoothstep(.0868, .0850, r));
      float cloud = smoothstep(.52, .95, noise(vec2(m.x * 3. + m.y * 5. + uTime * .01, h * 13.)) * .6 + noise(vec2(m.y * 9. - m.x * 6. + uTime * .015, h * 34.)) * .4) * smoothstep(.03, .15, h);
      c = mix(c, vec3(.050, .095, .115) + vec3(.22, .26, .25) * pow(to, 14.), cloud * .55);
      c = mix(c, vec3(.008, .024, .030), smoothstep(.003, -.003, d.y - .03 - .05 * noise(m * 2.4 + 8.) - .02 * noise(m * 11.) - .008 * noise(m * 41.)));
      return mix(c, vec3(.002, .007, .008), smoothstep(.01, -.06, d.y));
    }`);

  const rnd = random(17), { next, fit, fill } = writer(rnd), seeds = Array.from({ length: SEEDS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / SEEDS, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [Math.cos(a) * r, y, Math.sin(a) * r, rnd()];
  });
  // The parachute: fine hairs in a shallow bowl, on a thin stalk with the seed at its end.
  const at = [], index = [];
  for (let i = 0; i < HAIRS; i++) { const a = (i / HAIRS) * 6.283, k = 0.8 + 0.2 * Math.sin(i * 5); for (const u of [0, 0.5, 1]) at.push(Math.cos(a) * u * k, u, Math.sin(a) * u * k); index.push(i * 3, i * 3 + 1, i * 3 + 1, i * 3 + 2); }
  at.push(0, 0, 0, 0, -1, 0); index.push(HAIRS * 3, HAIRS * 3 + 1);
  const hairs = new BufferGeometry();
  hairs.setIndex(index);
  hairs.setAttribute("position", new Float32BufferAttribute(at, 3));
  act.show(new LineSegments(instanced(hairs, SEEDS, { aA: [seeds.flat(), 4] }), act.material(/* glsl */ `
    ${HELP} ${SEED}
    in vec4 aA;
    out vec4 vC;
    void main() {
      vec3 P, A; float loose, there;
      seed(aA, P, A, loose, there);
      vec3 U = normalize(cross(A, vec3(.31, .2, .93))), V = cross(A, U);
      float open = mix(.75, 1., loose) * there, u = position.y;
      if (u < 0.) { P -= A * 1.02 * mix(.5, 1., there); vC = vec4(.30, .26, .20, 0.) * there; }
      else {
        P += (U * position.x + V * position.z) * .36 * open + A * (.20 * sqrt(u) - .05 * u) * open;
        vC = vec4(mix(vec3(.42, .47, .50), vec3(.80, .86, .90), u) * mix(.5, .9, loose) * there, 0.);
      }
      vC.rgb *= mix(mix(.35, 1., smoothstep(-.4, .5, dot(aA.xyz, normalize(cameraPosition - head())))), 1., loose);
      gl_Position = there < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(P, 1.);
    }`, /* glsl */ `precision highp float; in vec4 vC; out vec4 color; void main() { color = vC; }`, INK)), 3);
  act.words(seeds.map(a => ({ p: next(7), h: 0.13, a })), /* glsl */ `
    ${SEED}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      vec3 A; float loose, there;
      seed(aA, P, A, loose, there);
      // On the head it runs along the stalk; in the air it trails behind like a banner, always turned to be read.
      vec3 D = normalize(mix(aA.xyz, WIND, loose)), to = normalize(cameraPosition - P), up = normalize(cross(to, D));
      float reads = dot(D, vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), grow = mix(.92, 1.75, loose);
      if (reads < 0.) q = vec2(1. - q.x, -q.y);
      float back = (1. - q.x) * aSize.x * grow;
      P += -A * mix(.10, .62, loose) - D * back + up * (q.y * aSize.y * grow + .06 * loose * sin(back * 4. - uTime * 6. + aA.w * 30.) * min(1., back * 2.));
      float front = mix(mix(.06, 1., smoothstep(-.1, .75, dot(aA.xyz, normalize(cameraPosition - head())))), 1., loose);
      C = vec4(mix(vec3(.74, .58, .34), vec3(.80, .80, .72), loose) * (.55 + .5 * aSize.z) * there * front * smoothstep(0., .12, abs(reads)), .8 * there * front);
      G = .06;
    }`, { order: 4 });

  // The middle of the head, the stem, and words up its sides.
  const STEM = /* glsl */ `
    vec3 onStem(float t, float a, float r) { vec3 H = head(); return vec3(H.x * t * t + .12 * sin(t * 3.1), H.y * t, H.z * t * t) + vec3(sin(a), 0., cos(a)) * r; }`;
  act.show(new Mesh(new SphereGeometry(1, 24, 16), act.material(/* glsl */ `
    ${HELP} ${SEED}
    out vec3 vN;
    void main() { vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(head() + position * vec3(.27, .22, .27), 1.); }`, /* glsl */ `
    precision highp float;
    in vec3 vN;
    out vec4 color;
    void main() { vec3 k = sin(vN * vec3(47., 43., 45.)); float d = .5 + .5 * k.x * k.y * k.z * 2.; color = vec4(mix(vec3(.10, .065, .025), vec3(.26, .19, .08), d) * (.45 + .55 * vN.y), 1.); }`)), 1);
  act.show(new Mesh(new CylinderGeometry(1, 1, 1, 10, 30, true).translate(0, 0.5, 0), act.material(/* glsl */ `
    ${HELP} ${SEED} ${STEM}
    out vec3 vN;
    void main() { vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(onStem(position.y * .97, atan(position.x, position.z), .058), 1.); }`, /* glsl */ `
    precision highp float;
    in vec3 vN;
    out vec4 color;
    void main() { color = vec4(vec3(.010, .034, .028) + vec3(.05, .10, .10) * pow(max(0., dot(vN, vec3(.5, 0., -.85))), 2.), 1.); }`)), 1);
  const stem = [];
  for (let side = 0; side < 4; side++) fill(0.1, 2.95, () => 0.1, (p, y) => stem.push({ p, h: 0.1, a: [y, (side / 4) * 6.283, 0, 0] }));
  act.words(stem, /* glsl */ `
    ${SEED} ${STEM}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      P = onStem((aA.x + q.x * aSize.x) / 3.2, aA.y + q.y * aSize.y / .06, .064);
      C = vec4(vec3(.14, .46, .34) * (.6 + .5 * aSize.z), 1.);
      G = .05;
    }`);

  // Every blade of grass is a phrase too, and bends when the wind comes through.
  const blades = Array.from({ length: 1150 }, () => {
    const a = rnd() * 6.283, r = 0.5 + 15 * rnd() ** 0.7, p = fit(8);
    return { p, h: 0.115 + 0.006 * r, a: [Math.cos(a) * r, Math.sin(a) * r, rnd(), rnd()] };
  });
  act.words(blades, /* glsl */ `
    ${SEED}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      float y = q.x * aSize.x, wind = .22 + .16 * sin(uTime * 1.6 - aA.x * .7 + aA.z * 2.) + 1.1 * gust(uT - aA.x * .05) * (.7 + .3 * sin(uTime * 6. - aA.x + aA.z * 6.));
      P = vec3(aA.x, 0., aA.y) + vec3((aA.z - .5) * .5 * y, y - .10 * wind * y * y, (aA.w - .5) * .5 * y) + WIND * vec3(1., 0., 1.) * wind * .45 * y * y;
      P += vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * q.y * aSize.y * mix(1.05, .7, q.x);
      float far = length(aA.xy), close = smoothstep(1.2, 2.6, distance(P, cameraPosition));
      C = vec4(mix(vec3(.010, .065, .058), vec3(.13, .42, .36), q.x) * (.4 + .7 * aSize.z) * exp(-far * .07) * close * smoothstep(0., 3., uT), .5 * close);
      G = .05;
    }`, { order: 1 });
  act.dust([0.5, 0.62, 0.6], { count: 160, wide: 7, high: 7, size: 0.8 });
  return act;
};
