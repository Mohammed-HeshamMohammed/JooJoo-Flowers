// A walk along a narrow path through a field full of roses, dandelions and lilies. Petals lie on the path, more and more of them, and
// where it ends, roses rise out of the field and come together into a heart.
import { CircleGeometry, Mesh, PlaneGeometry, Sphere, SphereGeometry, Vector3 } from "three";
import { copies, EDGE, leafMaterial, patch, rose, roseMaterial, ROSES, SHAPE, unit } from "../flowers.js";
import { Act, CURVE, heartLine, HELP, INK, instanced, mix, NOISE, random, smooth } from "../kit.js";

const bend = z => 1.2 * Math.sin(z * 0.38) * smooth(0, 6, z);  // the path: how far to the side it runs. The same formula is in GLSL
const broad = z => mix(0.62, 0.30, smooth(5, 10, z));            // and half its width: broader where it gets to the heart
const HIGH = 1.98, SIZE = 1.42, DEEP = 0.72;                    // the heart: how high it hangs, how large and how thick it is

/** For everything that grows. */
const FIELD = /* glsl */ `
  /** Everything moves a little in the air, more the taller it is. */
  vec3 sway(vec3 p) { float h = max(p.y, 0.); return p + vec3(sin(uTime * 1.15 + p.x * .8 + p.z * .5), 0., .6 * cos(uTime * .9 + p.z * .7 + p.x)) * .022 * h * h; }
  /** What would stand right in front of the camera makes way. */
  float clear(vec3 p) { return smoothstep(.30, .85, distance(p, cameraPosition)); }
  float opened(float when) { return ease((uT - when) / 2.4); }
  vec3 settle(vec3 p) { return sway(vec3(p.x, max(p.y, .012), p.z)); }
`;
const LIGHT = /* glsl */ `
  uniform vec3 cameraPosition;
  const vec3 SUN = normalize(vec3(-.20, .150, -1.));
  vec3 air(vec3 c, vec3 P) { float far = distance(P, cameraPosition); return mix(c, vec3(.62, .34, .25), (1. - exp(-far * .016)) * .8); }
  /** The low sun stands behind the flowers and shines through what is thin; from above comes the light of the sky. */
  vec3 lit(vec3 base, vec3 N, vec3 P, float thin) {
    vec3 V = normalize(cameraPosition - P);
    if (dot(N, V) < 0.) N = -N;
    float d = dot(N, SUN);
    vec3 c = base * (mix(vec3(.20, .16, .14), vec3(.50, .48, .60), .5 + .5 * N.y) + vec3(1.35, .86, .48) * max(0., d));
    return air(c + base * sqrt(base) * vec3(1.5, .95, .54) * max(0., -d) * thin, P);
  }
`;
/** The heart hangs in the air, breathing a little. */
const LIFT = /* glsl */ `
  vec3 lift(vec3 p) { return p * (1. + .016 * sin(uTime * 1.9)) + vec3(0., ${HIGH} + .035 * sin(uTime * .9), 0.); }
`;
const LILY = /* glsl */ `
  /** A lily, petals 1 long. i: which of its six petals. */
  vec3 onLily(float i, float open, float u, float v) {
    float outer = mod(i, 2.), angle = i * 1.0472, W = mix(.25, .18, outer), m = .5;
    vec3 turn = mix(vec3(9., -6., -12.), vec3(24. + 5. * outer, 22., 98. + 14. * sin(i * 5.)), open) * .0174533;
    float a = u, s = v * W, phi = turn.x + turn.y * min(a, m) / m;
    vec2 mid = arc(turn.x, turn.y, m, min(a, m));
    if (a > m) { mid += arc(phi, turn.z, 1. - m, a - m); phi += turn.z * (a - m) / (1. - m); }
    vec3 er = vec3(cos(angle), 0., sin(angle)), side = vec3(-er.z, 0., er.x), in_ = -er * cos(phi) + vec3(0., sin(phi), 0.);
    float lift = .55 * abs(v) * abs(s) + .035 * sin(u * 24. + i * 2.) * v * v * smoothstep(.1, .5, u);
    float r = .035 + .02 * outer + mid.x, bow = (1. - open) / max(r, .055) + .02, w = clamp(s * bow, -2.2, 2.2);   // a closed one is rolled up
    return er * r + vec3(0., mid.y, 0.) + side * sin(w) / bow + in_ * (lift * open + (1. - cos(w)) / bow);
  }
`;

