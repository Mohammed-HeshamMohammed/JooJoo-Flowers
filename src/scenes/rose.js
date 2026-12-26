// The red rose. Here: which petals and leaves there are, and which phrase sits where on them. The shapes themselves are computed on
// the graphics card (rose-shaders.js), so the words bend with a petal while it opens.
import {
  BufferAttribute, BufferGeometry, DataTexture, FloatType, Matrix3, Matrix4, Mesh, NearestFilter, PlaneGeometry, Quaternion, RGBAFormat, Vector3,
} from "three";
import { Act, boxOf, clamp, INK, instanced, mix, random, wide, writer } from "../kit.js";
import * as shaders from "./rose-shaders.js";

/** Where the stem runs: a cubic Bézier from the ground to the flower. */
const STEM = [[0, 0, 0], [0.5, 1.7, -0.3], [-0.5, 3.3, 0.25], [0, 5, 0]];
const STEM_LENGTH = 5.12;

const RAD = Math.PI / 180;
const GOLDEN = 137.508;
const KIND = { petal: 0, leaf: 1, sepal: 2 };
const SURFACE = { petal: 0, stem: 1, ground: 2 };
const TEXELS = 7;

/** Half the width of a petal at u (0 at its base, 1 at its tip), for width 1. The same formula is in rose-shaders.js. */
function outline(kind, u) {
  u = Math.min(1, Math.max(0, u));
  if (kind === KIND.petal) return ((0.16 + 0.84 * u ** 0.7) * Math.sqrt(1 - u ** 6)) / 0.77;
  return Math.sin(Math.PI * u ** 0.72) ** 0.9;
}

/** When the growing stem reaches height t (0 to 1). */
const stemReaches = t => shaders.GROW[0] + ((shaders.GROW[1] - shaders.GROW[0]) * Math.acos(1 - 2 * t)) / Math.PI;

