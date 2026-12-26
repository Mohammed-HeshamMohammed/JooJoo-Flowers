import { config } from "./config.js";
import { COLORS, KINDS, REACH, clamp, drawHead, drawLeaf, random, sizeOf } from "./flowers.js";

const TAU = Math.PI * 2;
const MAX_FLOWERS = 60;
const GROW = 1.5; // seconds for a stem to rise
const BLOOM = 1.7; // seconds for a head to open
const BLOOM_AT = 1.15; // the bud opens just before the stem finishes

// The sky follows the visitor's own clock.
const SKIES = {
  dawn: {
    ink: "#4b1d3f", sky: ["#8fbfd0", "#f6cdbb", "#ffe9bd"], sun: "#fff4d2", sunAt: [0.2, 0.56],
    hills: ["#a9bfa0", "#7fa57c"], ground: ["#5d9159", "#2f6343"], stem: ["#3f7f46", "#5fa055"], shade: 0,
  },
  day: {
    ink: "#0d3b52", sky: ["#5db8e0", "#a9dfe8", "#e6f6dc"], sun: "#fffbe0", sunAt: [0.86, 0.12],
    hills: ["#9ed0a0", "#74b878"], ground: ["#55a457", "#25713f"], stem: ["#2f7f3c", "#56a648"], shade: 0,
  },
  dusk: {
    ink: "#fff0d9", sky: ["#3a2a70", "#b8477f", "#ffb066"], sun: "#ffe2a0", sunAt: [0.74, 0.6],
    hills: ["#8a4478", "#5c3a68"], ground: ["#3f5a50", "#1c3a3a"], stem: ["#3c6f4c", "#6a9455"], shade: 0.08,
  },
  night: {
    ink: "#fdf0cf", sky: ["#0a1636", "#1f3470", "#5468a8"], sun: "#fdf3d4", sunAt: [0.84, 0.11],
    hills: ["#2c4478", "#1f3560"], ground: ["#1f4a50", "#0c2733"], stem: ["#2f6650", "#4f8a5c"], shade: 0.16,
  },
};

function timeOfDay() {
  const asked = new URLSearchParams(location.search).get("time");
  if (Object.hasOwn(SKIES, asked ?? "")) return asked;
  const h = new Date().getHours();
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 20) return "dusk";
  return "night";
}

const time = timeOfDay();
const look = SKIES[time];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const kinds = config.flowers.filter((k) => KINDS.includes(k));
if (!kinds.length) kinds.push(...KINDS);

const canvas = document.querySelector("#garden");
const ctx = canvas.getContext("2d");
const words = document.querySelector("#words");
const hint = document.querySelector("#hint");

let W = 0;
let H = 0;
let dpr = 1;
let backdrop;
let now = 0;
let flowers = [];
let petals = [];
let blades = [];
let nameFlowers = [];
let kindBag = [];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const easeOut = (t) => 1 - (1 - t) ** 3;
const baseSize = () => clamp(Math.min(W, H) * 0.1, 34, 62);
const groundY = (z) => H * (0.8 + 0.16 * z);

function nextKind() {
  if (!kindBag.length) kindBag = [...kinds].sort(() => Math.random() - 0.5);
  return kindBag.pop();
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c;
}

// ---------- words ----------

function writeWords() {
  document.title = `${config.intro} ${config.name}`.trim();
  document.documentElement.style.setProperty("--ink", look.ink);
  document.documentElement.dataset.time = time;
  document.querySelector('meta[name="theme-color"]').content = look.sky[0];
  document.querySelector("#intro").textContent = config.intro;
  document.querySelector("#message").textContent = config.message;

  const name = document.querySelector("#name");
  name.setAttribute("aria-label", config.name);
  const styles = ["daisy", "poppy", "sunflower", "rose"];
  for (const letter of config.name) {
    if (letter.toLowerCase() !== "o") {
      name.append(letter);
      continue;
    }
    const c = document.createElement("canvas");
    c.className = letter === "O" ? "o big" : "o";
    name.append(c);
    const kind = styles[nameFlowers.length % styles.length];
    nameFlowers.push({ canvas: c, kind, seed: 7 + nameFlowers.length * 31, color: COLORS[kind][0], drawn: -1 });
  }
}