export default stage => {
  // The walk: looking ahead along the path, now to one side, now to the other.
  const walk = [[0, 0.62, 2, 0.45], [2.2, 0.74, 4, -0.45], [4.4, 0.95, 6, 0.45], [6.6, 1.08, 7, -0.4], [8.8, 1.2, 6, 0.3], [11, 1.42, 3, 0]].map(([t, y, up, look]) => {
    const z = 15.8 - 0.8 * t, ahead = 3.1, x = bend(z - ahead) + look, dx = bend(z) - x;
    return [t, y, z - ahead, Math.hypot(dx, ahead), (Math.atan2(dx, ahead) * 180) / Math.PI, up, 0.3, x];
  });
  const act = new Act(stage, {
    bloom: [0.10, 0.16], threshold: 0.92, radius: 0.7, reach: [2.6, 17], polar: [0.7, 1.52], spin: 0.35,
    shots: [...walk, [14, 1.80, 0, 7.6, 9, 4, 0.42, 0], [18, 1.84, 0, 8.7, 3, 5.6, 0.46, 0]],
  });
  const rnd = random(23), away = () => (rnd() < 0.5 ? -1 : 1), any = n => Math.floor(rnd() * n);

  act.sky(/* glsl */ `
    const vec3 SUN = normalize(vec3(-.20, .150, -1.));
    vec3 sky(vec3 d) {
      float h = max(d.y, 0.), az = atan(d.x, d.z), to = max(0., dot(d, SUN));
      vec2 m = vec2(cos(az), sin(az));
      vec3 c = mix(vec3(1.0, .54, .25), vec3(.80, .36, .36), smoothstep(0., .17, h));
      c = mix(c, vec3(.27, .20, .44), smoothstep(.12, .42, h)); c = mix(c, vec3(.050, .080, .26), smoothstep(.38, .95, h));
      c = c * (.62 + .5 * pow(to, 2.)) + vec3(1., .58, .24) * (.55 * pow(to, 110.) + .34 * pow(to, 10.)) + vec3(2.2, 1.6, .9) * smoothstep(.99915, .9995, dot(d, SUN));
      float cloud = smoothstep(.48, .82, noise(vec2(m.x * 3. + m.y * 4. + uTime * .006, h * 17.)) * .6 + noise(vec2(m.y * 8. - m.x * 5. + uTime * .01, h * 44.)) * .4) * smoothstep(.07, .14, h) * smoothstep(.75, .3, h);
      c = mix(c, mix(vec3(.60, .30, .38), vec3(1.35, .74, .38), pow(to, 3.)), cloud * .6);
      // Hills in the haze, and two rows of trees.
      vec3 haze = mix(vec3(.46, .27, .30), vec3(1.0, .56, .28), pow(to, 4.));
      for (int i = 0; i < 3; i++) {
        float k = float(i), top = .056 - .022 * k + (i == 0 ? .046 : .020) * noise(m * (2.6 + k * 3.) + k * 7. + 1.) + (i == 0 ? .008 : .011) * noise(m * (11. + 9. * k) + k * 3.) + (i == 0 ? .001 : .006) * noise(m * 52. + k);
        float leaves = noise(vec2(az * 52., h * 90.) + k * 9.) * .6 + noise(vec2(az * 130., h * 210.)) * .4;
        c = mix(c, mix(haze * .84, mix(vec3(.030, .046, .018), vec3(.120, .125, .034), leaves * leaves), .14 + .28 * k), smoothstep(.0022, -.0022, d.y - top));
        c = mix(c, haze * .92, .55 * smoothstep(top, top - .05, d.y));                     // mist at their feet
      }
      return mix(c, vec3(.62, .35, .28), smoothstep(.004, -.004, d.y));
    }`);

  // ---- what grows where ----
  const near = (x, z) => (z > 1 ? Math.abs(x - bend(z)) : 0.45 + Math.hypot(x, z - 1));       // how far from the path
  const inField = (x, z) => Math.hypot(x, z) < 8.2 || (z > 0 && z < 17.4 && Math.abs(x - bend(z)) < 5.4);
  const when = z => (13 - z) * 0.12 - 1.6 + rnd() * 0.6;                                        // the field opens from here to the horizon
  // Flowers of one colour stand together: every plant takes after the nearest of these.
  const drifts = Array.from({ length: 90 }, () => ({ x: (rnd() * 2 - 1) * 9, z: rnd() * 27 - 9, rose: [0, 0, 1, 1, 2, 3, 4][any(7)], lily: [0, 0, 1, 1, 2][any(5)], mix: 0.35 + 0.5 * rnd() }));
  const drift = (x, z) => drifts.reduce((best, d) => { const far = (d.x - x) ** 2 + (d.z - z) ** 2; return far < best[0] ? [far, d] : best; }, [1e9])[1];
  const plants = [], weeds = [];
  const plant = (x, z) => {
    const d = drift(x, z), home = Math.hypot(x, z) < 3.2, kind = home || rnd() < d.mix ? "rose" : "lily", start = 1.3 * smooth(12.2, 14, z), r = kind === "rose" ? 0.48 + rnd() * 0.16 : 0.34 + rnd() * 0.08;
    if (inField(x, z) && near(x, z) > r + broad(z) + 0.08 + start && plants.every(p => Math.hypot(p.x - x, p.z - z) > (p.r + r) * 0.84)) plants.push({ x, z, r, kind, colour: home ? 0 : d[kind] });
  };
  for (const side of [-1, 1]) for (let z = 13.7 + side * 0.2; z > 1.6; z -= 0.5) plant(bend(z) + side * (0.86 + rnd() * 0.4), z);
  for (let i = 0; i < 6000; i++) plant((rnd() * 2 - 1) * 8.4, rnd() * 26 - 8.4);
  const free = (x, z, r) => near(x, z) > broad(z) + 0.04 + r && plants.every(p => Math.hypot(p.x - x, p.z - z) > p.r * 0.9 + r);
  for (let i = 0; i < 5000 && weeds.length < 200; i++) {
    const first = weeds.length < 85, z = first ? 9.5 + rnd() * 7.6 : 1 + rnd() * 16, x = bend(z) + away() * (broad(z) + 0.1 + (first ? 2.6 : 1.5) * rnd() ** 1.4), white = rnd() < 0.34;
    if (free(x, z, 0.05) && weeds.every(l => Math.hypot(l.x - x, l.z - z) > (white && l.white ? 0.3 : 0.15))) weeds.push({ x, z, y: 0.24 + rnd() * 0.34, white, s: rnd() });
  }

  // The field in squares, so that only those in view are drawn. Close to the path everything has all its detail; farther off nobody would see it.
  const squares = new Map(), SIDE = 4.5, stems = [], threads = [], bushes = [], shade = [];
  const square = (x, z, level) => {
    const i = Math.floor(x / SIDE), k = Math.floor(z / SIDE), key = `${level} ${i} ${k}`;
    if (!squares.has(key)) squares.set(key, { level, petals: [], leaves: [], lilies: [], sphere: new Sphere(new Vector3((i + 0.5) * SIDE, 0.6, (k + 0.5) * SIDE), SIDE * 0.71 + 1) });
    return squares.get(key);
  };
  const leaf = (to, at, D, size, kind, across) => to.leaves.push([[...at, size], [...D, rnd() * 2 - 1], [kind, across, rnd(), 0]]);
  for (const { x, z, r, kind, colour } of plants) {
    const level = z > 1.5 && near(x, z) < 1.35 ? 0 : near(x, z) < 2.8 || Math.hypot(x, z) < 3.4 ? 1 : 2, to = square(x, z, level), home = z > 1 ? Math.sign(bend(z) - x) : 0;
    shade.push([x + 0.12, z + 0.3, r * 1.5, r * 1.9]);
    if (kind === "rose") {
      const tall = 0.42 + rnd() * 0.14, n = [10, 9, 8][level];
      bushes.push([x, tall, z, r]);
      for (let i = 0; i < n; i++) {
        const y = 0.12 + 0.88 * ((i + 0.5) / n), a = i * 2.39996 + rnd() * 0.5, c = Math.sqrt(1 - y * y), d = [Math.cos(a) * c, y, Math.sin(a) * c];
        to.petals.push(...rose([x + d[0] * r * 0.98, tall + d[1] * (tall + 0.06), z + d[2] * r * 0.98], 0.108 + rnd() * 0.032, unit(d[0] + home * 0.25, d[1] + 0.45, d[2] + 0.35), when(z), colour, [17, 11, 9][level], rnd()));
      }
      for (let i = 0; i < [160, 84, 46][level]; i++) {
        const y = -0.85 + 1.85 * rnd(), a = rnd() * 6.283, c = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * c, y, Math.sin(a) * c], w = rnd() * 6.283;
        leaf(to, [x + d[0] * r * 0.9, tall + d[1] * tall * 0.92, z + d[2] * r * 0.9], unit(d[0] * 0.9 + Math.cos(w) * 0.8, d[1] * 0.5 + 0.1 + Math.sin(w) * 0.5, d[2] * 0.9 + Math.sin(w * 1.7) * 0.8), (0.13 + rnd() * 0.07) * (level ? 1.25 : 1), 0, 0.36);
      }
    } else for (let k = 0; k < (level === 2 ? 2 : 3); k++) {
      const a = k * 2.1 + rnd(), sx = x + Math.cos(a) * r * 0.55, sz = z + Math.sin(a) * r * 0.55, high = 0.74 + rnd() * 0.42, lean = [Math.cos(a) * 0.08, Math.sin(a) * 0.08];
      stems.push([[sx, sz, high, 0.013], [lean[0], lean[1], 0, rnd()]]);
      for (let i = 0, n = level ? 13 : 26; i < n; i++) { const t = 0.12 + 0.78 * (i / n), w = i * 2.39996; leaf(to, [sx + lean[0] * t * t, high * t, sz + lean[1] * t * t], unit(Math.cos(w), 0.55 - 0.3 * t, Math.sin(w)), 0.24 - 0.09 * t, 2, 0.1); }
      const blooms = 3;
      for (let i = 0; i <= blooms; i++) {
        const bud = i === blooms, w = (i / (blooms + 1)) * 6.283 + rnd() * 0.6, F = bud ? unit(Math.cos(w) * 0.35, 1, Math.sin(w) * 0.35) : unit(Math.cos(w) + home * 0.35, 0.42, Math.sin(w) + 0.55), t = when(z), size = bud ? 0.13 : 0.235 + rnd() * 0.05;
        const from = [sx + lean[0], high, sz + lean[1]], at = from.map((v, n) => v + F[n] * (bud ? 0.05 : 0.10) + (n === 1 ? 0.04 * i : 0));
        stems.push([[...from, 0.009], [at[0] - from[0], at[1] - from[1], at[2] - from[2], 9]]);
        for (let p = 0; p < 6; p++) to.lilies.push([[...at, size], [...F, bud ? 99 : t], [p, colour, rnd(), 0]]);
        if (!bud && level < 2) for (let p = 0; p < 7; p++) threads.push([[...at, size], [...F, t], [p, colour, rnd(), 0]]);
      }
    }
  }

  // ---- roses, leaves, lilies ----
  const field = { help: FIELD, light: LIGHT };
  const petalLook = roseMaterial(act, { ...field, place: "open = opened(aB.w); size *= clear(at);" }), leafLook = leafMaterial(act, { ...field, place: "L *= clear(at);" });
  const lilyLook = act.material(/* glsl */ `
  ${HELP} ${FIELD} ${SHAPE} ${LILY}
  in vec4 aA, aB, aC;
  out vec2 vAt;
  out vec3 vN, vP;
  out vec4 vWhat;
  void main() {
    float u = position.x, v = position.y * 1.02, open = opened(aB.w), size = aA.w * mix(.62, 1., open) * clear(aA.xyz), e = .02;
    vec3 q = onLily(aC.x, open, u, v), a = onLily(aC.x, open, u + e, v) - q, s = onLily(aC.x, open, u, v + e) - q;
    vN = stand(aB.xyz, normalize(cross(a, s) + 1e-9)); vP = sway(aA.xyz + size * stand(aB.xyz, q));
    vAt = vec2(u, v); vWhat = vec4(aC.xyz, open);
    gl_Position = size < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
  }`, /* glsl */ `
  ${HELP} ${LIGHT} ${EDGE}
  in vec2 vAt;
  in vec3 vN, vP;
  in vec4 vWhat;
  out vec4 color;
  void main() {
    float u = vAt.x, w = pow(max(0., sin(3.14159 * pow(clamp(u, 0., 1.), .74))), .72), rim = w - abs(vAt.y), cover = inside(rim), kind = vWhat.y, side = abs(vAt.y) / max(w, .05);
    if (cover < .06) discard;
    vec3 c = kind < .5 ? mix(vec3(.88, .07, .30), vec3(1., .82, .88), smoothstep(.40, .98, side + .25 * smoothstep(.7, 1., u))) : kind < 1.5 ? mix(vec3(.90, .84, .74), vec3(.86, .77, .72), side) : mix(vec3(.96, .24, .02), vec3(1., .46, .08), side);
    c = mix(c, c * vec3(.80, .92, .62), smoothstep(.07, .02, abs(vAt.y)) * .7);
    vec2 p = vec2(u * 24., vAt.y * 4.5), cell = floor(p);
    float h = hash(cell.x * 7.1 + cell.y * 3.3 + vWhat.x), dot_ = smoothstep(.30, .16, length((fract(p) - .5 - .3 * (vec2(h, fract(h * 17.)) - .5)) * vec2(.8, 1.)));
    if (kind < .5 || kind > 1.5) c = mix(c, vec3(.26, .0, .05), dot_ * step(.42, h) * smoothstep(.10, .2, u) * smoothstep(.62, .42, u + .2 * side) * .8);
    c = mix(c, vec3(.52, .74, .20), smoothstep(.20, .02, u) * .85);
    c = mix(vec3(.50, .62, .26), c, max(vWhat.w, step(kind, 1.5) * .35));   // a bud is still green
    color = vec4(lit(c, normalize(vN), vP, .8) * mix(.55, 1., smoothstep(0., .4, u)), cover);
  }`, { alphaToCoverage: true });
  const DETAIL = [[patch(5, 4), patch(3, 2), patch(8, 4)], [patch(3, 2), patch(2, 1), patch(4, 2)], [patch(2, 2), patch(2, 1), patch(3, 2)]];
  const drawSquares = () => {
    for (const { level, petals, leaves, lilies, sphere } of squares.values()) [[petals, petalLook], [leaves, leafLook], [lilies, lilyLook]].forEach(([list, look], i) => {
      if (!list.length) return;
      const mesh = act.show(new Mesh(copies(DETAIL[level][i], list), look), 1);
      mesh.geometry.boundingSphere = sphere;
      mesh.frustumCulled = true;
    });
  };
  // The threads in the middle of a lily.
  act.show(new Mesh(copies(patch(6, 1), threads), act.material(/* glsl */ `
    ${HELP} ${FIELD} ${SHAPE}
    in vec4 aA, aB, aC;
    out vec2 vAt;
    out vec3 vN, vP;
    out float vOne;
    void main() {
      float u = position.x, open = opened(aB.w), size = aA.w * mix(.62, 1., open) * clear(aA.xyz), a = aC.x * 1.0472 + .5, lean = aC.x > 5.5 ? .05 : mix(.04, .40, open) + .08 * aC.z, high = aC.x > 5.5 ? .84 : .70;
      vec3 er = vec3(cos(a), 0., sin(a)), q = er * (high * u * sin(lean) + .16 * open * u * u) + vec3(0., high * u * cos(lean), 0.);
      vP = sway(aA.xyz + size * stand(aB.xyz, q));
      vec3 D = normalize(sway(aA.xyz + size * stand(aB.xyz, q + er * .02 + vec3(0., .05, 0.))) - vP), S = normalize(cross(D, cameraPosition - vP));
      vP += S * position.y * .045 * size;
      vAt = position.xy; vN = normalize(cross(S, D)); vOne = aC.x;
      gl_Position = open < .3 || size < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${EDGE}
    in vec2 vAt;
    in vec3 vN, vP;
    in float vOne;
    out vec4 color;
    void main() {
      float u = vAt.x, tip = vOne > 5.5 ? smoothstep(.93, .97, u) * .55 : step(.86, u) * sqrt(max(0., 1. - pow((u - .93) / .07, 2.))) * .62, w = max(tip, .22), cover = inside(w - abs(vAt.y));
      if (cover < .06) discard;
      color = vec4(lit(tip > .1 ? (vOne > 5.5 ? vec3(.62, .30, .34) : vec3(.44, .13, .03)) : vec3(.66, .82, .48), normalize(vN), vP, .4), cover);
    }`, { alphaToCoverage: true })), 1);

  // ---- dandelions: gold ones, and white ones that lose their seeds to the wind ----
  const gold = [], puffs = [], hearts = [], flying = [];
  for (const d of weeds) {
    const lean = [(rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12], at = [d.x + lean[0], d.y, d.z + lean[1]], up = unit(lean[0] * 3, 1, lean[1] * 3 + 0.25), t = when(d.z);
    stems.push([[d.x, d.z, d.y, 0.0085], [lean[0], lean[1], 1, rnd()]]);
    for (let i = 0; i < 5; i++) { const w = i * 1.257 + d.s * 6; leaf(square(d.x, d.z, 1), [d.x, 0.02, d.z], unit(Math.cos(w), 0.42 + 0.3 * rnd(), Math.sin(w)), 0.2 + rnd() * 0.1, 1, 0.2); }
    if (d.white) {
      const n = 84, R = 0.100 + rnd() * 0.025;
      hearts.push([...at.map((v, k) => v + (k === 1 ? 0.02 : 0)), R]);
      for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, c = Math.sqrt(1 - y * y), a = i * 2.39996; puffs.push([[at[0], at[1] + 0.02, at[2], R], [Math.cos(a) * c, y, Math.sin(a) * c, i + rnd()]]); }
      flying.push([[at[0], at[1] + 0.05, at[2], rnd()], [Math.max(0, (13.5 - d.z) / 0.8) + rnd() * 4, 0, 0, 0]]);
    } else for (const [ring, n, L] of [[0, 21, 0.075], [1, 17, 0.06], [2, 11, 0.042]]) for (let i = 0; i < n; i++) gold.push([[...at, L * (0.92 + rnd() * 0.16)], [...up, t], [(i / n) * 6.283 + ring + d.s * 9, ring, rnd(), 0]]);
  }
  act.show(new Mesh(copies(patch(3, 1), gold), act.material(/* glsl */ `
    ${HELP} ${FIELD} ${SHAPE}
    in vec4 aA, aB, aC;
    out vec3 vN, vP, vWhat;
    void main() {
      float u = position.x, open = mix(.5, 1., opened(aB.w)), lean = mix(.05 + .06 * aC.y, 1.42 - .52 * aC.y, open) + .25 * u * open, k = aA.w * clear(aA.xyz);
      vec3 er = vec3(cos(aC.x), 0., sin(aC.x)), side = vec3(-er.z, 0., er.x), q = er * (.004 + k * u * sin(lean)) + vec3(0., k * u * cos(lean) + .006 * aC.y, 0.) + side * position.y * .0085 * (.55 + .45 * u);
      vP = sway(aA.xyz + stand(aB.xyz, q)); vN = stand(aB.xyz, er * -cos(lean) + vec3(0., sin(lean), 0.));
      vWhat = vec3(u, aC.yz);
      gl_Position = k < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT}
    in vec3 vN, vP, vWhat;
    out vec4 color;
    void main() {
      vec3 c = mix(vec3(.94, .40, .005), vec3(1., .72, .02), smoothstep(.1, .8, vWhat.x)) * (.86 + .28 * vWhat.z) * mix(1., .88, vWhat.y * .5);
      color = vec4(lit(c, normalize(vN), vP, .7) * mix(.5, 1., smoothstep(0., .4, vWhat.x)), 1.);
    }`)), 1);
  drawSquares();
  // A white one: a brown button in the middle, stalks, and on every stalk a parachute.
  act.show(new Mesh(instanced(new SphereGeometry(1, 10, 8), hearts.length, { aA: [hearts.flat(), 4] }), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA;
    out vec3 vN;
    void main() { vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(sway(aA.xyz + position * aA.w * .20 * clear(aA.xyz)), 1.); }`, /* glsl */ `
    precision highp float;
    in vec3 vN;
    out vec4 color;
    void main() { vec3 k = sin(vN * vec3(27., 23., 25.)); color = vec4(mix(vec3(.10, .055, .020), vec3(.34, .22, .09), .5 + .5 * k.x * k.y * k.z) * (.6 + .4 * vN.y), 1.); }`)), 1);
  act.show(new Mesh(copies(patch(1, 1), puffs), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out float vV;
    out vec3 vC;
    void main() {
      vec3 P = aA.xyz + aB.xyz * aA.w * mix(.18, 1., position.x), S = normalize(cross(aB.xyz, cameraPosition - P));
      vV = position.y; vC = mix(vec3(.30, .22, .12), vec3(.62, .54, .48), position.x) * clear(aA.xyz);
      gl_Position = projectionMatrix * viewMatrix * vec4(sway(P + S * position.y * .0011), 1.);
    }`, /* glsl */ `
    precision highp float;
    in float vV;
    in vec3 vC;
    out vec4 color;
    void main() { float k = .55 * smoothstep(1., .3, abs(vV)); color = vec4(vC * k, k); }`, INK)), 3);
  act.show(new Mesh(copies(new PlaneGeometry(2, 2), puffs), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out vec2 vAt;
    out vec3 vC;
    void main() {
      vec3 D = aB.xyz, U = normalize(cross(D, vec3(.31, .2, .93))), V = cross(D, U), P = sway(aA.xyz + (D + (U * position.x + V * position.y) * .46 * (.9 + .2 * fract(aB.w))) * aA.w);
      float to = max(0., dot(normalize(P - cameraPosition), normalize(vec3(-.20, .150, -1.))));
      vAt = position.xy; vC = (vec3(.50, .47, .50) + vec3(.80, .52, .28) * pow(to, 6.)) * clear(aA.xyz) * mix(.45, 1., smoothstep(-.6, .7, dot(D, normalize(cameraPosition - aA.xyz))));
      gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
    }`, /* glsl */ `
    precision highp float;
    in vec2 vAt;
    in vec3 vC;
    out vec4 color;
    void main() {
      float r = length(vAt), n = 13., a = abs(fract(atan(vAt.y, vAt.x) / 6.28319 * n) - .5) * 6.28319 / n * r, w = max(fwidth(vAt.x) * .9, .022);
      float hair = smoothstep(w, w * .3, a) * smoothstep(1., .80, r) * mix(.16, 1., smoothstep(.16, .03, fwidth(vAt.x)));
      float k = hair * .62 + .035 * smoothstep(1., .2, r) + .5 * smoothstep(.14, .05, r);
      color = vec4(vC * k, k * .8);
    }`, INK)), 4);
  act.show(new Mesh(copies(new PlaneGeometry(2, 2), flying), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out vec2 vAt;
    out float vThere;
    void main() {
      // Lets go at second aB.x, and again every 13 seconds.
      float t = max(uT, uTime) - aB.x, f = t < 0. ? 0. : mod(t, 13.), s = aA.w, w = min(1., f * .4);
      vec3 P = aA.xyz + normalize(vec3(1., .13, .16)) * .62 * f * f / (f + 1.2) + vec3(0., .12 * f + .10 * sin(f * 1.1 + s * 20.) * w, (s - .5) * .16 * f + .16 * sin(f * .8 + s * 50.) * w);
      vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), U = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vThere = (t < 0. ? 0. : smoothstep(0., .5, f) * smoothstep(9.5, 7., f)) * smoothstep(.9, 1.9, distance(P, cameraPosition)); vAt = position.xy;
      gl_Position = vThere < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(P + (R * (position.x + .25 * sin(f + s * 9.) * position.y) + U * position.y) * .050, 1.);
    }`, /* glsl */ `
    precision highp float;
    in vec2 vAt;
    in float vThere;
    out vec4 color;
    void main() {
      // From the side: hairs fan out upwards from the end of a stalk, with the seed below.
      vec2 p = vAt - vec2(0., -.05);
      float r = length(p), a = atan(p.x, p.y), n = 9., w = max(fwidth(vAt.x), .016), hair = abs(fract(a * n / 3.4 + .5) - .5) * 3.4 / n * r;
      float k = smoothstep(w, w * .3, hair) * step(abs(a), 1.62) * smoothstep(.95, .75, r) + .14 * step(abs(a), 1.6) * smoothstep(.95, .4, r);
      k = max(k, smoothstep(w, w * .3, abs(vAt.x)) * step(vAt.y, -.05) * step(-.80, vAt.y));
      float seed = smoothstep(1., .6, length((vAt - vec2(0., -.84)) / vec2(.045, .13)));
      color = vec4(mix(vec3(.95, .80, .68) * k, vec3(.20, .09, .04), seed), max(k * .6, seed)) * vThere;
    }`, INK)), 5);

  // ---- stems, the inside of the bushes, their shade ----
  act.show(new Mesh(copies(patch(5, 1), stems), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out vec3 vN, vP, vC;
    void main() {
      // Either from the ground (x, z, height, thickness; how far its top leans) or, where aB.w is 9, from one point by a step.
      float u = position.x;
      bool twig = aB.w > 8.;
      vec3 A = twig ? aA.xyz : vec3(aA.x, 0., aA.y), to = twig ? aB.xyz : vec3(aB.x, aA.z, aB.y);
      vP = sway(A + vec3(to.x * (twig ? u : u * u), to.y * u, to.z * (twig ? u : u * u)));
      vec3 D = normalize(to), S = normalize(cross(D, cameraPosition - vP));
      vN = normalize(cross(S, D) + S * position.y * .9);
      vP += S * position.y * aA.w * clear(vP);
      vC = aB.z == 1. && !twig ? mix(vec3(.22, .17, .06), vec3(.18, .26, .08), u) : vec3(.085, .17, .035);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT}
    in vec3 vN, vP, vC;
    out vec4 color;
    void main() { color = vec4(lit(vC, normalize(vN), vP, 1.2), 1.); }`)), 1);
  act.show(new Mesh(instanced(new SphereGeometry(1, 10, 7), bushes.length, { aA: [bushes.flat(), 4] }), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA;
    out vec3 vP, vAt;
    void main() { vAt = position; vP = sway(aA.xyz + position * vec3(aA.w, aA.y, aA.w) * .80); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, /* glsl */ `
    ${HELP} ${LIGHT} ${NOISE}
    in vec3 vP, vAt;
    out vec4 color;
    void main() { color = vec4(air(mix(vec3(.010, .022, .007), vec3(.040, .072, .016), noise(vAt.xy * 23. + vAt.z * 19.) * smoothstep(-.9, .8, vAt.y)), vP), 1.); }`)), 1);
  act.show(new Mesh(instanced(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shade.length, { aA: [shade.flat(), 4] }), act.material(/* glsl */ `
    in vec4 aA;
    out vec2 vAt;
    void main() { vAt = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(aA.x + position.x * aA.z, .006, aA.y + position.z * aA.w, 1.); }`, /* glsl */ `
    precision highp float;
    in vec2 vAt;
    out vec4 color;
    void main() { float k = smoothstep(1., .2, length(vAt)); color = vec4(0., 0., 0., k * .62); }`, INK)), -1);

  // ---- the ground with the path, and grass ----
  act.show(new Mesh(new CircleGeometry(70, 48).rotateX(-Math.PI / 2), act.material(/* glsl */ `
    out vec3 vP;
    void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, /* glsl */ `
    ${HELP} ${LIGHT} ${NOISE}
    in vec3 vP;
    out vec4 color;
    float bend(float z) { return 1.2 * sin(z * .38) * smoothstep(0., 6., z); }
    float broad(float z) { return mix(.62, .30, smoothstep(5., 10., z)); }
    void main() {
      vec2 p = vP.xz;
      float n = noise(p * 1.3) * .5 + noise(p * 5.) * .3 + noise(p * 17.) * .2, d = abs(p.x - bend(p.y)) + (noise(p * 4.) - .5) * .20 + (noise(p * 15.) - .5) * .08;
      vec3 grass = mix(vec3(.022, .040, .010), vec3(.078, .105, .022), n), sand = mix(vec3(.24, .150, .092), vec3(.38, .25, .165), noise(p * 23.) * .6 + n * .4) * (.8 + .4 * noise(p * 60.));
      vec3 c = mix(grass, sand, smoothstep(.10, -.06, d - broad(p.y)) * smoothstep(.9, 1.7, p.y) * smoothstep(20., 17., p.y));
      // Far away the field is all flowers.
      vec3 bloom = mix(mix(vec3(.50, .17, .17), vec3(.62, .40, .33), noise(p * vec2(.22, .5))), vec3(.16, .15, .06), .55 * smoothstep(.45, .8, noise(p * .7 + 7.)));
      c = mix(c, mix(bloom, vec3(.60, .33, .27), smoothstep(20., 60., length(p))), smoothstep(9., 20., length(p)) * .85);
      color = vec4(air(c * vec3(1.15, 1., .92), vP), 1.);
    }`)), -2);
  const blades = [];
  for (let i = 0; i < 30000 && blades.length < 9000; i++) {
    const z = 0.6 + rnd() * 17, x = bend(z) + away() * (broad(z) - 0.04 + 2.6 * rnd() ** 1.6), d = near(x, z) - broad(z);
    blades.push([[x, z, (0.07 + 0.17 * rnd()) * (0.35 + 0.65 * smooth(-0.05, 0.6, d)), rnd()], [rnd() * 6.283, rnd(), 0, 0]]);
  }
  act.show(new Mesh(copies(patch(2, 1), blades), act.material(/* glsl */ `
    ${HELP}
    in vec4 aA, aB;
    out vec3 vN, vP;
    out vec2 vAt;
    void main() {
      float u = position.x, a = aB.x, lean = .25 + .75 * aA.w;
      vec3 D = vec3(cos(a), 0., sin(a)), S = vec3(-D.z, 0., D.x), wind = vec3(1., 0., .3) * (.05 + .05 * sin(uTime * 1.7 - aA.x * .9 + aA.w * 3.));
      vP = vec3(aA.x, 0., aA.y) + aA.z * (vec3(0., u, 0.) + D * lean * u * u * .7) + wind * u * u * aA.z * 3. + S * position.y * .0062 * (1. - u * u);
      vN = normalize(D * -1. + vec3(0., lean * u, 0.)); vAt = vec2(u, aB.y);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT}
    in vec3 vN, vP;
    in vec2 vAt;
    out vec4 color;
    void main() { color = vec4(lit(mix(vec3(.026, .050, .010), mix(vec3(.12, .20, .030), vec3(.24, .25, .045), vAt.y), vAt.x), normalize(vN), vP, 1.5), 1.); }`)), 0);

  // ---- small flowers in the grass, and the rest of the field up to the horizon ----
  const small = [];
  for (let i = 0; i < 9000 && small.length < 1400; i++) {
    const z = 0.8 + 16.6 * rnd(), x = bend(z) + away() * (broad(z) + 0.02 + 2.3 * rnd() ** 1.5);
    if (free(x, z, 0)) small.push([[x, 0.06 + 0.20 * rnd(), z, 0.026 + 0.026 * rnd()], [any(5), rnd(), rnd() - 0.5, 0]]);
  }
  act.show(new Mesh(copies(new PlaneGeometry(2, 2), small), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out vec2 vAt, vWhat;
    out vec3 vN, vP;
    void main() {
      vN = normalize(vec3(aB.z * 1.2, 1., .45));
      vec3 R = normalize(cross(vN, vec3(.3, .1, 1.)));
      vP = sway(aA.xyz + (R * position.x + cross(R, vN) * position.y) * aA.w * clear(aA.xyz) * mix(.3, 1., opened((13. - aA.z) * .12 - 1.6)));
      vAt = position.xy; vWhat = aB.xy;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${EDGE}
    in vec2 vAt, vWhat;
    in vec3 vN, vP;
    out vec4 color;
    const vec3 SMALL[5] = vec3[5](vec3(.95, .93, .90), vec3(.24, .36, .92), vec3(.66, .36, .86), vec3(1., .72, .04), vec3(1., .42, .60));
    void main() {
      float kind = vWhat.x, r = length(vAt), a = atan(vAt.y, vAt.x) + vWhat.y * 6.28, cover = inside(mix(.55, .98, pow(abs(cos(a * (kind < .5 ? 5.5 : 2.5))), .45)) - r);
      if (cover < .06) discard;
      vec3 c = mix(SMALL[int(kind + .5)] * (.72 + .4 * r), kind > 2.5 && kind < 3.5 ? vec3(.80, .36, .0) : vec3(1., .66, .03), smoothstep(.30, .24, r));
      color = vec4(lit(c, vN, vP, .5), cover);
    }`, { alphaToCoverage: true })), 1);
  // Farther away a whole plant is one picture that turns to whoever looks: leaves with nine flowers on them.
  const beyond = [];
  while (beyond.length < 4600) {
    const a = rnd() * 6.283, r = 4 + 62 * rnd() ** 1.8, x = Math.cos(a) * r, z = 4.5 + Math.sin(a) * r;
    if (inField(x, z)) continue;
    const i = Math.round(x * 0.4 + rnd() * 0.8), k = Math.round(z * 0.4 + rnd() * 0.8), d = drifts[(((i * 7 + k * 13) % 90) + 90) % 90], lily = rnd() > d.mix;
    beyond.push([[x, 0.36 + 0.16 * rnd(), z, 0.46 + 0.16 * rnd() + 0.012 * Math.max(0, r - 14)], [lily ? 1 : 0, lily ? d.lily : d.rose, rnd(), 0]]);
  }
  act.show(new Mesh(copies(new PlaneGeometry(2, 2), beyond), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out vec2 vAt;
    out vec3 vP, vWhat;
    void main() {
      vP = sway(aA.xyz + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * position.x * 1.12 + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * position.y) * aA.w);
      vAt = position.xy; vWhat = aB.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${EDGE} ${ROSES} ${NOISE}
    in vec2 vAt;
    in vec3 vP, vWhat;
    out vec4 color;
    const vec3 STAR[3] = vec3[3](vec3(.95, .30, .50), vec3(1., .94, .86), vec3(.98, .36, .06));
    void main() {
      float s = vWhat.z, rim = .80 + .12 * sin(atan(vAt.y, vAt.x) * 9. + s * 40.) - length(vAt);
      int kind = int(vWhat.y + .5);
      vec3 c = mix(vec3(.022, .050, .014), vec3(.095, .155, .034), noise(vAt * 7. + s * 50.)) * (.7 + .4 * vAt.y);
      for (int i = 0; i < 9; i++) {
        float f = float(i), a = f * 2.39996 + s * 20.;
        vec2 q = (vAt - vec2(cos(a), .85 * sin(a) + .12) * sqrt((9. - f) / 9.) * .74) / .29;
        float r = length(q), b = atan(q.y, q.x) + f, in_ = vWhat.x > .5 ? mix(.34, 1.1, pow(abs(cos(b * 3.)), 1.3)) - r : .92 + .08 * cos(b * 5.) - r;
        if (in_ < 0.) continue;
        rim = max(rim, in_ * .29);
        c = vWhat.x > .5 ? STAR[kind] * (.62 + .4 * r + .12 * q.y) : mix(DEEP[kind], PALE[kind], (.25 + .75 * smoothstep(-.7, .6, sin(r * 13. - b * 2.))) * (.4 + .6 * r) + .18 * q.y);
      }
      float cover = inside(rim);
      if (cover < .06) discard;
      color = vec4(lit(c, normalize(vec3(vAt.x * .4, .55, 1.)), vP, .5), cover);
    }`, { alphaToCoverage: true })), 1);

  // ---- the heart ----
  const { points } = heartLine(128), at = i => points[((Math.floor(i) % 256) + 256) % 256];
  const onHeart = (s, f, side) => {
    const i = Math.floor(s * 128), t = s * 128 - i, k = Math.sin((f * Math.PI) / 2) * SIZE;
    return new Vector3(mix(at(2 * i), at(2 * i + 2), t) * k, mix(at(2 * i + 1), at(2 * i + 3), t) * k, side * DEEP * Math.cos((f * Math.PI) / 2));
  };
  const places = [], together = [];
  for (let i = 0; i < 9000; i++) {
    const large = i < 5000, s = rnd(), f = rnd(), side = away(), p = onHeart(s, f, side), n = onHeart(s + 0.004, f, side).sub(onHeart(s - 0.004, f, side)).cross(onHeart(s, f + 0.01, side).sub(onHeart(s, f - 0.01, side)));
    if (n.length() < rnd() * 0.0012 || places.some(q => q.p.distanceTo(p) < (large ? 0.212 : 0.150))) continue;   // small ones into the gaps
    places.push({ p, n: n.normalize().multiplyScalar(Math.sign(n.dot(p)) || 1), size: large ? 0.128 + rnd() * 0.018 : 0.088 + rnd() * 0.012 });
  }
  const low = Math.min(...places.map(q => q.p.y)), top = Math.max(...places.map(q => q.p.y));
  for (const { p, n, size } of places) {
    const a = rnd() * 6.283, r = 1.6 + 3.6 * rnd();
    together.push(...rose([p.x, p.y, p.z], size, [n.x, n.y, n.z], 9.3 + (3.1 * (p.y - low)) / (top - low) + rnd() * 0.7, 0, size > 0.11 ? 16 : 10, rnd(), [Math.cos(a) * r, 0.8 + rnd() * 0.2, Math.sin(a) * r, away()]));
  }
  act.show(new Mesh(copies(patch(3, 3), together), roseMaterial(act, {
    help: /* glsl */ `${FIELD.replace("return sway", "return ")} ${LIFT}`,
    light: LIGHT.replace("vec3 c = base * (mix(vec3(.20, .16, .14), vec3(.50, .48, .60), .5 + .5 * N.y)", "vec3 c = base * (vec3(.10, .08, .10) + vec3(.92, .72, .74) * pow(max(0., .30 + .70 * dot(N, normalize(vec3(-.45, .75, .5)))), 1.9)"),
    place: /* glsl */ `
      // Out of the field, in a turn around the middle, to its place in the heart.
      float x = clamp((uT - aB.w) / 2.4, 0., 1.), k = x * x * (3. - 2. * x);
      at = mix(aD.xyz, lift(at), k); at.xz = rot(3.6 * k * (1. - k) * aD.w) * at.xz; at.y += .8 * sin(3.14159 * k) * (1. - k);
      F = normalize(mix(vec3(0., 1., .3), F, k) + 1e-4);
      open = mix(.30, .86, ease((uT - aB.w - 1.6) / 1.5));
      size *= smoothstep(-.7, .1, uT - aB.w) * clear(at);`,
  })), 1);
  // What one sees between the roses.
  act.show(new Mesh(instanced(new PlaneGeometry(1, 1, 96, 12).translate(0.5, 0.5, 0), 2, { aSide: [[1, -1], 1] }), act.material(/* glsl */ `
    ${HELP} ${CURVE} ${LIFT}
    in float aSide;
    out vec3 vP;
    out float vHigh;
    void main() {
      float a = position.y * 1.5708;
      vec3 p = vec3(curve(position.x) * ${SIZE} * sin(a), aSide * ${DEEP} * cos(a));
      vHigh = p.y; vP = lift(p * .95);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${NOISE}
    in vec3 vP;
    in float vHigh;
    out vec4 color;
    void main() {
      if (vHigh > mix(${low.toFixed(2)}, ${top.toFixed(2)}, (uT - 12.2) / 3.1)) discard;
      color = vec4(vec3(.070, .002, .008) * (.5 + 1. * noise(vP.xy * 14. + vP.z * 9.)), 1.);
    }`, {}, { uCurve: { value: points } })), 1);

  // ---- loose petals: on the path, more of them the closer the heart is, in the air, and falling off the heart ----
  const loose = [];
  for (let i = 0; i < 1500; i++) { const z = 1.0 + 15.9 * rnd() ** 2; loose.push([[bend(z) + (rnd() + rnd() - 1) * (broad(z) + 0.08), 0.012 + 0.014 * rnd(), z, 0.062 + 0.026 * rnd()], [rnd() * 6.283, rnd() < 0.75 ? 0 : 1, 0, rnd()]]); }
  for (let i = 0; i < 170; i++) loose.push([[(rnd() * 2 - 1) * 5, rnd() * 3.4, -2 + rnd() * 17, 0.055 + 0.025 * rnd()], [0, any(3), 1, rnd()]]);
  for (let i = 0; i < 120; i++) { const a = rnd() * 6.283, r = 0.3 + 2.6 * rnd(); loose.push([[Math.cos(a) * r, rnd() * 3.4, Math.sin(a) * r, 0.06 + 0.025 * rnd()], [0, 0, 2, rnd()]]); }
  act.show(new Mesh(copies(patch(3, 2), loose), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out vec2 vAt;
    out vec3 vN, vP;
    out vec2 vWhat;
    void main() {
      float u = position.x - .5, v = position.y * .5, s = aB.w, t = uTime * (.35 + .3 * s), size = aA.w;
      vec3 q = vec3(u, (u * u + v * v) * .7, v), n = normalize(vec3(-1.4 * u, 1., -1.4 * v)), at = aA.xyz;
      if (aB.z < .5) { q.xy = rot(.3 * (s - .5)) * q.xy; q.xz = rot(aB.x) * q.xz; n.xz = rot(aB.x) * n.xz; }
      else {
        at.y = mod(aA.y - t * .5, 3.4);
        size *= smoothstep(0., .25, at.y) * smoothstep(3.4, 3., at.y) * (aB.z > 1.5 ? smoothstep(13., 15., uT) : 1.) * smoothstep(.9, 1.9, distance(at, cameraPosition));
        at += vec3(sin(t * 1.9 + s * 40.), 0., cos(t * 1.5 + s * 70.)) * .35;
        mat2 a = rot(t * 2.2 + s * 50.), b = rot(t * 1.7 + s * 31.);
        q.xy = a * q.xy; n.xy = a * n.xy; q.yz = b * q.yz; n.yz = b * n.yz;
      }
      vP = at + q * size; vN = n; vAt = vec2(position.x, position.y); vWhat = vec2(aB.y, s);
      gl_Position = size < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${EDGE} ${ROSES}
    in vec2 vAt, vWhat;
    in vec3 vN, vP;
    out vec4 color;
    void main() {
      float cover = inside(roseRim(vAt.x) - abs(vAt.y));
      if (cover < .06) discard;
      int i = int(vWhat.x + .5);
      color = vec4(lit(mix(DEEP[i], PALE[i], .35 + .65 * vAt.x) * (.8 + .4 * vWhat.y), normalize(vN), vP, .8), cover);
    }`, { alphaToCoverage: true })), 1);

  // ---- a few butterflies ----
  const wings = [];
  for (let i = 0; i < 11; i++) { const z = 14 - i * 1.35, c = [bend(z) + away() * (0.7 + 1.2 * rnd()), 1.15 + 0.5 * rnd(), z, rnd()], colour = any(3); for (const side of [-1, 1]) wings.push([c, [side, colour, 0.075 + 0.025 * rnd(), 0]]); }
  act.show(new Mesh(copies(patch(1, 1), wings), act.material(/* glsl */ `
    ${HELP} ${FIELD}
    in vec4 aA, aB;
    out vec2 vAt;
    out vec3 vN, vP;
    out float vKind;
    void main() {
      float s = aA.w, t = uTime * (.35 + .2 * s) + s * 60., flap = .35 + .95 * sin(uTime * (12. + 5. * s) + s * 20.);
      vec3 c = aA.xyz + vec3(1.1 * sin(t) + .35 * sin(t * 2.7), .22 * sin(t * 3.1) + .10 * sin(t * 5.3 + s * 9.), 1. * cos(t * .8) + .3 * sin(t * 2.2));
      vec3 D = normalize(vec3(1.1 * cos(t) + .945 * cos(t * 2.7), .25, -.8 * sin(t * .8) + .66 * cos(t * 2.2))), S = normalize(cross(D, vec3(0., 1., 0.))), U = cross(S, D), W = S * aB.x * cos(flap) + U * sin(flap);
      vP = c + (W * position.x * 1.1 + D * position.y * .75) * aB.z * clear(c); vN = normalize(U * cos(flap) - S * aB.x * sin(flap)); vAt = position.xy; vKind = aB.y;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${LIGHT} ${EDGE}
    in vec2 vAt;
    in vec3 vN, vP;
    in float vKind;
    out vec4 color;
    void main() {
      vec2 p = vAt, a = rot(-.62) * (p - vec2(.02, .10)), b = rot(.75) * (p - vec2(.02, -.12));
      float fore = 1. - length((a - vec2(.46, 0.)) / vec2(.50, .30 + .10 * a.x)), hind = 1. - length((b - vec2(.32, 0.)) / vec2(.36, .28)), rim = max(fore, hind), cover = inside(rim);
      if (cover < .06) discard;
      vec3 c = vKind < .5 ? vec3(1., .46, .05) : vKind < 1.5 ? vec3(.98, .92, .80) : vec3(.36, .52, .98);
      color = vec4(lit(mix(c, vec3(.05, .025, .02), smoothstep(.26, .10, rim)), normalize(vN), vP, .9), cover);
    }`, { alphaToCoverage: true })), 1);
  act.dust([1.0, 0.62, 0.26], { count: 260, wide: 8, high: 4, size: 0.62 });
  return act;
};