function buildRose(seed = 14) {
  const rnd = random(seed);
  const petals = [];

  // ---- the flower: petals on a golden-angle spiral, k = 0 the innermost, 1 the outermost ----
  const count = 44;
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1), j = () => rnd() - 0.5, out = Math.max(0, (k - 0.55) / 0.45);
    petals.push({
      kind: KIND.petal, k,
      angle: i * GOLDEN + j() * 14,
      r0: 0.03 + 0.13 * k, y0: 0.1 - 0.06 * k,
      L: mix(1.34, 1.74, k ** 0.8) * (0.95 + rnd() * 0.1),
      W: mix(0.36, 1.0, k ** 0.65) * (0.93 + rnd() * 0.14),
      // angle from the flower's axis at the base, bend over the first 60 %, bend over the rest, how far it wraps round the axis
      closed: [6 + 34 * k, -(8 + 34 * k), -(6 + 22 * k), 1],
      open: [mix(4, 76, k ** 1.45) + j() * 6, -mix(5, 36, Math.sin(Math.PI * k ** 1.2)) + 8 * out, mix(4, 78, k ** 0.8) + 26 * out + j() * 12, mix(1.05, 0.66, k)],
      ruffle: 0.015 + 0.05 * k, curl: 0.08 + 0.3 * k, spiral: 0.16 * (1 - k),
      opens: 7.2 + (1 - k) * 2.4, takes: 3.4, born: 2.4 + (1 - k) * 4.2, at: [0, 0, 0], stem: 1,
    });
  }
  for (let i = 0; i < 5; i++) {
    petals.push({
      kind: KIND.sepal, k: 0.5, angle: i * 72 + 20, r0: 0.1, y0: 0.0, L: 0.95 + rnd() * 0.2, W: 0.15,
      closed: [58, -62, -14, 1.2], open: [100 + rnd() * 14, 14, 46, 0.8],
      ruffle: 0.02, curl: 0, spiral: 0, opens: 6.6 + rnd() * 0.5, takes: 3, born: 2.2 + rnd() * 0.5, at: [0, 0, 0], stem: 1,
    });
  }

  // ---- rose leaves: one leaflet at the end of a stalk and a pair behind it ----
  const stalks = [];
  for (const [stem, angle, size, side] of [[0.25, 205, 1.25, 1], [0.43, 38, 1.15, -1], [0.62, 285, 0.9, 1]]) {
    const born = stemReaches(stem) + 0.25, a = angle * RAD;
    const reach = t => [Math.cos(a) * 0.95 * size * t, size * (0.62 * t - 0.12 * t * t), Math.sin(a) * 0.95 * size * t];
    stalks.push({ stem, born, reach });
    [[1, 0, 1.2, 0.42], [0.6, 62, 0.92, 0.33], [0.52, -62, 0.92, 0.33]].forEach(([t, turn, L, W], n) => {
      petals.push({
        kind: KIND.leaf, k: rnd(), angle: angle + turn * side, r0: 0, y0: 0, L: L * size, W: W * size,
        closed: [14, -8, -6, 5], open: [62 + rnd() * 10, 14, 26, 0.9 + rnd() * 0.4],
        ruffle: 0.03, curl: 0, spiral: 0, opens: born + 0.5 + n * 0.25, takes: 3, born: born + 0.2 + n * 0.2, at: reach(t), stem,
      });
    });
  }

  // ---- words ----
  const words = [];
  const { fill } = writer(rnd);
  const add = (phrase, surface, id, along, across, h, born) => {
    const turn = rnd() * Math.PI * 2, far = 1.8 + rnd() * 3.4;
    words.push({
      place: [id, along, across, h], more: [wide(phrase) * h, surface, born, rnd()], box: boxOf(phrase),
      from: [Math.cos(turn) * far, (rnd() - 0.3) * 2.4, Math.sin(turn) * far],
    });
  };

  petals.forEach((p, id) => {
    const row = p.kind === KIND.petal ? 0.088 : 0.075;
    const rows = Math.max(3, Math.round((2 * p.W) / row));
    for (let r = 0; r < rows; r++) {
      const v = -1 + (2 * r + 1) / rows;
      // The outer rows stop sooner, where the rounded tip cuts them off.
      fill(p.L * 0.05, p.L * (p.kind === KIND.petal ? 1 - 0.05 * v * v : 0.93), a => ((2 * p.W * outline(p.kind, a / p.L)) / rows) * 1.42,
        (phrase, a, h) => add(phrase, SURFACE.petal, id, a, v, h, p.born + (a / p.L) * 0.8 + rnd() * 1.2));
    }
  });
  const lines = 7;
  for (let r = 0; r < lines; r++) {
    fill(0.02, STEM_LENGTH * 0.985, a => 0.115 - 0.006 * a, (phrase, a, h) =>
      add(phrase, SURFACE.stem, 0, a / STEM_LENGTH, (r / lines) * Math.PI * 2, h, stemReaches(a / STEM_LENGTH) - 0.5 + rnd() * 0.5));
  }
  for (let ring = 0, r = 0.55; r < 7.5; ring++, r *= 1.2) {
    const h = 0.12 + 0.045 * r, start = rnd() * 6.28;
    fill(0, Math.PI * 2 * r - h * 0.5, () => h, (phrase, a) => add(phrase, SURFACE.ground, 0, start + a / r, r, h, 0.1 + r * 0.28 + rnd() * 0.6));
  }

  // ---- packed for the graphics card ----
  const table = new Float32Array(petals.length * TEXELS * 4);
  petals.forEach((p, i) => {
    const deg = ([a, b, c, wrap]) => [a * RAD, b * RAD, c * RAD, wrap];
    table.set([
      p.angle * RAD, p.r0, p.y0, p.kind, p.L, p.W, p.k, rnd() * 6.28, ...deg(p.closed), ...deg(p.open),
      p.opens, p.takes, p.born, p.stem, ...p.at, 0, p.ruffle, p.curl, p.spiral, 0,
    ], i * TEXELS * 4);
  });
  return { petals: petals.length, table, stalks, words };
}

