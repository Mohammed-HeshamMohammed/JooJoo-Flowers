// A cherry tree grows in front of a huge moon, bursts into bloom, and never stops letting its petals go.
import { BufferAttribute, BufferGeometry, Mesh, PlaneGeometry, Vector3 } from "three";
import { Act, HELP, instanced, random, smooth, wide, writer } from "../kit.js";

const LIGHT = /* glsl */ `const vec3 MOON = normalize(vec3(-.42, .34, -1.));`;

/** Grows the tree: its limbs as chains of points { at, r, t } (where, how thick, when it gets there), and the ends of the twigs. */
function tree(rnd) {
  const limbs = [], tips = [], turn = new Vector3();
  const grow = (at, dir, long, r, t, depth) => {
    const steps = depth < 2 ? 6 : 4, chain = [{ at: at.clone(), r, t }], p = at.clone(), d = dir.clone();
    for (let i = 0; i < steps; i++) {
      turn.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(depth ? 0.42 : 0.34);
      d.add(turn);
      if (depth > 1) d.y += p.y > 4.7 ? -0.16 : 0.03; // a wide, flat crown
      if (p.y < 1.9 && depth) d.y += 0.12;
      d.normalize();
      p.addScaledVector(d, long / steps);
      r *= depth ? 0.925 : 0.95;
      t += depth ? 0.13 : 0.24;
      chain.push({ at: p.clone(), r, t });
    }
    limbs.push(chain);
    if (depth === 5) return tips.push({ at: p.clone(), t });
    if (depth > 2) tips.push({ at: chain[2].at.clone().add(turn), t });
    const n = depth === 0 ? 5 : depth < 3 ? 3 : 2, start = rnd() * 6.283;
    const side = new Vector3().crossVectors(d, new Vector3(0.3, 0.2, 1)).normalize(), up = new Vector3().crossVectors(side, d);
    for (let k = 0; k < n; k++) {
      const a = start + ((k + rnd() * 0.5) / n) * 6.283, open = depth === 0 ? 0.85 + rnd() * 0.3 : 0.45 + rnd() * 0.4;
      const next = d.clone().multiplyScalar(Math.cos(open)).addScaledVector(side, Math.sin(open) * Math.cos(a)).addScaledVector(up, Math.sin(open) * Math.sin(a));
      grow(p, next, long * (depth ? 0.78 : 0.82), r * (n > 2 ? 0.66 : 0.74), t, depth + 1);
    }
  };
  grow(new Vector3(), new Vector3(0.16, 1, 0.04), 1.75, 0.3, 0.3, 0);
  return { limbs, tips };
}