function drawName() {
  nameFlowers.forEach((f, i) => {
    const p = still ? 1 : clamp((now - 0.5 - i * 0.28) / 1.8);
    if (p === f.drawn) return;
    f.drawn = p;
    const size = Math.round(f.canvas.clientWidth * dpr);
    if (f.canvas.width !== size) f.canvas.width = f.canvas.height = size;
    const c = f.canvas.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.translate(size / 2, size / 2);
    c.rotate((1 - easeOut(p)) * -1.2);
    drawHead(c, { ...f, R: size * 0.45 }, p);
  });
}

// ---------- scenery that never changes, drawn once per size ----------

function paintBackdrop() {
  backdrop = makeCanvas(W * dpr, H * dpr);
  const c = backdrop.getContext("2d");
  c.scale(dpr, dpr);
  const rnd = random(11);

  const sky = c.createLinearGradient(0, 0, 0, H * 0.82);
  look.sky.forEach((color, i) => sky.addColorStop(i / 2, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);

  if (time === "night") {
    c.fillStyle = "#fff";
    for (let i = 0; i < 130; i++) {
      c.globalAlpha = 0.25 + rnd() * 0.65;
      c.beginPath();
      c.arc(rnd() * W, rnd() * H * 0.62, 0.4 + rnd() * 1.1, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  const [sx, sy] = [look.sunAt[0] * W, look.sunAt[1] * H];
  const r = Math.min(W, H) * (time === "night" ? 0.055 : 0.085);
  const glow = c.createRadialGradient(sx, sy, r * 0.6, sx, sy, r * 5);
  glow.addColorStop(0, look.sun);
  glow.addColorStop(1, "rgba(255,255,255,0)");
  c.globalAlpha = 0.4;
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 1;
  c.fillStyle = look.sun;
  c.beginPath();
  c.arc(sx, sy, r, 0, TAU);
  c.fill();

  const hill = (y, amp, wave, phase, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) {
      c.lineTo(x, y + Math.sin((x / W) * wave + phase) * amp + Math.sin((x / W) * wave * 2.3 + phase) * amp * 0.3);
    }
    c.lineTo(W + 8, H);
    c.fill();
  };
  hill(H * 0.7, H * 0.035, 4.2, 0.6, look.hills[0]);
  hill(H * 0.745, H * 0.025, 5.4, 2.9, look.hills[1]);
  const ground = c.createLinearGradient(0, H * 0.77, 0, H);
  ground.addColorStop(0, look.ground[0]);
  ground.addColorStop(1, look.ground[1]);
  hill(H * 0.79, H * 0.008, 6, 1, ground);

  // Short grass for texture; the long blades in front are drawn live.
  c.lineCap = "round";
  for (let i = 0; i < W * 0.9; i++) {
    const z = rnd();
    const x = rnd() * W;
    const y = H * (0.79 + 0.21 * z);
    const len = 5 + z * 12;
    c.strokeStyle = look.stem[rnd() > 0.5 ? 1 : 0];
    c.globalAlpha = 0.35;
    c.lineWidth = 1 + z;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x, y - len * 0.6, x + (rnd() - 0.5) * 8, y - len);
    c.stroke();
  }
}

// ---------- flowers ----------

function plant({ x, height, z, born = now, kind = nextKind() }) {
  const seed = Math.floor(Math.random() * 1e9);
  const rnd = random(seed);
  const facing = ["tulip", "lavender"].includes(kind);
  flowers.push({
    kind, seed, born,
    // Kept as fractions so the garden survives rotating the phone.
    fx: x / W, fh: height / H, z,
    R: baseSize() * sizeOf(kind) * (0.68 + z * 0.4) * (0.9 + rnd() * 0.2),
    color: COLORS[kind][Math.floor(rnd() * COLORS[kind].length)],
    lean: (rnd() - 0.5) * 0.24,
    tilt: facing ? 0 : (rnd() - 0.5) * 0.7,
    squash: facing ? 1 : 0.84 + rnd() * 0.14,
    phase: rnd() * TAU,
    leaves: Array.from({ length: 2 + Math.floor(rnd() * 2) }, (_, i) => ({
      at: 0.16 + i * 0.2 + rnd() * 0.08,
      side: i % 2 ? 1 : -1,
      size: 0.75 + rnd() * 0.45,
    })),
    bend: 0, speed: 0, sprite: null, dying: 0,
  });
  flowers.sort((a, b) => a.z - b.z);
  const alive = flowers.filter((f) => !f.dying);
  if (alive.length > MAX_FLOWERS) {
    alive.reduce((a, b) => (a.born < b.born ? a : b)).dying = now || 0.001;
  }
}

function plantGarden() {
  flowers = [];
  petals = [];
  const n = Math.round(clamp(W / 30, 13, 34));
  const top = words.getBoundingClientRect().bottom;
  for (let i = 0; i < n; i++) {
    const z = (i * 0.618 + 0.2) % 1;
    const x = W * ((i + 0.5 + (Math.random() - 0.5) * 0.6) / n);
    const room = groundY(z) - top - baseSize() * 1.5;
    const height = Math.max(H * 0.08, room * (0.98 - z * 0.42 - Math.random() * 0.3));
    const fromCentre = Math.abs(x / W - 0.5) * 2;
    plant({ x, height, z, born: now + 0.3 + fromCentre * 1.6 + Math.random() * 0.5 });
  }
}

// Once a head is open it becomes a picture, so a full garden stays smooth.
function headSprite(f) {
  const half = Math.ceil(f.R * REACH * (f.kind === "lavender" || f.kind === "tulip" ? 1 : 0.5));
  const c = makeCanvas(half * 2 * dpr, half * 2 * dpr);
  const s = c.getContext("2d");
  s.scale(dpr, dpr);
  s.translate(half, half);
  drawHead(s, f, 1);
  if (look.shade) {
    s.globalCompositeOperation = "source-atop";
    s.fillStyle = `rgba(20,24,80,${look.shade})`;
    s.fillRect(-half, -half, half * 2, half * 2);
  }
  return { c, half };
}

const breeze = (x, t) => Math.sin(t * 0.9 + x * 0.006) * 0.6 + Math.sin(t * 1.7 + x * 0.013) * 0.3;

function headPoint(f, grown = 1) {
  const x = f.fx * W;
  const h = f.fh * H * grown;
  const sway = still ? 0 : breeze(x, now + f.phase * 0.15) * 0.05 + f.bend;
  const a = clamp(f.lean + sway, -1.1, 1.1);
  return { x, y: groundY(f.z), h, a, tx: x + Math.sin(a) * h, ty: groundY(f.z) - Math.cos(a) * h };
}

function drawFlower(f, dt) {
  const age = still ? 99 : now - f.born;
  if (age <= 0) return;
  f.speed += (-f.bend * 38 - f.speed * 3.6) * dt;
  f.bend = clamp(f.bend + f.speed * dt, -0.9, 0.9);

  const g = easeOut(clamp(age / GROW));
  const { x, y, h, a, tx, ty } = headPoint(f, g);
  const cx = x;
  const cy = y - h * 0.55;
  ctx.globalAlpha = f.dying ? clamp(1 - (now - f.dying) / 0.8) : 1;

  const [dark, light] = look.stem;
  ctx.lineCap = "round";
  ctx.strokeStyle = f.z > 0.5 ? light : dark;
  ctx.lineWidth = 2.2 + f.z * 2.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(cx, cy, tx, ty);
  ctx.stroke();

  for (const leaf of f.leaves) {
    const grown = clamp((g - leaf.at) * 3);
    if (!grown) continue;
    const t = leaf.at;
    const lx = (1 - t) ** 2 * x + 2 * t * (1 - t) * cx + t * t * tx;
    const ly = (1 - t) ** 2 * y + 2 * t * (1 - t) * cy + t * t * ty;
    const len = Math.min(f.R * 1.15, f.fh * H * 0.4) * leaf.size * grown;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(leaf.side * (1.35 - grown * 0.45) + a * 0.6);
    drawLeaf(ctx, len, len * 0.24, f.z > 0.5 ? light : dark);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(a * 1.3 + f.tilt);
  const p = clamp((age - BLOOM_AT) / BLOOM);
  if (p < 0.5) {
    const s = clamp(g * 1.6) * (1 - clamp(p * 2.4));
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.ellipse(0, -f.R * 0.14 * s, f.R * 0.19 * s, f.R * 0.3 * s, 0, 0, TAU);
    ctx.fill();
  }
  ctx.scale(1, f.squash);
  if (p >= 1) {
    f.sprite ??= headSprite(f);
    const { c, half } = f.sprite;
    ctx.drawImage(c, -half, -half, half * 2, half * 2);
  } else {
    drawHead(ctx, f, p);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- wind, petals, small company ----------

function shed(f, push) {
  if (petals.length > 70) return;
  const { tx, ty } = headPoint(f);
  petals.push({
    x: tx, y: ty - f.R * 0.3,
    vx: push * 60 + (Math.random() - 0.5) * 40,
    vy: -20 - Math.random() * 40,
    spin: Math.random() * TAU, turn: (Math.random() - 0.5) * 5,
    size: f.R * (f.kind === "lavender" ? 0.16 : 0.3),
    color: pick([f.color.mid, f.color.tip]), life: 7,
  });
}

function drawPetals(dt) {
  petals = petals.filter((p) => p.life > 0 && p.y < H + 20);
  for (const p of petals) {
    p.life -= dt;
    p.vx += (breeze(p.x, now) * 26 - p.vx) * dt * 0.9;
    p.vy += (34 - p.vy) * dt * 1.2;
    p.x += (p.vx + Math.sin(now * 2 + p.turn * 9) * 16) * dt;
    p.y += p.vy * dt;
    p.spin += p.turn * dt;
    ctx.save();
    ctx.globalAlpha = clamp(p.life / 1.5);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(now * 1.8 + p.turn * 5)));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

const company = Array.from({ length: time === "night" ? 16 : 3 }, (_, i) => ({
  a: random(i + 1)() * 100, color: ["#ffd14a", "#fff6e0", "#ff9ec4"][i % 3],
}));

function drawFireflies() {
  for (const { a } of company) {
    const x = W * (0.5 + 0.48 * Math.sin(now * 0.11 + a) * Math.cos(now * 0.07 + a * 2));
    const y = H * (0.68 + 0.2 * Math.sin(now * 0.17 + a * 3));
    const lit = 0.5 + 0.5 * Math.sin(now * 1.6 + a * 5);
    ctx.fillStyle = "#ffe98a";
    ctx.globalAlpha = lit * 0.18;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = lit;
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawButterflies() {
  const fade = clamp((now - 3.5) / 1.5);
  company.forEach(({ a, color }) => {
    const at = (t) => [
      W * (0.5 + 0.46 * Math.sin(t * 0.21 + a)),
      H * (0.62 + 0.13 * Math.sin(t * 0.37 + a * 2) + 0.012 * Math.sin(t * 5 + a)),
    ];
    const [x, y] = at(now);
    const dir = Math.sign(at(now + 0.1)[0] - x) || 1;
    const flap = 0.25 + 0.75 * Math.abs(Math.sin(now * 7 + a));
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.rotate(dir * 0.5);
    ctx.fillStyle = color;
    ctx.strokeStyle = "rgba(60,25,50,.55)";
    ctx.lineWidth = 0.8;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);
      ctx.beginPath();
      ctx.ellipse(6, -4, 7, 5, -0.7, 0, TAU);
      ctx.ellipse(4.5, 4, 5, 3.8, 0.7, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#3c1932";
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.2, 5.5, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
}

function drawBlades() {
  ctx.lineCap = "round";
  for (const b of blades) {
    const x = b.x * W;
    const sway = still ? 0 : breeze(x, now) * 7;
    ctx.strokeStyle = look.stem[b.tone];
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(x, H + 4);
    ctx.quadraticCurveTo(x, H - b.h * 0.6, x + b.lean + sway, H - b.h);
    ctx.stroke();
  }
}

// ---------- running it ----------

function resize() {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  W = box.width;
  H = box.height;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const rnd = random(5);
  blades = Array.from({ length: Math.round(W / 7) }, () => ({
    x: rnd(), h: 16 + rnd() * H * 0.05, w: 2 + rnd() * 2.4, lean: (rnd() - 0.5) * 22, tone: rnd() > 0.5 ? 1 : 0,
  }));
  nameFlowers.forEach((f) => (f.drawn = -1));
  paintBackdrop();
  if (still) render(0);
}

function render(dt) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  flowers = flowers.filter((f) => !f.dying || (!still && now - f.dying < 0.8));
  for (const f of flowers) drawFlower(f, dt);
  if (!still) {
    if (Math.random() < dt * 0.5) {
      const open = flowers.filter((f) => f.sprite);
      if (open.length) shed(pick(open), 0);
    }
    drawPetals(dt);
    if (time === "night") drawFireflies();
    else drawButterflies();
  }
  drawBlades();
  drawName();
}

let last = 0;
function frame(ms) {
  // A long gap means the tab was hidden; carry on from where it was.
  const dt = Math.min((ms - last) / 1000, 0.05);
  last = ms;
  now += dt;
  render(dt);
  requestAnimationFrame(frame);
}

function plantAt(x, y) {
  const z = y > H * 0.82 ? clamp((y / H - 0.8) / 0.16) : 0.45 + Math.random() * 0.5;
  const reach = groundY(z) - y;
  plant({ x, z, height: reach > H * 0.07 ? reach : H * (0.12 + Math.random() * 0.12) });
  hint.classList.add("done");
  if (still) render(0);
}

let touch = null;
canvas.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button) return;
  touch = { x0: e.clientX, y0: e.clientY, x: e.clientX, t: e.timeStamp, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!touch || !e.isPrimary) return;
  if (Math.hypot(e.clientX - touch.x0, e.clientY - touch.y0) > 10) touch.moved = true;
  const dx = e.clientX - touch.x;
  const secs = Math.max((e.timeStamp - touch.t) / 1000, 0.008);
  touch.x = e.clientX;
  touch.t = e.timeStamp;
  if (!touch.moved || still) return;
  const push = clamp(dx / secs / 900, -1.6, 1.6);
  for (const f of flowers) {
    const near = 1 - Math.abs(f.fx * W - e.clientX) / 170;
    if (near <= 0) continue;
    f.speed = clamp(f.speed + push * near * 1.3, -5, 5);
    if (f.sprite && Math.random() < Math.abs(push) * near * 0.06) shed(f, push * 2);
  }
});
canvas.addEventListener("pointerup", (e) => {
  if (touch && e.isPrimary && !touch.moved) plantAt(e.clientX, e.clientY);
  if (e.isPrimary) touch = null;
});
canvas.addEventListener("pointercancel", () => (touch = null));

document.querySelector("#plant").addEventListener("click", () => {
  plantAt(W * (0.08 + Math.random() * 0.84), H * (0.5 + Math.random() * 0.2));
});
document.querySelector("#again").addEventListener("click", () => {
  plantGarden();
  if (still) render(0);
});

writeWords();
await document.fonts.ready; // the words' height decides how tall flowers may grow
resize();
plantGarden();
new ResizeObserver(resize).observe(canvas);
document.documentElement.classList.add("ready");
if (still) render(0);
else {
  last = performance.now();
  requestAnimationFrame(frame);
}