/** The stem as a tube, with its thorns, the stalks of the leaves and the knob under the flower. How each part moves: rose-shaders.js, `stem`. */
function stemGeometry(stalks) {
  const off = [], normal = [], part = [], index = [];
  /** A grid of points joined into a surface; at(i, j) gives [point, normal]. */
  const surface = (rows, cols, where, at) => {
    const first = part.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const [p, n] = at(i / rows, (j / cols) * Math.PI * 2);
      off.push(...p); normal.push(...n); part.push(...(typeof where === "function" ? where(i / rows) : where));
      if (i < rows && j < cols) { const a = first + i * (cols + 1) + j, b = a + cols + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  };
  surface(90, 12, t => [0, t, 0], (_, angle) => [[angle, 0, 0], [0, 1, 0]]);
  for (let i = 0; i < 9; i++) {
    const t = 0.1 + i * 0.092, a = i * 2.4, dx = Math.cos(a), dz = Math.sin(a), long = 0.17 - 0.006 * i;
    surface(3, 7, [1, t, 0.9 + t * 5.5], (u, b) => {
      const out = 0.05 + long * u, up = Math.cos(b) * 0.055 * (1 - u) - 0.05 * u * u, side = Math.sin(b) * 0.024 * (1 - u);
      return [[dx * out - dz * side, up, dz * out + dx * side], [dx * 0.3 - dz * Math.sin(b), Math.cos(b), dz * 0.3 + dx * Math.sin(b)]];
    });
  }
  for (const { stem, born, reach } of stalks) {
    surface(10, 7, [1, stem, born], (u, b) => {
      const [x, y, z] = reach(u), r = 0.026 - 0.01 * u, l = Math.hypot(x, z) || 1, sx = -z / l, sz = x / l;
      const n = [sx * Math.cos(b), Math.sin(b), sz * Math.cos(b)];
      return [[x + n[0] * r, y + n[1] * r, z + n[2] * r], n];
    });
  }
  surface(8, 14, [2, 1, 0], (u, b) => {
    const e = (u - 0.5) * Math.PI, n = [Math.cos(e) * Math.cos(b), Math.sin(e), Math.cos(e) * Math.sin(b)];
    return [[n[0] * 0.16, n[1] * 0.17 + 0.03, n[2] * 0.16], n];
  });
  const geometry = new BufferGeometry();
  geometry.setIndex(index);
  for (const [name, data] of [["position", off], ["aOff", off], ["normal", normal], ["aPart", part]]) {
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(data), 3));
  }
  return geometry;
}

export default stage => {
  const act = new Act(stage, {
    shots: [
      //  t    y    z    far   side   up  narrow
      [0.0, 0.5, 0.0, 3.4, -205, 9, 0.2],
      [3.2, 2.5, 0.0, 5.4, -160, 5, 0.4],
      [6.4, 5.2, 0.1, 5.6, -112, 9, 0.5],
      [9.4, 5.6, 0.2, 5.2, -58, 32, 0.6],
      [12.0, 5.75, 0.4, 2.7, -14, 47, 0.1],
      [14.0, 5.7, 0.4, 2.9, 12, 40, 0.1],
      [18.0, 3.35, 0.0, 12.2, 22, 17, 0.72],
    ],
  });
  act.tick = t => { act.uniforms.uSway.value = clamp((t - 5) / 6); };
  act.backdrop([0.0022, 0.0009, 0.0014], [0.012, 0.0006, 0.0016]);

  const { petals, table, stalks, words } = buildRose();
  const data = new DataTexture(table, TEXELS, petals, RGBAFormat, FloatType);
  data.minFilter = data.magFilter = NearestFilter;
  data.needsUpdate = true;
  act.trash.push(data);
  // The flower leans a little towards the last shot.
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0.2, 1, 0.55).normalize());
  const plant = {
    uPetals: { value: data }, uStem: { value: STEM.map(p => new Vector3(...p)) },
    uHeadTurn: { value: new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(turn)) },
  };
  const material = ({ vertex, fragment }, options) => act.material(vertex, fragment, options, plant);
  act.show(new Mesh(instanced(new PlaneGeometry(1, 2, 28, 22).translate(0.5, 0, 0), petals, {}), material(shaders.bodies)), 1);
  act.show(new Mesh(stemGeometry(stalks), material(shaders.stem)), 1);
  const all = key => words.flatMap(w => w[key]);
  act.show(new Mesh(instanced(new PlaneGeometry(1, 1, 8, 1).translate(0.5, 0, 0), words.length, {
    aPlace: [all("place"), 4], aMore: [all("more"), 4], aBox: [all("box"), 4], aFrom: [all("from"), 3],
  }), material(shaders.words, INK)), 2);
  act.dust([0.55, 0.12, 0.066], { count: 260 });
  return act;
};
