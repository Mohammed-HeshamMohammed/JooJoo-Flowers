// Draws the flowers. Every head is drawn around (0, 0), where it meets the stem.

const TAU = Math.PI * 2;

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Petals run from `deep` at the centre to `tip` at the edge.
export const COLORS = {
  rose: [
    { deep: "#8e1038", mid: "#e0446f", tip: "#ffa9b8" },
    { deep: "#c2482c", mid: "#ff8f6b", tip: "#ffd3b0" },
    { deep: "#c06a86", mid: "#f7c3cf", tip: "#fff1ee" },
  ],
  tulip: [
    { deep: "#a3123f", mid: "#e8335a", tip: "#ff8d84" },
    { deep: "#d9661c", mid: "#ffa733", tip: "#ffdc7a" },
    { deep: "#6a2a86", mid: "#a557c0", tip: "#e3aee8" },
  ],
  daisy: [
    { deep: "#e4dcc4", mid: "#fffaf0", tip: "#ffffff" },
    { deep: "#d9709a", mid: "#ffb7cf", tip: "#ffe1ea" },
  ],
  poppy: [
    { deep: "#8f1414", mid: "#ea3a26", tip: "#ff7a4d" },
    { deep: "#c4501a", mid: "#ff8a3c", tip: "#ffc071" },
  ],
  sunflower: [{ deep: "#d06a08", mid: "#ffb01f", tip: "#ffdb4d" }],
  lily: [
    { deep: "#b72a62", mid: "#f58bb0", tip: "#fff0f3" },
    { deep: "#d9791f", mid: "#ffc07a", tip: "#fff3d9" },
  ],
  lavender: [{ deep: "#5a3fa0", mid: "#8d70d6", tip: "#c6b2f5" }],
};

// Head size relative to the garden's base size.
const SIZE = { rose: 1, tulip: 0.95, daisy: 0.85, poppy: 1.05, sunflower: 1.2, lily: 1.15, lavender: 0.9 };
export const sizeOf = (kind) => SIZE[kind];

// How far a head reaches from its origin, in head radii.
export const REACH = 2.6;

const backOut = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

function petalPath(ctx, len, w, shape) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  if (shape === "point") {
    ctx.bezierCurveTo(-w, -len * 0.35, -w * 0.55, -len * 0.8, 0, -len);
    ctx.bezierCurveTo(w * 0.55, -len * 0.8, w, -len * 0.35, 0, 0);
  } else if (shape === "ruffle") {
    ctx.bezierCurveTo(-w * 0.9, -len * 0.2, -w * 1.25, -len * 0.8, -w * 0.62, -len * 0.95);
    ctx.quadraticCurveTo(-w * 0.32, -len * 1.06, 0, -len * 0.95);
    ctx.quadraticCurveTo(w * 0.36, -len * 1.08, w * 0.66, -len * 0.93);
    ctx.bezierCurveTo(w * 1.25, -len * 0.78, w * 0.9, -len * 0.2, 0, 0);
  } else {
    ctx.bezierCurveTo(-w, -len * 0.25, -w * 0.95, -len, 0, -len);
    ctx.bezierCurveTo(w * 0.95, -len, w, -len * 0.25, 0, 0);
  }
  ctx.closePath();
}

function petalFill(ctx, len, c) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
  g.addColorStop(0, c.deep);
  g.addColorStop(0.45, c.mid);
  g.addColorStop(1, c.tip);
  return g;
}

