// The little things: soap bubbles over the lake at dusk, some of them with a light inside, and between them photographs of evenings that were
// nothing special. Six bubbles are large enough to hold something: a telephone that rings, a joke, music, two phones, a conversation, two cups.
import { CatmullRomCurve3, CylinderGeometry, Group, Mesh, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { clamp, HELP, INK, instanced, NOISE, random, smooth } from "../kit.js";
import { JAR, MEMORIES } from "./places.js";
import { LIGHT, made, thing } from "./real.js";
import { when } from "./words.js";
import { AIR } from "./world.js";

const R = 0.92;

/** The outline of a speech bubble, bent like the glass tube of a neon sign. */
function outline(w, h, side) {
  const r = Math.min(w, h) * 0.42, points = [], corner = (x, y, from) => { for (let i = 0; i <= 5; i++) { const a = from + (i / 5) * Math.PI / 2; points.push(new Vector3(x + Math.cos(a) * r, y + Math.sin(a) * r, 0)); } };
  corner(w / 2 - r, h / 2 - r, 0); corner(r - w / 2, h / 2 - r, Math.PI / 2);
  if (side < 0) { corner(r - w / 2, r - h / 2, Math.PI); points.push(new Vector3(-w * 0.20, -h / 2, 0), new Vector3(-w * 0.30, -h * 0.78, 0), new Vector3(-w * 0.285, -h * 0.80, 0), new Vector3(-w * 0.02, -h / 2, 0)); corner(w / 2 - r, r - h / 2, Math.PI * 1.5); }
  else { corner(r - w / 2, r - h / 2, Math.PI); points.push(new Vector3(w * 0.02, -h / 2, 0), new Vector3(w * 0.285, -h * 0.80, 0), new Vector3(w * 0.30, -h * 0.78, 0), new Vector3(w * 0.20, -h / 2, 0)); corner(w / 2 - r, r - h / 2, Math.PI * 1.5); }
  if (side < 0) points.reverse();
  return new CatmullRomCurve3(points, true, "catmullrom", 0.2);
}

export function moments(film) {
  const { act, stock } = film, rnd = random(31), root = new Group();
  const from = when("mirrors", "end", -5), to = when("jar", 1, 1), leaves = when("moments", "end", -4.4);
  act.scene.add(root);
  const parts = [], add = (object, order = 0) => { parts.push(object); return act.show(object, order); };
  const woken = { value: MEMORIES.map(() => 0) }, stream = { value: 0 }, there = { value: 0 }, ringing = { value: 0 };
  const STREAM = /* glsl */ `
    uniform float uStream, uThere, uWoken[6];
    /** At the end all of them flow ahead, into what comes next. */
    vec3 flow(vec3 p, float s, out float gone) {
      float k = ease((uStream * 1.5 - s * .5));
      vec3 goal = vec3(${JAR.map(v => v.toFixed(2)).join(", ")});
      gone = k;
      vec3 q = mix(p, goal, k);
      q.xy += rot(k * 3.5) * vec2(sin(k * 3.1416) * (1.2 + 1.6 * s), 0.);
      return q;
    }`;
  const shared = { uStream: stream, uThere: there, uWoken: woken, uRing: ringing };

  // ---- the bubbles: six large ones, and many with only a light in them ----
  const large = MEMORIES.map((m, i) => [[...m.p, R], [i, 0.1 + i * 0.13, i % 2, 0]]), small = [];
  for (let i = 0; i < 130; i++) {
    const x = (rnd() + rnd() - 1) * 12, y = 0.45 + 6.4 * rnd() ** 1.3, z = 1 - 52 * rnd(), size = 0.05 + 0.30 * rnd() ** 3;
    if ((Math.abs(x) < 1 + size && y > 1 && y < 4) || MEMORIES.some(m => Math.hypot(m.p[0] - x, m.p[1] - y, (m.p[2] - z) * 0.55) < 1.5 + size)) continue;
    small.push([[x, y, z, size], [-1, rnd(), rnd(), 0]]);
  }
  const soap = act.material(/* glsl */ `
    ${HELP} ${STREAM}
    uniform vec3 uRay;
    uniform float uTouch, uRing;
    in vec4 aA, aB;
    out vec3 vN, vP;
    out vec4 vB;
    out float vWake;
    void main() {
      float s = aB.y, gone;
      bool large = aB.x > -.5;
      vec3 mid = aA.xyz + vec3(.10 * sin(uTime * .31 + s * 40.), .09 * sin(uTime * .43 + s * 70.), .06 * sin(uTime * .27 + s * 20.)) * (large ? .5 : 1.8);
      mid = flow(mid, s, gone);
      vec3 to = mid - cameraPosition;
      float beside = length(to - uRay * dot(to, uRay));
      vWake = large ? uWoken[int(aB.x)] : .55 + .45 * sin(uTime * (.4 + s) + s * 80.) + 1.6 * uTouch * exp(-beside * beside * 4.);
      // A bubble is never quite still; when the telephone rings, waves run over its skin.
      vec3 a = vec3(sin(position.y * 3. + uTime * 1.3 + s * 9.), sin(position.z * 3. + uTime * 1.1 + s * 5.), sin(position.x * 3. - uTime * 1.2 + s * 7.));
      float ring = aB.x > -.5 && aB.x < .5 ? uRing : 0.;
      vN = normalize(normal + a * .030 + vec3(0., 1., 0.) * ring * .13 * sin(position.y * 22. - uTime * 40.));
      vB = aB;
      vP = mid + position * aA.w * (1. + .010 * a.x + .006 * a.y) * uThere * (1. - .96 * gone);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT}
    in vec3 vN, vP;
    in vec4 vB;
    in float vWake;
    out vec4 color;
    /** The colours of a skin of soap and water this many millionths of a millimetre thick. */
    vec3 skin(float thick, float c) { return .5 - .5 * cos(6.28318 * 2.66 * thick * sqrt(1. - (1. - c * c) * .565) / vec3(640., 535., 455.)); }
    float thick(vec3 n) { vec2 q = n.xy * 1.7 + vec2(n.z, 0.) + vB.y * 30.; float w = noise(q + uTime * .07); return mix(560., 170., smoothstep(-1.1, 1.05, n.y + (w - .5) * .9)) + 170. * (noise(q * 2.3 + w * 2.4 + vec2(0., uTime * .10)) - .5); }
    vec3 lamps(vec3 r) { vec3 c = vec3(0.); for (int i = 0; i < 2; i++) { float k = max(0., dot(r, normalize(uNear[i].xyz - vP))); c += uNearTint[i] * (pow(k, 1400.) * 9. + pow(k, 60.) * .10); } return c; }
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      float c = clamp(dot(N, V), 0., 1.), f = min(1., .055 + pow(1. - c, 4.) * 1.9);
      bool large = vB.x > -.5;
      // The near side mirrors the sky as it is, the far side upside down.
      vec3 N2 = N - 2. * c * V, r = reflect(-V, N), r2 = -V - 2. * c * N2;
      vec3 one = around(r, .02) + lamps(r), two = around(r2, .02) + lamps(r2);
      vec3 o = (one * skin(thick(N), c) + two * skin(thick(N2), c) * .8) * f * 2.1;
      vec3 inner = mix(vec3(1., .60, .28), vec3(.80, .58, .95), vB.z);
      if (!large) o += inner * vWake * (pow(c, 26.) * 2.2 + pow(c, 3.) * .16);
      float away = distance(vP, cameraPosition), near = smoothstep(.15, 1.1, away) * exp(-away * .012);
      color = vec4(o * near, dot(o, vec3(.33)) * .22 * near);
    }`, { ...INK, side: 0 }, shared), orbs = (list, w, h) => add(new Mesh(instanced(new SphereGeometry(1, w, h), list.length, { aA: [list.flatMap(o => o[0]), 4], aB: [list.flatMap(o => o[1]), 4] }), soap), 4);
  orbs(large, 72, 46); orbs(small, 22, 14);

  // ---- hundreds of small lights between them ----
  const specks = Array.from({ length: 620 }, () => [(rnd() + rnd() + rnd() - 1.5) * 13, 0.25 + 7.5 * rnd() ** 1.4, 3 - 56 * rnd(), rnd()]).flat();
  parts.push(act.points(specks, /* glsl */ `
    ${STREAM}
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, gone;
      P = aA.xyz + vec3(.4 * sin(uTime * .17 + s * 50.), .25 * sin(uTime * .23 + s * 90.), .4 * cos(uTime * .13 + s * 30.));
      P = flow(P, s, gone);
      C = mix(vec3(1.7, .95, .42), vec3(1.25, .82, 1.4), step(.62, fract(s * 31.))) * (.30 + .70 * pow(.5 + .5 * sin(uTime * (.4 + s) + s * 90.), 2.)) * uThere * (1. + 1.2 * sin(gone * 3.1416)) * (1. - smoothstep(.93, 1., gone));
      S = .018 + .046 * pow(s, 5.);
    }`, { uniforms: shared, order: 5 }));

  // ---- photographs of evenings like any other ----
  const cards = [];
  for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1; cards.push([[side * (2.8 + 3.4 * rnd()), 1.2 + 3.8 * rnd(), -4 - i * 1.55 - rnd(), 0.62 + 0.40 * rnd()], [(i * 3) % 8, rnd(), -side * (0.30 + 0.45 * rnd()), 0]]); }
  add(new Mesh(instanced(new PlaneGeometry(0.88, 1.07, 8, 8), cards.length, { aA: [cards.flatMap(k => k[0]), 4], aB: [cards.flatMap(k => k[1]), 4] }), act.material(/* glsl */ `
    ${HELP} ${STREAM}
    uniform vec3 uRay;
    uniform float uTouch;
    in vec4 aA, aB;
    out vec2 vAt;
    out vec3 vP, vN;
    out float vTile, vWake;
    void main() {
      float s = aB.y, gone, a = aB.z + .16 * sin(uTime * .25 + s * 50.), lean = .16 * sin(uTime * .19 + s * 80.) - .08, turn = .10 * sin(uTime * .21 + s * 30.) + (s - .5) * .35;
      vec3 mid = flow(aA.xyz + vec3(0., .14 * sin(uTime * .33 + s * 70.), 0.), s, gone);
      // Stiff paper, a little curled.
      float curl = .10 + .10 * s;
      vec3 p = vec3(position.xy, curl * position.x * position.x + .05 * position.x * position.y), n = normalize(vec3(-2. * curl * position.x - .05 * position.y, -.05 * position.x, 1.));
      p.xy = rot(turn) * p.xy; n.xy = rot(turn) * n.xy; p.yz = rot(lean) * p.yz; n.yz = rot(lean) * n.yz; p.xz = rot(-a) * p.xz; n.xz = rot(-a) * n.xz;
      vP = mid + p * aA.w * uThere * (1. - .97 * gone); vN = n;
      vec3 to = mid - cameraPosition;
      float beside = length(to - uRay * dot(to, uRay));
      vWake = .8 * uTouch * exp(-beside * beside * 1.6);
      vAt = position.xy; vTile = aB.x + .5;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT}
    uniform sampler2D uAlbum;
    in vec2 vAt;
    in vec3 vP, vN;
    in float vTile, vWake;
    out vec4 color;
    void main() {
      vec3 N = normalize(vN), glow = vec3(0.);
      float rough = .62, away = distance(vP, cameraPosition), fine = noise(vAt * 190.) * .5 + noise(vAt * 60.) * .5;
      vec3 c = vec3(.80, .77, .71) * (.95 + .07 * fine);
      if (gl_FrontFacing) {
        vec2 q = (vAt - vec2(0., .085)) / .775;
        float edge = max(abs(q.x), abs(q.y)) - .5, w = fwidth(edge) + 1e-4;
        vec2 uv = (clamp(q, -.494, .494) + .5 + vec2(mod(floor(vTile), 4.), 1. - floor(vTile / 4.))) / vec2(4., 2.);
        float in_ = smoothstep(w, -w, edge);
        vec3 photo = texture(uAlbum, uv).rgb;
        c = mix(c * (1. - .35 * smoothstep(.018, .0, abs(edge))), photo * .92, in_);
        rough = mix(rough, .16, in_);
        // The light of that evening is still in it.
        glow = photo * photo * in_ * (.30 + vWake);
      } else { N = -N; c = vec3(.055, .052, .056); rough = .5; }
      vec3 o = surface(c, rough, 0., N, vP, 1., .15) + glow;
      float cover = smoothstep(.75, 1.7, away);
      if (cover < .06) discard;
      color = vec4(inAir(o, vP), cover);
    }`, { alphaToCoverage: true }, { ...shared, uAlbum: { value: stock.textures["cards-c"] } })), 0);

  // ---- the six ----
  const holders = MEMORIES.map(({ p }) => { const g = new Group(); g.position.set(...p); root.add(g); return g; });
  const hold = (i, mesh, scale = 1) => { holders[i].add(mesh); mesh.scale.setScalar(scale); return mesh; };

  // It rings: the receiver jumps on its cradle.
  const call = hold(0, thing(film, "tel", { seen: "", each: "uniform float uRing;", uniforms: shared, place: /* glsl */ `
    void place(inout vec3 p, inout vec3 n) {
      if (abs(piece() - 1.) < .5) { float k = uRing, a = .030 * k * sin(uTime * 71.); p.y += .020 * k * abs(sin(uTime * 53.)); p.xy = rot(a) * p.xy; n.xy = rot(a) * n.xy; }
      p = (modelMatrix * vec4(p, 1.)).xyz; n = mat3(modelMatrix) * n;
    }` }), 0.70);

  // A rubber chicken with a lot to say, and its best audience.
  const laugh = { value: 0 }, chicken = hold(1, thing(film, "chicken", { each: "uniform float uLaugh;", uniforms: { uLaugh: laugh }, place: /* glsl */ `
    void place(inout vec3 p, inout vec3 n) {
      float k = uLaugh, up = p.y + .8, bend = .30 * k * sin(uTime * 15.) + .10 * sin(uTime * 1.1);
      p.y -= .05 * k * abs(sin(uTime * 15.)) * up;
      p.xz *= 1. + .05 * k * abs(sin(uTime * 15.));
      float a = bend * up * .55; p.xy = rot(a) * (p.xy + vec2(0., .8)) - vec2(0., .8); n.xy = rot(a) * n.xy;
      p = (modelMatrix * vec4(p, 1.)).xyz; n = mat3(modelMatrix) * n;
    }` }), 0.76), duck = hold(1, thing(film, "duck"), 0.62);

  // Music: what goes from one ear to the other.
  const heads = hold(2, thing(film, "heads"), 0.86), BARS = 33;
  const sound = hold(2, thing(film, made(new CylinderGeometry(0.0085, 0.0085, 1, 8), { rough: 0.3 }), { count: BARS, many: { aK: [Array.from({ length: BARS }, (_, i) => i / (BARS - 1)), 1] }, each: "in float aK; uniform float uWoken[6]; out float vK;", seen: "in float vK; uniform float uWoken[6];", uniforms: shared, place: /* glsl */ `
    void place(inout vec3 p, inout vec3 n) {
      float x = aK * 2. - 1., t = uTime, b = pow(max(0., sin(t * 6.6)), 6.);
      float loud = (.30 + .30 * sin(t * 3.3 + x * 5.) * sin(t * 2.1 - x * 9.) + .24 * sin(t * 7.9 + x * 17.) + .30 * b * exp(-x * x * 5.)) * (1. - x * x * .72);
      p.y *= .030 + .42 * max(0., loud); p += vec3(x * .285, -.255, .06 * (1. - x * x));
      vK = aK;
      p = (modelMatrix * vec4(p, 1.)).xyz; n = mat3(modelMatrix) * n;
    }`, look: "void look(inout Look s) { s.colour = vec3(.3); s.glow = mix(vec3(1.9, .86, .30), vec3(1.15, .55, 1.5), vK) * (.25 + .75 * uWoken[2]) * .62; }" }));

  // Two phones, and what is sent from one to the other.
  const REEL = which => ({ seen: "uniform sampler2D uReel;", uniforms: { uReel: { value: stock.textures["screens-c"] } }, look: /* glsl */ `
    float box(vec2 p, vec2 s, float r) { vec2 q = abs(p) - s + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
    void look(inout Look s) {
      vec2 u = vUv, at = u;
      float t = uTime, tall = 2.14;
      vec3 c;
      ${which ? /* glsl */ `
      // Someone put music under it.
      float beat = abs(sin(t * 4.4)), way = sin(t * 2.2);
      c = texture(uReel, vec2((448. + (at.x * .86 + .07 + .012 * sin(t * .8)) * 448.) / 1152., at.y * .90 + .05)).rgb;
      vec2 q = vec2((at.x - .5 - .10 * way) , at.y * 1.02 - .06);
      q.x += .16 * way * (q.y - .1) * (q.y - .1); q.y /= 1. - .10 * beat; q.y -= .05 * abs(sin(t * 4.4 + 1.57));
      vec2 on = vec2(q.x * (way > 0. ? 1. : -1.) / .38 + .5, q.y / .80);
      vec4 hen = texture(uReel, vec2((896. + clamp(on.x, .01, .99) * 256.) / 1152., clamp(on.y, .003, .997)));
      float shade = exp(-pow(length((vec2(at.x - .5 - .10 * way, (at.y - .065) * 2.4)) / .24), 2.) * 2.);
      c *= 1. - .55 * shade;
      c = mix(c, hen.rgb, hen.a * step(.01, on.x) * step(on.x, .99) * step(0., on.y) * step(on.y, 1.));` : /* glsl */ `
      // Waves that come in, again and again.
      float sea = smoothstep(.385, .47, at.y) * smoothstep(.505, .47, at.y);
      vec2 q = at + sea * vec2(.006 * sin(at.y * 160. + t * 1.3), .010 * sin(t * .9 + at.x * 7. + at.y * 60.));
      c = texture(uReel, vec2((.05 + .90 * q.x + .018 * sin(t * .13)) * 448. / 1152., q.y * .94 + .03)).rgb;
      float edge = .395 + .012 * sin(at.x * 9. + 1.) + .020 * sin(t * .62), foam = smoothstep(.013, .0, abs(at.y - edge)) * (.5 + .5 * noise(vec2(at.x * 40., at.y * 90. - t * .4)));
      c = mix(c, vec3(1.), foam * .55 * smoothstep(-1., .4, sin(t * .62 + 1.2)));`}
      // What every such film has around it.
      vec2 p = vec2(at.x - .5, (at.y - .5) * tall);
      float w = fwidth(p.y), on_ = 0.;
      on_ = max(on_, smoothstep(w, -w, length(p - vec2(-.385, -.80)) - .045));
      on_ = max(on_, .92 * smoothstep(w, -w, box(p - vec2(-.20, -.80), vec2(.105, .013), .013)));
      on_ = max(on_, .70 * smoothstep(w, -w, box(p - vec2(-.17, -.90), vec2(.255, .011), .011)));
      for (int i = 0; i < 3; i++) { vec2 o = p - vec2(.40, -.36 - .165 * float(i)); float d = i == 0 ? abs(length(o) - .036) - .008 : i == 1 ? abs(box(o, vec2(.040, .032), .014)) - .008 : max(abs(o.x) * .9 + abs(o.y) * .5 - .034, -.03 - o.y); on_ = max(on_, smoothstep(w, -w, d)); }
      c = mix(c * (1. - .35 * smoothstep(.30, .0, at.y)), vec3(1.), on_ * .92);
      c = mix(c, vec3(1.), .8 * step(at.y, .010) * step(at.x, fract(t / 17. + ${which ? ".4" : ".1"})));
      s.colour = vec3(.012); s.rough = .05; s.metal = 0.; s.glow = c * c * 1.05;
    }` });
  const phone = i => { const g = new Group(); g.add(thing(film, "phone.body"), thing(film, "phone.screen", REEL(i))); g.scale.setScalar(0.70); holders[3].add(g); return g; }, one = phone(0), two = phone(1);

  // A conversation, in glass tubes full of light.
  const talk = { value: 0 }, NEON = (tint, from_) => ({ seen: "uniform float uTalk;", uniforms: { uTalk: talk }, look: /* glsl */ `
    void look(inout Look s) {
      float k = smoothstep(${from_.toFixed(2)}, ${(from_ + 0.12).toFixed(2)}, uTalk), flick = k * (1. - .55 * step(.5, fract(uTalk * 9.)) * step(uTalk, ${(from_ + 0.20).toFixed(2)})) * (.96 + .04 * sin(uTime * 50.));
      float c = max(0., dot(s.N, normalize(cameraPosition - vP)));
      s.colour = mix(vec3(.55), vec3(.9), k * .3); s.rough = .10;
      s.glow = (${tint} * (.35 + .75 * c) + vec3(.85) * pow(c, 3.5)) * flick * .78;
    }` });
  const AMBER = "vec3(1.70, .66, .20)", ICE = "vec3(.72, .60, 1.75)", tube = (curve, n = 140, closed = true) => made(new TubeGeometry(curve, n, 0.0135, 10, closed), { rough: 0.1 }), line = (x0, x1, y, wave) => new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new Vector3(x0 + (x1 - x0) * (i / 8), y + (i % 2 ? wave : -wave), 0)));
  const says = [[AMBER, 0.02, -0.17, 0.20, 0.74, 0.46, -1], [ICE, 0.30, 0.20, -0.25, 0.66, 0.38, 1]].map(([tint, start, x, y, w, h, side], i) => {
    const g = new Group(), neon = NEON(tint, start), put = (shape, look = neon) => { const m = thing(film, shape, look); g.add(m); return m; };
    put(tube(outline(w, h, side)));
    if (i) { put(tube(line(-0.21, 0.21, 0.055, 0.014), 60, false)); put(tube(line(-0.21, 0.08, -0.060, 0.014), 40, false)); } else g.dots = [-1, 0, 1].map(k => { const m = put(made(new SphereGeometry(0.031, 20, 14), { rough: 0.1 })); m.position.x = k * 0.135; return m; });
    g.at = [x, y]; holders[4].add(g);
    return g;
  });

  // Two cups, and nothing that has to be said.
  const cups = [-1, 1].map(s => { const m = hold(5, thing(film, "cup"), 0.66); m.position.set(s * 0.335, -0.30, s * 0.06); return m; });
  const steam = new Mesh(new PlaneGeometry(1.2, 1.0), act.material("out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }", /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 uMid, uHorizon;
    uniform float uWake;
    in vec2 vAt;
    out vec4 color;
    float cloud(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 5.) * .30 + noise(p * 4.3 + 11.) * .15; }
    void main() {
      float y = vAt.y + .5, m = 0.;
      for (int k = 0; k < 2; k++) {
        float s = float(k) * 2. - 1., t = uTime * .30 + float(k) * 7., n = cloud(vec2(vAt.x * 1.2 + float(k) * 9., y * 2.0 - t)) - .5;
        float x = vAt.x - s * .335 * (1. - .92 * smoothstep(.15, .95, y)) - n * .42 * y, w = .055 + .10 * y;
        m += exp(-x * x / (w * w)) * smoothstep(.28, .75, cloud(vec2(x * 7. + n * 3., y * 3.6 - t * 2.2)));
      }
      m *= smoothstep(0., .10, y) * pow(max(0., 1. - y), 1.1) * .95 * uWake;
      color = vec4((uHorizon * 1.1 + uMid * .5 + vec3(.10, .07, .05)) * m, m * .55);
    }`, INK, { uWake: { value: 0 } }));
  steam.frustumCulled = false; steam.renderOrder = 3; steam.position.set(0, 0.28, 0.02);
  holders[5].add(steam);

  const next = new Vector3(), here = new Vector3();
  // What travels from one phone to the other and back: a small light, on an arc.
  const sent = add(act.points(Array.from({ length: 46 }, (_, i) => [i / 46, rnd(), rnd(), rnd()]).flat(), /* glsl */ `
    uniform vec4 uFlight;
    uniform mat4 uHolder;
    vec3 path(float u) { float k = fract(u) * 2., go = k < 1. ? k : 2. - k, e = go * go * (3. - 2. * go), a = k < 1. ? 1. : -.75; return vec3(mix(-.30, .30, e), .10 + .46 * sin(3.1416 * e) * a, .20 + .20 * sin(3.1416 * e)); }
    void place(out vec3 P, out vec3 C, out float S) {
      float back = aA.x;
      P = (uHolder * vec4(path(uFlight.x - back * .055) + (aA.yzw - .5) * .10 * back, 1.)).xyz;
      C = mix(vec3(3.0, 1.9, .95), vec3(1.4, .55, .35), back) * uFlight.y * pow(1. - back, 1.4);
      S = back < .001 ? .046 : .022 * (1. - .6 * back);
    }`, { uniforms: { uFlight: { value: [0, 0, 0, 0] }, uHolder: { value: holders[3].matrixWorld } }, order: 5 }), 5);

  return {
    id: "moments", from, to, still: when("moments", 2, 3.4),
    before: [
      [when("moments", 0, 0.6), 0, 2.35, -1.2, 0, 2.4, -10], [when("moments", 1, 0.4), 0.15, 2.35, -4.6, -0.4, 2.35, -13],
      ...MEMORIES.flatMap(({ p: [x, y, z], in: a, out: b }) => { const s = Math.sign(x); return [[a, x - s * 1.25, y - 0.12, z + 4.75, x - s * 0.12, y - 0.42, z], [b, x - s * 1.10, y - 0.16, z + 4.05, x - s * 0.06, y - 0.42, z]]; }),
      [when("moments", "end", 0.4), 0.3, 2.35, -41.0, 0, 2.2, -54],
    ],
    show(on) { root.visible = on; for (const p of parts) p.visible = on; },
    frame(T) {
      const t = act.uniforms.uTime.value, { uRay, uTouch } = act.uniforms;
      stream.value = clamp((T - leaves) / 7.2);
      there.value = smooth(from, from + 4, T);
      MEMORIES.forEach((m, i) => {
        const g = holders[i], s = 0.1 + i * 0.13, gone = smooth(leaves + 0.6, leaves + 3.4, T);
        // The bubble's own drift, as in its shader.
        g.position.set(m.p[0] + 0.05 * Math.sin(t * 0.31 + s * 40), m.p[1] + 0.045 * Math.sin(t * 0.43 + s * 70), m.p[2] + 0.03 * Math.sin(t * 0.27 + s * 20));
        next.copy(g.position).sub(film.camera.position);
        const beside = next.addScaledVector(uRay.value, -next.dot(uRay.value)).length();
        woken.value[i] = 0.25 + 0.75 * smooth(m.in - 2.2, m.in - 0.2, T) + 0.8 * uTouch.value * Math.exp(-beside * beside * 2.5);
        const size = 0.94 * there.value * (1 - gone);
        g.scale.setScalar(Math.max(1e-4, size));
        g.visible = size > 0.01 && Math.abs(film.camera.position.z - m.p[2]) < 22;
        g.rotation.y = Math.atan2(film.camera.position.x - m.p[0], film.camera.position.z - m.p[2]) * 0.75 + 0.10 * Math.sin(t * 0.35 + i);
      });
      // It rings, waits, rings again.
      const k = (t * 0.42) % 1;
      ringing.value = (k < 0.52 ? smooth(0, 0.04, k % 0.27) * (1 - smooth(0.17, 0.22, k % 0.27)) : 0) * Math.min(1, woken.value[0]);
      call.position.set(0, -0.04, 0); call.rotation.set(0.30 + 0.03 * Math.sin(t * 0.7), 0.42 + 0.10 * Math.sin(t * 0.5), 0.05 + ringing.value * 0.012 * Math.sin(t * 60));
      laugh.value = smooth(0, 0.06, (t * 0.31) % 1) * (1 - smooth(0.40, 0.58, (t * 0.31) % 1));
      chicken.position.set(-0.17, 0.05, 0); chicken.rotation.set(0.06, 0.30 + 0.12 * Math.sin(t * 0.6), -0.10);
      duck.position.set(0.34, -0.36 + 0.02 * Math.sin(t * 1.7) + 0.03 * laugh.value * Math.abs(Math.sin(t * 7.5)), 0.22); duck.rotation.set(0.05, -0.95 + 0.10 * Math.sin(t * 0.8), 0.10 * Math.sin(t * 1.7) + 0.05);
      heads.rotation.set(0.10, 0.22 * Math.sin(t * 0.4), 0.04 * Math.sin(t * 1.65)); sound.rotation.copy(heads.rotation); heads.position.y = sound.position.y = 0.02 + 0.012 * Math.sin(t * 3.3);
      one.position.set(-0.36, -0.02 + 0.02 * Math.sin(t * 0.9), 0); one.rotation.set(-0.05, 0.40, 0.07); two.position.set(0.36, -0.02 + 0.02 * Math.sin(t * 0.9 + 2), 0); two.rotation.set(-0.05, -0.40, -0.07);
      sent.material.uniforms.uFlight.value = [t * 0.16, holders[3].visible ? woken.value[3] * there.value * (1 - stream.value) : 0, 0, 0];
      talk.value = clamp((T - MEMORIES[4].in + 1.8) / 4.5);
      says.forEach((g, i) => { g.position.set(g.at[0], g.at[1] + 0.012 * Math.sin(t * 0.9 + i * 2), i * 0.10); g.rotation.set(0, (i ? -1 : 1) * 0.16 + 0.05 * Math.sin(t * 0.5 + i), 0); g.dots?.forEach((d, n) => { d.position.y = 0.035 * Math.max(0, Math.sin(t * 5 - n * 0.8)); }); });
      cups[0].rotation.set(0.20, 2.45 + 0.03 * Math.sin(t * 0.31), 0.02 * Math.sin(t * 0.5)); cups[1].rotation.set(0.20, 0.55 + 0.03 * Math.sin(t * 0.27), 0.02 * Math.sin(t * 0.43 + 1));
      steam.material.uniforms.uWake.value = Math.min(1.2, woken.value[5]);
    },
  };
}
