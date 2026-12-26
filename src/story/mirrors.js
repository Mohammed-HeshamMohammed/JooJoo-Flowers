// The person behind the words: an old mirror, broken. Its pieces rise out of the lake with its empty frame, and each of them shows another
// weather. One after the other they catch the golden light, and find back into the frame; the cracks between them stay.
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from "three";
import { HELP, NOISE, random, smooth } from "../kit.js";
import { LIGHT, thing } from "./real.js";
import { AIR, SKY } from "./world.js";
import { when } from "./words.js";

// The frame is 2 high, as a model; what is open in it is an oval a little below its middle.
const CENTRE = [0, 2.55, -2], LARGE = 2.6, OVAL = [0.466 * LARGE, 0.604 * LARGE], LOW = 0.0605 * LARGE;

/** The part of a polygon on this side of the line halfway between p and q. */
function cut(shape, p, q) {
  const nx = q[0] - p[0], ny = q[1] - p[1], c = (nx * (p[0] + q[0]) + ny * (p[1] + q[1])) / 2, out = [];
  for (let i = 0; i < shape.length; i++) {
    const a = shape[i], b = shape[(i + 1) % shape.length], u = nx * a[0] + ny * a[1] - c, v = nx * b[0] + ny * b[1] - c;
    if (u <= 0) out.push(a);
    if (u * v < 0) { const t = u / (u - v); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}

export function mirrors(film) {
  const { act, stock } = film, rnd = random(77);
  const from = when("light", "end", -3.4), to = when("moments", 1, 2), finds = when("mirrors", 5, 0.4), turnsGold = when("mirrors", 4, 2.4), through = when("mirrors", "end", 0.2);

  // How it broke: from one point a little off the middle, in rings.
  const hit = [0.16, 0.13], seeds = [];
  for (const [r, n] of [[0.07, 4], [0.22, 7], [0.43, 9], [0.68, 11], [0.93, 13]]) for (let i = 0; i < n; i++) {
    const a = ((i + (rnd() - 0.5) * 0.75) / n) * 6.283 + r * 4, l = r * (0.86 + 0.28 * rnd());
    seeds.push([(hit[0] * (1 - r / 1.2) + Math.cos(a) * l) * OVAL[0], (hit[1] * (1 - r / 1.2) + Math.sin(a) * l) * OVAL[1]]);
  }
  const oval = Array.from({ length: 72 }, (_, i) => [Math.cos((i / 72) * 6.283) * OVAL[0], Math.sin((i / 72) * 6.283) * OVAL[1]]);
  const pieces = seeds.map((p, i) => ({ home: true, shape: seeds.reduce((s, q, k) => (k === i || s.length < 3 ? s : cut(s, p, q)), oval) })).filter(p => p.shape.length > 2);
  // More pieces that belong to nothing, farther out.
  for (let i = 0; i < 70; i++) {
    const n = 3 + Math.floor(rnd() * 3), size = 0.09 + 0.40 * rnd() ** 2.2, turn = rnd() * 6.283;
    pieces.push({ home: false, shape: Array.from({ length: n }, (_, k) => { const a = turn + ((k + 0.7 * (rnd() - 0.5)) / n) * 6.283, r = size * (0.6 + 0.7 * rnd()); return [Math.cos(a) * r * 0.75, Math.sin(a) * r * 1.35]; }) });
  }

  const at = [], normal = [], home = [], away = [], turn = [], edges = [], v = new Vector3();
  const THICK = 0.0055, GAP = 0.965;
  let near = 0;
  for (const piece of pieces) {
    let area = 0, cx = 0, cy = 0;
    const s = piece.shape;
    for (let i = 0; i < s.length; i++) { const a = s[i], b = s[(i + 1) % s.length], k = a[0] * b[1] - b[0] * a[1]; area += k; cx += (a[0] + b[0]) * k; cy += (a[1] + b[1]) * k; }
    if (Math.abs(area) < 1e-4) continue;
    cx /= 3 * area; cy /= 3 * area;
    if (area < 0) s.reverse();
    // Where it floats before it finds its place: loosely around the way ahead, never in the middle of it.
    const a = near++ * 2.39996, r = piece.home ? 1.7 + 2.7 * rnd() ** 0.8 : 2.8 + 8 * rnd(), z = piece.home ? (rnd() - 0.40) * 7.5 : (rnd() - 0.55) * 26;
    const far = [Math.cos(a) * r * (piece.home ? 0.95 : 1.15), Math.max(piece.home ? 0.7 : 0.4, CENTRE[1] + 0.3 + Math.sin(a) * r * 0.62), CENTRE[2] + z];
    const lean = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd()], kind = Math.floor(rnd() * 5), dice = rnd();
    const put = (x, y, z, nx, ny, nz, edge, ox, oy) => {
      at.push(x - cx, y - cy, z); normal.push(nx, ny, nz);
      home.push(piece.home ? cx : 0, piece.home ? cy : 0, piece.home ? 1 : 0, dice); away.push(...far, kind); turn.push(...lean); edges.push(edge, ox, oy);
    };
    const inner = s.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy), k = Math.max(GAP - 0.004 / (l + 0.02), 0.7); return [cx + (x - cx) * k, cy + (y - cy) * k]; });
    inner.forEach((p, i) => {
      const q = inner[(i + 1) % inner.length];
      v.set(q[0] - p[0], q[1] - p[1], 0); const l = v.length() || 1, nx = v.y / l, ny = -v.x / l, deep = (cx - p[0]) * -nx + (cy - p[1]) * -ny;
      for (const side of [1, -1]) {
        const tri = [[cx, cy, deep], [p[0], p[1], 0], [q[0], q[1], 0]];
        for (const [x, y, e] of side > 0 ? tri : [tri[0], tri[2], tri[1]]) put(x, y, side * THICK, 0, 0, side, e, nx, ny);
      }
      for (const [c, z] of [[p, -1], [q, -1], [q, 1], [p, -1], [q, 1], [p, 1]]) put(c[0], c[1], z * THICK, nx, ny, 0, -1, nx, ny);
    });
  }
  const g = new BufferGeometry();
  for (const [name, data, n] of [["position", at, 3], ["normal", normal, 3], ["aHome", home, 4], ["aAway", away, 4], ["aTurn", turn, 4], ["aEdge", edges, 3]]) g.setAttribute(name, new BufferAttribute(new Float32Array(data), n));

  const find = { value: 0 }, gold = { value: 0 }, there = { value: 0 }, part = { value: 0 };
  const RISE = "uniform float uThere; float risen(float y, float late) { return mix(-1.6 - y * .4, y, ease(uThere * 1.6 - late * .6)); }";
  const glass = act.show(new Mesh(g, act.material(/* glsl */ `
    ${HELP} ${RISE}
    uniform vec3 uRay;
    uniform vec4 uNear[3];
    uniform float uFind, uGold, uPart, uTouch;
    in vec4 aHome, aAway, aTurn;
    in vec3 aEdge;
    out vec3 vN, vP, vAt, vOut;
    out vec2 vOwn;
    out float vEdge, vGold, vKind, vDice, vWild;
    vec4 spin(vec3 axis, float a) { return vec4(normalize(axis) * sin(a * .5), cos(a * .5)); }
    void main() {
      float s = aHome.w, mine = aHome.z, t = uTime;
      // Floating, each at its own pace; then home.
      float find = mine * ease((uFind - s * .35) / .65);
      vec3 drift = aAway.xyz + vec3(.22 * sin(t * .19 + s * 40.), .20 * sin(t * .27 + s * 70.), .22 * cos(t * .16 + s * 20.)) * (1. + aTurn.w);
      drift.y = risen(drift.y, s);
      vec3 place = vec3(${CENTRE.map(n => n.toFixed(2)).join(", ")}) + vec3(aHome.xy, -.075);
      vec3 mid = mix(drift, place, find);
      mid += vec3(sin(find * 3.1416) * .8 * (s - .5), sin(find * 3.1416) * .5, sin(find * 3.1416) * .9);
      // They make way for whoever goes through.
      vec2 off = mid.xy - vec2(cameraPosition.x, abs(cameraPosition.y));
      mid.xy += normalize(off + 1e-3) * uPart * .9 * exp(-dot(off, off) * .5) * find; mid.z -= uPart * 1.5 * find * (.4 + s);
      float wild = 1. - find + uPart * .5 * find;
      vec4 q = spin(vec3(aTurn.xy * 2., .25 + aTurn.z), wild * (t * (.10 + .16 * s) + s * 50.) + find * aTurn.x * .075);
      vP = mid + turned(q, position);
      vN = turned(q, normal); vOut = turned(q, vec3(aEdge.yz, 0.));
      vAt = position + vec3(aHome.xy, 0.); vOwn = position.xy;
      vEdge = aEdge.x; vKind = aAway.w; vDice = s; vWild = wild;
      // The light reaches the near ones first. A touch wakes one for a while.
      vec3 to = mid - cameraPosition;
      float beside = length(to - uRay * dot(to, uRay)), reach = distance(mid, uNear[0].xyz);
      vGold = clamp(ease(uGold * 2.1 - s * .55 - reach * .055) + (.10 * exp(-reach * reach * .8) + .85 * uTouch * exp(-beside * beside * 3.5)) * (1. - uGold), 0., 1.);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 cameraPosition;
    ${AIR} ${LIGHT} ${SKY}
    uniform sampler2D uMorning, uDusk, uEarly;
    in vec3 vN, vP, vAt, vOut;
    in vec2 vOwn;
    in float vEdge, vGold, vKind, vDice, vWild;
    out vec4 color;
    /** The sky one of them remembers: tonight's, a heavy one, a grey one, one full of stars. */
    vec3 weather(vec3 d) {
      float c = cos(vDice * 6.3), s = sin(vDice * 6.3);
      vec3 e = vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
      if (vKind < .5) return air(d, 0.) * 1.5 + dust(d.zxy, 46., .12) * .8;
      if (vKind < 1.5) { vec3 t = textureLod(uDusk, dome(e), 1.).rgb; return dot(t, vec3(.45, .4, .15)) * vec3(.20, .27, .52) + t * .05; }
      if (vKind < 2.5) { vec3 t = textureLod(uEarly, dome(e), 1.).rgb; return dot(t, vec3(.4)) * vec3(.24, .33, .50); }
      if (vKind < 3.5) { vec3 t = textureLod(uNight, dome(e), 0.).rgb; float r = dot(t, vec3(.4)); return t * vec3(.55, .62, 1.0) + 1.5 * (dust(e.yzx, 62., .10 + .5 * r) + dust(e.zxy, 38., .10)) * smoothstep(.0, .2, e.y); }
      return air(d, 1.) * .8;
    }
    void main() {
      if (vP.y < 0.) discard;
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP), L = uNear[0].xyz - vP;
      if (dot(N, V) < 0.) N = -N;
      float gold = smoothstep(0., 1., vGold * 1.35 - .35 * noise(vAt.xy * 3.5 + vDice * 20.));
      vec3 o;
      if (vEdge < -.5) { // where it broke: clear glass, a little green, with whatever light there is inside it
        vec3 R = reflect(-V, N);
        // The break runs in fine ribs, some bright, some dark.
        float ribs = noise(vec2(dot(vAt.xy, vec2(vOut.y, -vOut.x)) * 26. + vDice * 40., vAt.z * 160.)), glint = pow(max(0., dot(R, normalize(L))), 24.);
        o = around(R, .2) * .8 + vec3(.30, .62, .56) * around(refract(-V, N, .66), .3) * .8 + mix(vec3(.01, .03, .035), vec3(.40, .21, .075), gold) * (.25 + 1.5 * ribs * ribs) + uNearTint[0] * (.10 + 1.4 * glint) * (.4 + ribs) / (dot(L, L) + .10);
      } else {
        // An old mirror is not quite flat, and its rim is ground.
        N = normalize(N + vec3(noise(vAt.xy * 2.1 + vDice * 9.) - .5, noise(vAt.yx * 2.3 + vDice * 5.) - .5, 0.) * .022 + normalize(vOut) * smoothstep(.034, .022, vEdge) * .15);
        vec3 R = reflect(-V, N), up = vec3(R.x, abs(R.y), R.z);
        vec4 land = textureLod(uAround, R, .4);
        vec3 s = weather(up);
        if (R.y < 0.) s = mix(uMid * .1, s, .25 + .70 * pow(1. - up.y, 3.));
        o = mix(s, land.rgb * 1.2, land.a);
        // In the light all of them show the same: this valley, on the morning that is still to come.
        vec2 p = vAt.xy / vec2(${(OVAL[0] * 2).toFixed(3)}, ${(OVAL[1] * 2).toFixed(3)}), away = clamp(R.xy / max(abs(R.z), .35), -1.3, 1.3);
        // While they float, each is a small window on all of it; at home, a part of one picture.
        vec2 alone = vec2(.52 + .10 * (vDice - .5), .44 + .08 * (fract(vDice * 7.) - .5)) + vOwn * vec2(1.05, .80) + away * vec2(.13, .10), together = vec2(.5, .47) + p * vec2(.74, .80) + away * vec2(.16, .12);
        vec3 morning = texture(uMorning, mix(together, alone, smoothstep(.0, .9, vWild))).rgb;
        // Deeper than the picture itself, so that only its sun shines out.
        morning = pow(max(morning, 0.), vec3(1.45)) * vec3(.80, .74, .66) * mix(1., .66 + .44 * abs(N.z), vWild);
        o = mix(o, morning, gold);
        // The golden light itself, as they see it.
        float along = dot(L, R), beside = dot(L, L) - along * along;
        o += step(0., along) * uNearTint[0] * (.0075 / (beside * 5. + .0055) + .09 * exp(-beside * 2.5)) * mix(1., .30, gold);
        // Where the silver has gone, and the thin bright line of the edge.
        float r = length(p * 2.), spots = noise(vAt.xy * 8. + 3.) * .55 + noise(vAt.xy * 27.) * .30 + noise(vAt.xy * 80.) * .15;
        o *= vec3(.90, .94, .93) * (1. - .55 * smoothstep(.62, .80, spots + (min(r, 1.) - .93) * .9));
        o += (around(-R, .5) * .6 + mix(vec3(.03, .05, .07), vec3(.40, .22, .085), gold) + uNearTint[0] * .05 / (dot(L, L) + .10)) * smoothstep(.0060, .0015, vEdge);
      }
      color = vec4(inAir(o, vP) * shown(distance(vP, uReveal.xyz)), 1.);
    }`, {}, { uFind: find, uGold: gold, uThere: there, uPart: part, uMorning: film.morning, uDusk: { value: stock.textures["sky-dusk"] }, uEarly: { value: stock.textures["sky-dawn"] } })), 0);

  // ---- the frame, and other mirrors from the same house ----
  const OUT = late => /* glsl */ `
    void place(inout vec3 p, inout vec3 n) {
      p = (modelMatrix * vec4(p, 1.)).xyz; n = mat3(modelMatrix) * n;
      float y = modelMatrix[3][1]; p.y += risen(y, ${late.toFixed(2)}) - y;
    }`;
  const gilt = { each: RISE, uniforms: { uThere: there } }, frame = thing(film, "frame", { ...gilt, place: OUT(0), both: true, look: /* glsl */ `
    void look(inout Look s) {
      if (length((vAt.xy + vec2(0., .0605)) / vec2(.447, .588)) < 1.) discard;   // the board behind the glass
      // Old gold leaf, worn down to the red clay where hands have been.
      float l = dot(s.colour, vec3(.35, .5, .15)), worn = smoothstep(.55, .75, noise(vAt.xy * 9. + vAt.z * 20.) * .6 + noise(vAt.xy * 31.) * .4);
      s.colour = mix(vec3(.92, .64, .29) * (.35 + 1.5 * smoothstep(.0, .25, l)), vec3(.23, .075, .035), worn * .55);
      s.metal = 1. - .75 * worn; s.rough = clamp(.30 + .25 * worn + s.rough * .15, .2, .8);
    }` });
  frame.position.set(CENTRE[0], CENTRE[1] + LOW, CENTRE[2]);
  frame.scale.setScalar(LARGE);
  const others = [["arch", -4.6, 2.5, -6.5, 1.35, 0.7, 0.25], ["arch", 5.3, 3.0, -10.5, 1.5, -0.55, 0.55], ["hand", 2.75, 2.0, 0.9, 0.48, -0.6, 0.35], ["hand", -2.5, 3.45, -0.4, 0.42, 0.7, 0.7], ["hand", 3.9, 4.0, -4.5, 0.55, -0.3, 0.9], ["hand", -6.2, 1.5, -1.5, 0.6, 0.5, 0.1]].map(([name, x, y, z, size, yaw, late], i) => {
    const m = thing(film, name, { ...gilt, place: OUT(late), both: true, look: name === "arch" ? /* glsl */ `
      void look(inout Look s) { if (s.metal > .5 && s.rough < .35 || abs(vAt.x) < .50 && vAt.z > -.02 && vAt.y > -.88 && length(vec2(vAt.x, max(0., vAt.y - .36))) < .50) { s.rough = .035; s.metal = 1.; s.colour = vec3(.86, .90, .90); } }` : "void look(inout Look s) { s.rough = max(.03, s.rough); }" });
    m.scale.setScalar(size);
    return { m, x, y, z, yaw, i };
  });

  const [cx, cy, cz] = CENTRE;
  return {
    id: "mirrors", from, to, still: when("mirrors", "end", -3.6),
    before: [
      [when("mirrors", 1), -0.35, 2.0, 9.6, 0.25, 2.5, -2], [when("mirrors", 3), 0.95, 2.35, 7.6, -0.3, 2.5, -2], [when("mirrors", 4, 2), 0.35, 2.5, 6.6, 0, 2.5, -2], [when("mirrors", "end", -4.4), cx, cy - 0.35, cz + 6.9, cx, cy - 0.35, cz],
      [when("mirrors", "end", -1.6), cx, cy - 0.12, cz + 4.0, cx, cy, cz - 6],
    ],
    show(on) { glass.visible = frame.visible = on; for (const { m } of others) m.visible = on; },
    frame(T) {
      const t = act.uniforms.uTime.value;
      find.value = smooth(finds, finds + 5.2, T) ** 0.8;
      gold.value = smooth(turnsGold, finds + 4.2, T);
      there.value = smooth(from, from + 7, T);
      part.value = smooth(through - 2.6, through - 0.4, T);
      frame.rotation.set(0.012 * Math.sin(t * 0.33), 0.020 * Math.sin(t * 0.27) * (1 - find.value), 0.010 * Math.sin(t * 0.21) * (1 - find.value));
      for (const { m, x, y, z, yaw, i } of others) { m.position.set(x, y + 0.12 * Math.sin(t * 0.3 + i * 2), z); m.rotation.set(0.10 * Math.sin(t * 0.23 + i), yaw + 0.35 * Math.sin(t * 0.13 + i * 1.7), 0.22 * Math.sin(t * 0.17 + i * 2.6)); }
    },
  };
}