function ring(ctx, { n, len, w, shape, c, p, turn = 0, rnd, vein = 0 }) {
  ctx.fillStyle = petalFill(ctx, len, c);
  ctx.lineJoin = "round";
  for (let i = 0; i < n; i++) {
    const wobble = rnd() - 0.5;
    const stretch = 0.93 + rnd() * 0.12;
    const open = clamp(p * 1.5 - (i / n) * 0.5);
    if (open <= 0) continue;
    const s = backOut(open) * stretch;
    ctx.save();
    ctx.rotate(turn + (i / n) * TAU + wobble * (0.9 / n));
    ctx.scale(s * (0.5 + 0.5 * open), s);
    petalPath(ctx, len, w, shape);
    ctx.fill();
    ctx.strokeStyle = c.deep;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(0.6, len * 0.018);
    ctx.stroke();
    if (vein) {
      ctx.globalAlpha = vein;
      ctx.beginPath();
      for (const k of [-0.28, 0, 0.28]) {
        ctx.moveTo(k * w * 0.4, -len * 0.25);
        ctx.quadraticCurveTo(k * w * 1.1, -len * 0.5, k * w, -len * 0.78);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function disc(ctx, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0, r), 0, TAU);
  ctx.fill();
}

// Seeds packed in the golden-angle spiral real flower centres use.
function seeds(ctx, r, n, size, colorAt) {
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt((i + 0.5) / n);
    const a = i * 2.39996;
    ctx.fillStyle = colorAt(d);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d * r, Math.sin(a) * d * r, size, 0, TAU);
    ctx.fill();
  }
}