export default stage => {
  const act = new Act(stage, {
    bloom: [0.05, 0.26], threshold: 0.55, radius: 0.6, reach: [2.2, 20], polar: [0.6, 1.63], spin: 0.35,
    shots: [
      [0, 0.95, 0, 3.6, -42, 7, 0.3],
      [4.4, 2.6, 0, 5.8, -22, 2, 0.35],
      [8.8, 4.0, 0, 4.3, 2, -5, 0.15],
      [12.4, 3.7, 0, 6.6, 30, -5, 0.3],
      [18, 3.05, 0, 10.6, 15, -3, 0.5],
    ],
  });
  act.sky(/* glsl */ `
    ${LIGHT}
    vec3 sky(vec3 d) {
      float h = max(d.y, 0.), az = atan(d.x, d.z), to = max(0., dot(d, MOON)), r = acos(min(1., to));
      vec2 m = vec2(cos(az), sin(az));
      vec3 c = mix(vec3(.105, .040, .090), vec3(.012, .009, .040), smoothstep(0., .62, h));
      c += vec3(.26, .13, .16) * pow(to, 9.) * .55 + stars(d, 80.) * vec3(1., .85, .9) * smoothstep(.15, .5, h) * smoothstep(.22, .55, r);
      vec3 s = normalize(cross(vec3(0., 1., 0.), MOON));
      vec2 q = vec2(dot(d, s), dot(d, cross(MOON, s))) / .17;
      float spots = noise(q * 2. + 5.) * .6 + noise(q * 4.6 + 9.) * .4;
      c = mix(c, vec3(.80, .60, .53) * (.66 + .46 * spots) * (1. - .25 * dot(q, q)), smoothstep(.1712, .1690, r));
      float cloud = smoothstep(.5, .95, noise(vec2(m.x * 3. + m.y * 4. + uTime * .008, h * 17.)) * .6 + noise(vec2(m.y * 8. - m.x * 5. + uTime * .012, h * 42.)) * .4) * smoothstep(.02, .10, h) * smoothstep(.55, .2, h);
      c = mix(c, vec3(.20, .085, .13) + vec3(.30, .18, .17) * pow(to, 12.), cloud * .5);
      c = mix(c, vec3(.040, .016, .046), smoothstep(.003, -.003, d.y - .035 - .055 * noise(m * 2.6 + 1.) - .015 * noise(m * 12.)));
      return mix(c, vec3(.016, .006, .016), smoothstep(.012, -.05, d.y));
    }`);

  const rnd = random(41), { fit, next, fill } = writer(rnd), { limbs, tips } = tree(rnd);

  // The wood. Every ring of points thickens from nothing when the growth gets there.
  const at = [], normal = [], when = [], index = [], SIDES = 7, tangent = new Vector3(), u = new Vector3(), v = new Vector3(), ref = new Vector3(0.31, 0.12, 0.94);
  const frame = (chain, i) => {
    tangent.subVectors(chain[Math.min(i + 1, chain.length - 1)].at, chain[Math.max(i - 1, 0)].at).normalize();
    u.crossVectors(tangent, ref).normalize();
    v.crossVectors(tangent, u);
  };
  for (const chain of limbs) chain.forEach(({ at: p, r, t }, i) => {
    frame(chain, i);
    const first = at.length / 3, foot = p.y < 0.35 ? 1 + (0.35 - p.y) * 1.7 : 1;
    for (let k = 0; k <= SIDES; k++) {
      const a = (k / SIDES) * 6.283, c = Math.cos(a), s = Math.sin(a);
      at.push(p.x, p.y, p.z); normal.push(u.x * c + v.x * s, u.y * c + v.y * s, u.z * c + v.z * s); when.push(t, r * foot);
      if (i && k < SIDES) { const b = first + k, below = b - SIDES - 1; index.push(below, b, below + 1, b, b + 1, below + 1); }
    }
  });
  const wood = new BufferGeometry();
  wood.setIndex(index);
  for (const [name, data, n] of [["position", at, 3], ["normal", normal, 3], ["aWhen", when, 2]]) wood.setAttribute(name, new BufferAttribute(new Float32Array(data), n));
  act.show(new Mesh(wood, act.material(/* glsl */ `
    ${HELP}
    in vec2 aWhen;
    out vec3 vN, vP;
    void main() {
      vN = normal;
      vP = position + normal * aWhen.y * smoothstep(aWhen.x, aWhen.x + 1.3, uT);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    precision highp float;
    uniform vec3 cameraPosition;
    ${LIGHT}
    in vec3 vN, vP;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      float edge = pow(1. - abs(dot(N, V)), 2.5), bark = .75 + .25 * sin(vP.y * 60. + sin(vP.x * 23.) * 3. + vP.z * 31.);
      color = vec4(vec3(.040, .015, .020) * bark * (.6 + .5 * N.y) + vec3(.62, .36, .36) * edge * smoothstep(-.2, .8, dot(N, MOON)) * .55, 1.);
    }`)), 1);

  // Words up the trunk and out along the thick limbs. Each follows the bend: from, middle, to.
  const bark = [];
  for (const chain of limbs) {
    if (chain[0].r < 0.075) continue;
    const far = [0]; for (let i = 1; i < chain.length; i++) far.push(far[i - 1] + chain[i].at.distanceTo(chain[i - 1].at));
    const long = far.at(-1), point = s => { let i = 1; while (i < chain.length - 1 && far[i] < s) i++; const k = (s - far[i - 1]) / (far[i] - far[i - 1]); return { at: chain[i - 1].at.clone().lerp(chain[i].at, k), r: chain[i - 1].r + (chain[i].r - chain[i - 1].r) * k, t: chain[i - 1].t + (chain[i].t - chain[i - 1].t) * k }; };
    const h = Math.min(0.13, chain[0].r * 0.75), sides = Math.max(3, Math.floor((6.283 * chain[0].r) / (h * 0.95)));
    for (let k = 0; k < sides; k++) fill(0.02, long, () => h, (p, s, high) => {
      const l = wide(p) * high, a = point(s), m = point(s + l / 2), b = point(Math.min(long, s + l));
      bark.push({ p, h: high, a: [...a.at, a.t], b: [...b.at, m.r], c: [...m.at, (k / sides) * 6.283] });
    });
  }
  act.words(bark, /* glsl */ `
    ${LIGHT}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      vec3 K = 2. * aC.xyz - .5 * (aA.xyz + aB.xyz), T = normalize(mix(K - aA.xyz, aB.xyz - K, q.x));
      vec3 U = normalize(cross(T, vec3(.31, .12, .94))), V = cross(T, U), N = U * cos(aC.w) + V * sin(aC.w), up = cross(N, T);
      float grown = smoothstep(aA.w + .3, aA.w + 1.5, uT);
      P = mix(mix(aA.xyz, K, q.x), mix(K, aB.xyz, q.x), q.x) + N * (aB.w * grown + .010) + up * q.y * aSize.y * grown;
      C = vec4(vec3(.46, .17, .19) * (.45 + .5 * aSize.z + .5 * max(0., dot(N, MOON))) * grown, .6 * grown);
      G = .03;
    }`);

  // Blossoms: five petals each, in clusters round the ends of the twigs.
  const OPEN = /* glsl */ `
    /** Springs open a little too far, then settles. */
    float opened(float when) { float x = clamp((uT - when) / 1.3, 0., 1.); return x * x * (3. - 2. * x) * (1. + .35 * sin(x * 3.1416)); }`;
  const flowers = [], look = [], words = [], middle = new Vector3(0.1, 3.7, 0);
  const bloom = t => 5.2 + (t - 3) * 1.25;
  for (const tip of tips) {
    const out = tip.at.clone().sub(middle).normalize(), when = bloom(tip.t) + rnd() * 0.7;
    for (let k = 0; k < 11; k++) {
      const a = rnd() * 6.283, y = rnd() * 2 - 1, s = Math.sqrt(1 - y * y), far = 0.36 * Math.cbrt(rnd()), d = new Vector3(Math.cos(a) * s, y * 0.8, Math.sin(a) * s);
      const p = tip.at.clone().addScaledVector(d, far), n = d.multiplyScalar(0.9).add(out).add(new Vector3(0, 0.35, 0)).normalize();
      flowers.push(p.x, p.y, p.z, when + rnd() * 0.9);
      look.push(n.x, n.y, n.z, rnd());
    }
    if (rnd() < 0.8) {
      const p = fit(5), n = out.clone().add(new Vector3((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.9)).normalize(), c = tip.at.clone().addScaledVector(n, 0.46 + rnd() * 0.12).add(new Vector3(0, (rnd() - 0.5) * 0.35, 0));
      words.push({ p, h: 0.19 + rnd() * 0.07, a: [c.x, c.y, c.z, when + 0.7 + rnd()], b: [n.x, n.y, n.z, (rnd() - 0.5) * 0.7] });
    }
  }
  const PETAL = /* glsl */ `
    void basis(vec3 N, float turn, out vec3 U, out vec3 V) { vec3 u = normalize(cross(N, vec3(.29, .87, .4))), v = cross(N, u); U = u * cos(turn) + v * sin(turn); V = v * cos(turn) - u * sin(turn); }`;
  act.show(new Mesh(instanced(new PlaneGeometry(2, 2), flowers.length / 4, { aA: [flowers, 4], aB: [look, 4] }), act.material(/* glsl */ `
    ${HELP} ${LIGHT} ${OPEN} ${PETAL}
    in vec4 aA, aB;
    out vec2 vAt;
    out float vLight, vTint;
    void main() {
      vec3 U, V, N = normalize(aB.xyz + .10 * vec3(sin(uTime * 1.3 + aB.w * 40.), 0., cos(uTime * 1.1 + aB.w * 60.)));
      basis(N, aB.w * 6.283, U, V);
      vec3 P = aA.xyz + (U * position.x + V * position.y) * (.070 + .038 * aB.w) * opened(aA.w) + N * .03 * dot(position.xy, position.xy);
      vAt = position.xy; vTint = aB.w; vLight = .34 + .30 * abs(dot(N, MOON)) + .26 * max(0., N.y) + .22 * smoothstep(2.4, 5.4, P.y);
      gl_Position = uT < aA.w ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(P, 1.);
    }`, /* glsl */ `
    precision highp float;
    in vec2 vAt;
    in float vLight, vTint;
    out vec4 color;
    void main() {
      float r = length(vAt), a = atan(vAt.y, vAt.x) / 1.256637, t = abs(fract(a) - .5) * 2.; // t: 1 along a petal, 0 between two
      float rim = mix(.40, .99, pow(t, .42)) - .17 * smoothstep(.80, 1., t), in_ = rim - r;
      vec3 c = mix(vec3(.88, .16, .36), mix(vec3(1.0, .56, .70), vec3(1.0, .74, .80), vTint), smoothstep(.10, .62, r)) * (.86 + .14 * smoothstep(0., .35, t));
      float thread = smoothstep(.09, .05, abs(r - .34)) * step(.6, abs(sin(a * 9.42)));
      c = mix(c, vec3(1.0, .62, .22), max(thread, smoothstep(.12, .07, r)) * .8);
      color = vec4(c * vLight, clamp(in_ / max(fwidth(r), .001) + .5, 0., 1.));
      if (color.a < .06) discard;
    }`, { alphaToCoverage: true })), 1);
  act.words(words, /* glsl */ `
    ${LIGHT}
    void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
      vec3 N = aB.xyz, T = normalize(cross(vec3(0., 1., 0.), N) + vec3(0., aB.w, 0.)), up = cross(N, T);
      float k = ease((uT - aA.w) / 1.4);
      P = aA.xyz + N * (.04 * sin(uTime * 1.2 + aSize.z * 40.) + .5 * (1. - k)) + T * (q.x - .5) * aSize.x + up * q.y * aSize.y;
      C = vec4(mix(vec3(1.6, 1.25, 1.35), vec3(1.7, 1.55, 1.35), aSize.z), 1.) * k * smoothstep(-.25, .25, dot(N, normalize(cameraPosition - P)));
      G = -.92;
    }`, { order: 3 });

  // Petals on the wind. A cherry petal has a notch: it looks like a small heart.
  const falling = [], how = [];
  for (let i = 0; i < 640; i++) { const from = tips[Math.floor(rnd() * tips.length)].at; falling.push(from.x + (rnd() - 0.5) * 0.6, from.y, from.z + (rnd() - 0.5) * 0.6, bloom(4) + rnd() * 14); how.push(rnd(), rnd(), rnd(), rnd()); }
  act.show(new Mesh(instanced(new PlaneGeometry(2, 2), falling.length / 4, { aA: [falling, 4], aB: [how, 4] }), act.material(/* glsl */ `
    ${HELP} ${LIGHT} ${PETAL}
    in vec4 aA, aB;
    out vec2 vAt;
    out float vLight, vThere;
    void main() {
      float t = max(uT, uTime) - aA.w, f = t < 0. ? -1. : mod(t, 14.), speed = .42 + .25 * aB.x, down = min(f * speed, aA.y - .02), lies = smoothstep(0., .25, f * speed - aA.y + .25), T = f + aB.y * 50.;
      vec3 P = aA.xyz + vec3(.30 * down + .28 * sin(T * 1.3), -down, .10 * down + .28 * cos(T * 1.05));
      vec3 N = normalize(mix(vec3(sin(T * 2.1), cos(T * 1.7), sin(T * 1.4 + 1.)), vec3(.05 * sin(T), 1., .05), lies)), U, V;
      basis(N, aB.z * 6.283 + T * (1. - lies) * .8, U, V);
      P += (U * position.x + V * position.y) * (.045 + .028 * aB.w);
      vAt = position.xy; vThere = f < 0. ? 0. : smoothstep(0., .5, f) * smoothstep(14., 12.6, f); vLight = .34 + .5 * abs(dot(N, MOON)) + .15 * (1. - lies);
      gl_Position = vThere < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(P, 1.);
    }`, /* glsl */ `
    precision highp float;
    in vec2 vAt;
    in float vLight, vThere;
    out vec4 color;
    void main() {
      vec2 p = vec2(abs(vAt.x), vAt.y * 1.05 - .12);
      float in_ = .82 - length(vec2(p.x * 1.08, p.y - sqrt(p.x) * .62));
      color = vec4(mix(vec3(1.0, .42, .60), vec3(1.0, .72, .80), smoothstep(-.8, .6, vAt.y)) * vLight, clamp(in_ / max(fwidth(in_), .001) + .5, 0., 1.) * vThere);
      if (color.a < .06) discard;
    }`, { alphaToCoverage: true })), 1);
  act.rings([0.36, 0.10, 0.18], { from: 0.7, to: 13, begins: 0.2 });
  act.dust([0.62, 0.32, 0.36], { count: 150, wide: 7, high: 7, size: 0.8 });
  return act;
};