const HEADS = {
  rose(ctx, R, c, p, rnd) {
    const rings = [
      [7, 1, 0.52],
      [7, 0.83, 0.46],
      [6, 0.66, 0.4],
      [5, 0.49, 0.33],
      [4, 0.33, 0.25],
      [3, 0.18, 0.16],
    ];
    rings.forEach(([n, len, w], i) => {
      ring(ctx, { n, len: R * len, w: R * w, shape: "ruffle", c, turn: i * 0.55, rnd, p: clamp(p * 1.6 - i * 0.11) });
    });
  },

  daisy(ctx, R, c, p, rnd) {
    ring(ctx, { n: 13, len: R * 0.98, w: R * 0.17, c, p, rnd, vein: 0.12 });
    ring(ctx, { n: 13, len: R * 0.86, w: R * 0.17, c, p, rnd, turn: TAU / 26, vein: 0.12 });
    const r = R * 0.27 * clamp(p * 2);
    disc(ctx, r, "#e08a00");
    seeds(ctx, r * 0.92, 46, r * 0.11, (d) => (d < 0.55 ? "#ffd84a" : "#ffbf1f"));
  },

  poppy(ctx, R, c, p, rnd) {
    ring(ctx, { n: 3, len: R, w: R * 0.8, shape: "ruffle", c, p, rnd, vein: 0.16 });
    ring(ctx, { n: 3, len: R * 0.88, w: R * 0.7, shape: "ruffle", c, rnd, turn: TAU / 6, vein: 0.16, p: clamp(p * 1.25 - 0.2) });
    const o = clamp(p * 1.6 - 0.5);
    ctx.save();
    ctx.scale(o, o);
    seeds(ctx, R * 0.36, 44, R * 0.026, () => "#2a1226");
    disc(ctx, R * 0.15, "#7f9150");
    ctx.strokeStyle = "#39451f";
    ctx.lineWidth = R * 0.022;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i / 8) * TAU) * R * 0.13, Math.sin((i / 8) * TAU) * R * 0.13);
    }
    ctx.stroke();
    ctx.restore();
  },

  sunflower(ctx, R, c, p, rnd) {
    ring(ctx, { n: 17, len: R, w: R * 0.19, shape: "point", c, p, rnd, vein: 0.2 });
    ring(ctx, { n: 17, len: R * 0.88, w: R * 0.18, shape: "point", c, rnd, turn: TAU / 34, vein: 0.2, p: clamp(p * 1.2 - 0.15) });
    const r = R * 0.43 * clamp(p * 1.8);
    disc(ctx, r, "#3b1d0e");
    seeds(ctx, r * 0.95, 120, r * 0.06, (d) => (d > 0.78 ? "#c97a1c" : d > 0.45 ? "#7a4116" : "#94702a"));
  },

  lily(ctx, R, c, p, rnd) {
    for (const [turn, w, delay] of [[TAU / 6, 0.36, 0], [0, 0.42, 0.15]]) {
      const open = clamp(p * (1 + delay) - delay);
      ring(ctx, { n: 3, len: R, w: R * w, shape: "point", c, p: open, turn, rnd, vein: 0.22 });
    }
    const o = clamp(p * 2 - 1);
    if (o <= 0) return;
    ctx.fillStyle = c.deep;
    ctx.globalAlpha = o * 0.7;
    for (let i = 0; i < 42; i++) {
      const a = (Math.floor(rnd() * 6) / 6) * TAU + (rnd() - 0.5) * 0.32;
      const d = R * (0.24 + rnd() * 0.32);
      ctx.beginPath();
      ctx.arc(Math.sin(a) * d, -Math.cos(a) * d, R * 0.014, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i / 6) * TAU + 0.26);
      ctx.strokeStyle = "#dfe8a8";
      ctx.lineWidth = R * 0.028;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(R * 0.05, -R * 0.22, 0, -R * 0.42 * o);
      ctx.stroke();
      ctx.translate(0, -R * 0.42 * o);
      ctx.fillStyle = "#a8480f";
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 0.07 * o, R * 0.03 * o, 0.3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    disc(ctx, R * 0.05, "#cfe08a");
  },

  tulip(ctx, R, c, p) {
    const s = backOut(clamp(p * 1.2));
    const spread = 0.06 + 0.2 * clamp(p);
    const H = R * 1.55;
    const petal = (angle, w, len, shade) => {
      ctx.save();
      ctx.translate(0, R * 0.12);
      ctx.rotate(angle);
      ctx.scale(s, s);
      const g = ctx.createLinearGradient(0, 0, 0, -len);
      g.addColorStop(0, c.deep);
      g.addColorStop(shade, c.mid);
      g.addColorStop(1, c.tip);
      petalPath(ctx, len, w, "point");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = c.deep;
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = Math.max(0.6, R * 0.02);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -len * 0.18);
      ctx.lineTo(0, -len * 0.8);
      ctx.stroke();
      ctx.restore();
    };
    petal(-spread * 0.8, R * 0.72, H * 0.94, 0.75);
    petal(spread * 0.8, R * 0.72, H * 0.94, 0.75);
    petal(-spread * 1.7, R * 0.7, H * 0.96, 0.5);
    petal(spread * 1.7, R * 0.7, H * 0.96, 0.5);
    petal(0, R * 0.82, H * 0.9, 0.55);
  },

  lavender(ctx, R, c, p, rnd) {
    const rows = 11;
    const H = R * 2.1;
    ctx.strokeStyle = "#5f7d4c";
    ctx.lineWidth = R * 0.06;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -H * clamp(p * 1.6));
    ctx.stroke();
    for (let i = 0; i < rows; i++) {
      const t = i / (rows - 1);
      const s = backOut(clamp(p * 2.2 - t * 1.2)) * (1 - t * 0.5);
      const n = t > 0.85 ? 2 : 4;
      for (let j = 0; j < n; j++) {
        const side = (j / (n - 1)) * 2 - 1;
        const tint = rnd();
        const twist = (rnd() - 0.5) * 0.3;
        if (s <= 0) continue;
        ctx.save();
        ctx.translate(side * R * 0.17 * s, -H * t);
        ctx.rotate(side * 0.85 + twist);
        ctx.scale(s, s);
        petalPath(ctx, R * 0.34, R * 0.13);
        ctx.fillStyle = tint > 0.66 ? c.tip : tint > 0.3 ? c.mid : c.deep;
        ctx.fill();
        ctx.restore();
      }
    }
  },
};

export const KINDS = Object.keys(HEADS);

// p runs from 0 (closed bud) to 1 (fully open).
export function drawHead(ctx, { kind, R, color, seed }, p) {
  if (p <= 0) return;
  ctx.save();
  HEADS[kind](ctx, R, color, p, random(seed));
  ctx.restore();
}

export function drawLeaf(ctx, len, w, fill) {
  petalPath(ctx, len, w, "point");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.2)";
  ctx.lineWidth = Math.max(0.6, len * 0.02);
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.08);
  ctx.lineTo(0, -len * 0.85);
  ctx.stroke();
}
