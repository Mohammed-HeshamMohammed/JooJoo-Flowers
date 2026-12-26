// The bedroom he sits in: lilac wallpaper, a window with curtains, a bed under a canopy, a shelf, fairy lights, toys.
// One unit is about 30 cm; the back wall stands at z = -4.2.
import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { random } from "./kit.js";

const WALL = -4.2;

function paint(w, h, draw, [across, up] = [1, 1]) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const map = new CanvasTexture(canvas);
  Object.assign(map, { colorSpace: SRGBColorSpace, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 });
  map.repeat.set(across, up);
  return map;
}
const daisy = (c, x, y, r, petal, middle) => {
  c.fillStyle = petal;
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + x; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.46, r * 0.27, a, 0, 7); c.fill(); }
  c.fillStyle = middle;
  c.beginPath(); c.arc(x, y, r * 0.27, 0, 7); c.fill();
};

export function bedroom() {
  const room = new Group(), rnd = random(17), ball = new SphereGeometry(1, 28, 20);
  const matt = (color, more) => new MeshStandardMaterial({ color, roughness: 0.88, ...more });
  const white = matt("#fbf6f3", { roughness: 0.55 }), wood = matt("#d9ad7c", { roughness: 0.6 });
  const put = (geometry, material, x, y, z, { turn = [0, 0, 0], size = [1, 1, 1], into = room, shade = true } = {}) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(...turn);
    mesh.scale.set(...size);
    mesh.castShadow = shade;
    mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  };
  const block = (w, h, d, material, x, y, z, more) => put(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * (more?.round ?? 0.18)), material, x, y, z, more);

  // ---- walls and floor ----
  const paper = size => paint(512, 512, c => {
    c.fillStyle = "#cfc0e8"; c.fillRect(0, 0, 512, 512);
    c.fillStyle = "#d8cbee"; for (let x = 0; x < 512; x += 128) c.fillRect(x, 0, 64, 512);
    for (const [x, y] of [[32, 60], [160, 188], [288, 60], [416, 188], [32, 316], [160, 444], [288, 316], [416, 444]]) daisy(c, x, y, 21, "#fffaf4", "#ffd877");
    c.fillStyle = "#f3ecfa"; for (const [x, y] of [[96, 124], [224, 252], [352, 124], [480, 252], [96, 380], [224, 508], [352, 380], [480, 508]]) { c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); }
  }, size);
  put(new PlaneGeometry(13, 9), matt("#ffffff", { map: paper([4.6, 3.2]) }), 0, 4.5, WALL, { shade: false });
  for (const side of [-1, 1]) put(new PlaneGeometry(14, 9), matt("#ffffff", { map: paper([5, 3.2]) }), side * 6.5, 4.5, WALL + 7, { turn: [0, -side * Math.PI / 2, 0], shade: false });
  const boards = paint(1024, 1024, c => {
    for (let i = 0; i < 8; i++) for (let j = 0, y = -((i * 397) % 512); y < 1024; j++, y += 512) {
      const l = 71 + ((i * 7 + j * 5) % 5) * 1.9;
      c.fillStyle = `hsl(${29 + (i * 3 + j) % 4} 46% ${l}%)`; c.fillRect(i * 128, y, 128, 512);
      c.strokeStyle = `hsl(27 40% ${l - 9}% / .35)`; c.lineWidth = 1.6;
      for (let k = 0; k < 9; k++) { const x = i * 128 + 8 + k * 13.5; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 9 * Math.sin(k + i), y + 170, x - 9 * Math.cos(k * 2 + j), y + 340, x, y + 512); c.stroke(); }
      c.fillStyle = "hsl(25 35% 48% / .7)"; c.fillRect(i * 128, y, 2.5, 512); c.fillRect(i * 128, y, 128, 2.5);
    }
  }, [3.2, 3.4]);
  put(new PlaneGeometry(13, 14), matt("#ffffff", { map: boards, roughness: 0.5 }), 0, 0, WALL + 7, { turn: [-Math.PI / 2, 0, 0], shade: false });
  put(new BoxGeometry(13, 2, 0.06), white, 0, 1, WALL + 0.03);
  put(new BoxGeometry(13, 0.13, 0.16), white, 0, 2.04, WALL + 0.08);
  put(new BoxGeometry(13, 0.34, 0.13), white, 0, 0.17, WALL + 0.1);
  for (let x = -5.85; x < 6; x += 1.3) for (const [w, h, dx, y] of [[0.05, 1.24, -0.5, 1.12], [0.05, 1.24, 0.5, 1.12], [1.05, 0.05, 0, 0.5], [1.05, 0.05, 0, 1.74]]) put(new BoxGeometry(w, h, 0.05), white, x + dx, y, WALL + 0.08);

  // ---- the window, late in the afternoon ----
  const view = paint(256, 320, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    [[0, "#a9d3f5"], [0.45, "#e6eefb"], [0.7, "#ffe6c4"], [1, "#ffd9a8"]].forEach(([at, colour]) => sky.addColorStop(at, colour));
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    c.filter = "blur(9px)";
    c.fillStyle = "#ffffffcc"; for (const [x, y, r] of [[60, 80, 30], [95, 74, 38], [130, 84, 27], [200, 130, 24], [225, 124, 30]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.55, 0, 0, 7); c.fill(); }
    for (const [x, y, r, colour] of [[20, 300, 60, "#8fbf86"], [100, 318, 66, "#a7cf92"], [180, 304, 58, "#86b98a"], [250, 312, 64, "#9cc98d"]]) { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  });
  const WX = -3.35;
  const outside = put(new PlaneGeometry(2.9, 3.7), new MeshBasicMaterial({ map: view }), WX, 4.35, WALL + 0.02, { shade: false });
  outside.material.color.multiplyScalar(1.12);
  for (const [w, h, x, y] of [[0.17, 3.95, -1.5, 0], [0.17, 3.95, 1.5, 0], [3.2, 0.17, 0, 1.9], [0.09, 3.7, 0, 0], [2.9, 0.09, 0, 0.55]]) put(new BoxGeometry(w, h, 0.17), white, WX + x, 4.35 + y, WALL + 0.09);
  block(3.6, 0.13, 0.5, white, WX, 2.4, WALL + 0.24);
  put(new CylinderGeometry(0.035, 0.035, 4.9, 10), wood, WX + 0.1, 6.72, WALL + 0.42, { turn: [0, 0, Math.PI / 2] });
  for (const x of [-2.4, 2.6]) put(ball, wood, WX + x, 6.72, WALL + 0.42, { size: [0.09, 0.09, 0.09] });
  const voile = matt("#fff6ee", { side: DoubleSide, transparent: true, opacity: 0.86, emissive: "#ffe3c4", emissiveIntensity: 0.16 });
  for (const side of [-1, 1]) { // each curtain is gathered by a ribbon at two fifths of its height
    const cloth = new PlaneGeometry(1, 1, 70, 40), p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, tie = Math.exp(-(((v - 0.36) / 0.13) ** 2)), wide = 1.25 * (1 - 0.62 * tie) * (v < 0.36 ? 0.86 : 1), fold = Math.sin(u * 34 + Math.sin(v * 5)) * 0.085 * (1 - 0.45 * tie);
      p.setXYZ(i, side * (2.35 - wide * (1 - u) - 0.28 * tie * 0.4), 0.12 + v * 6.55, fold + 0.04 * Math.sin(u * 11 + v * 3));
    }
    cloth.computeVertexNormals();
    put(cloth, voile, WX + 0.1, 0, WALL + 0.42);
    put(new TorusGeometry(0.24, 0.05, 8, 24), matt("#f6a9bf"), WX + 0.1 + side * 1.98, 2.46, WALL + 0.42, { turn: [Math.PI / 2, 0, 0], size: [1, 0.6, 1.6] });
  }

  // ---- the shelf ----
  const books = ["#f4b6c2", "#fde2a7", "#b8e0d2", "#a9c9ef", "#e9d5f5", "#ffcfb0", "#9fd3c7", "#f7efe5"].map(c => matt(c, { roughness: 0.7 }));
  const Y = 4.42;
  block(3.7, 0.12, 0.62, white, 0.05, Y, WALL + 0.34);
  for (const x of [-1.35, 1.45]) put(new BoxGeometry(0.09, 0.42, 0.42), white, x, Y - 0.24, WALL + 0.24);
  let x = -1.68;
  for (let i = 0; i < 8; i++) { const w = 0.11 + rnd() * 0.09, h = 0.62 + rnd() * 0.34; block(w, h, 0.42, books[(i * 3) % 8], x + w / 2, Y + 0.06 + h / 2, WALL + 0.33); x += w + 0.012; }
  block(0.15, 0.74, 0.42, books[3], x + 0.2, Y + 0.41, WALL + 0.33, { turn: [0, 0, 0.3] });
  // a little lamp like a crescent moon, a plant, and a snow globe
  const moon = new MeshBasicMaterial({ color: "#ffe2a1" }); moon.color.multiplyScalar(1.5);
  put(new TorusGeometry(0.27, 0.085, 14, 36, Math.PI * 1.25), moon, 0.28, Y + 0.42, WALL + 0.36, { turn: [0, 0, 0.85 * Math.PI], shade: false });
  put(new CylinderGeometry(0.16, 0.2, 0.07, 24), wood, 0.28, Y + 0.095, WALL + 0.36);
  put(new CylinderGeometry(0.19, 0.14, 0.3, 24), matt("#ffd9c7"), 1.02, Y + 0.21, WALL + 0.36);
  const leaf = matt("#7fbf8e", { roughness: 0.6 });
  for (let i = 0; i < 17; i++) { const a = i * 2.4, up = 0.25 + 0.75 * rnd(); put(ball, leaf, 1.02 + Math.cos(a) * 0.17 * (1.5 - up), Y + 0.36 + up * 0.36, WALL + 0.36 + Math.sin(a) * 0.17 * (1.5 - up), { turn: [Math.sin(a) * 0.9, a, -Math.cos(a) * 0.9], size: [0.07, 0.17, 0.028] }); }
  put(ball, matt("#dff0ff", { roughness: 0.1, transparent: true, opacity: 0.55 }), 1.58, Y + 0.33, WALL + 0.36, { size: [0.2, 0.2, 0.2], shade: false });
  put(new CylinderGeometry(0.17, 0.2, 0.12, 24), matt("#a9c9ef"), 1.58, Y + 0.12, WALL + 0.36);
  put(new CylinderGeometry(0, 0.09, 0.2, 12), leaf, 1.58, Y + 0.3, WALL + 0.36);

  // ---- fairy lights: three swags along the wall, one down the canopy ----
  const bulbs = [], cord = matt("#f1e6dd");
  const string = (points, n) => {
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    put(new TubeGeometry(curve, 60, 0.012, 5), cord, 0, 0, 0, { shade: false });
    for (let i = 0; i < n; i++) { const p = curve.getPointAt((i + 0.5) / n); bulbs.push([p.x, p.y - 0.07, p.z]); }
  };
  string([[-1.05, 6.35, WALL + 0.14], [-0.2, 5.86, WALL + 0.2], [0.8, 5.8, WALL + 0.2], [1.75, 6.3, WALL + 0.14], [2.6, 5.95, WALL + 0.2], [3.7, 6.4, WALL + 0.14], [5, 5.9, WALL + 0.2], [6.4, 6.4, WALL + 0.14]], 27);
  string([[-6.4, 6.9, WALL + 0.2], [-5.6, 6.5, WALL + 0.6], [-3.4, 7, WALL + 0.62], [-1.05, 6.35, WALL + 0.14]], 15);
  const warm = new MeshBasicMaterial({ color: "#ffcf87" }); warm.color.multiplyScalar(5);
  const lights = new InstancedMesh(new SphereGeometry(0.05, 10, 8), warm, bulbs.length);
  bulbs.forEach((b, i) => lights.setMatrixAt(i, new Matrix4().makeTranslation(...b)));
  room.add(lights);

  // ---- the bed ----
  const BX = 4.35;
  block(3.7, 2.9, 0.22, white, BX, 1.6, WALL + 0.22, { round: 0.45 });
  block(3.4, 0.5, 4.2, white, BX, 0.62, -1.95);
  block(3.3, 0.62, 4.1, matt("#fffaf5"), BX, 1.12, -1.95, { round: 0.42 });
  const quilt = matt("#ffffff", { map: paint(512, 512, c => {
    ["#f9d3dc", "#fdf0d5", "#cfe9df", "#e3d6f3"].forEach((colour, i) => { for (let j = 0; j < 4; j++) { c.fillStyle = colour; c.fillRect(((i + j) % 4) * 128, j * 128, 128, 128); } });
    c.strokeStyle = "#ffffffdd"; c.lineWidth = 5; c.setLineDash([11, 9]);
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, 512); c.moveTo(0, i * 128); c.lineTo(512, i * 128); c.stroke(); }
    for (let i = 0; i < 16; i++) daisy(c, (i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64, 26, "#ffffffee", "#ffd877");
  }, [2, 2]) });
  block(3.5, 0.86, 2.9, quilt, BX, 1.12, -1.25, { round: 0.36 });
  for (const [dx, y, z, colour, tilt, s] of [[-0.8, 1.98, WALL + 0.72, "#fffaf5", -0.42, 1], [0.8, 1.98, WALL + 0.72, "#fffaf5", -0.42, 1], [-0.45, 1.9, WALL + 1.08, "#bfe3d6", -0.5, 0.8], [0.62, 1.88, WALL + 1.1, "#fde2a7", -0.5, 0.74]]) put(ball, matt(colour), BX + dx, y, z, { turn: [tilt, 0, 0], size: [0.78 * s, 0.5 * s, 0.24 * s] });
  // its canopy: a ring near the ceiling with tulle falling from it
  const tulle = matt("#fff3f6", { side: DoubleSide, transparent: true, opacity: 0.5, depthWrite: false });
  for (const [from, long] of [[Math.PI * 0.62, 1.55], [Math.PI * 1.28, 1.55]]) {
    const veil = new LatheGeometry(Array.from({ length: 24 }, (_, i) => { const v = i / 23; return new Vector2(0.42 + 2.05 * (1 - (1 - v) ** 2.4) ** 0.9, 7.9 - v * 7.1); }), 80, from, long), p = veil.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = 1 + 0.045 * Math.sin(a * 24) * Math.min(1, (7.9 - p.getY(i)) / 2); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
    veil.computeVertexNormals();
    put(veil, tulle, BX - 0.35, 0, -2.5, { shade: false });
  }

  // ---- the bedside table with a mushroom lamp ----
  block(1.15, 0.12, 0.95, white, 1.85, 1.72, WALL + 0.66);
  block(1.0, 0.42, 0.82, white, 1.85, 1.43, WALL + 0.66);
  put(ball, matt("#ffd877"), 1.85, 1.43, WALL + 1.1, { size: [0.05, 0.05, 0.05] });
  for (const [dx, dz] of [[-0.42, -0.3], [0.42, -0.3], [-0.42, 0.3], [0.42, 0.3]]) put(new CylinderGeometry(0.045, 0.03, 1.25, 10), white, 1.85 + dx, 0.62, WALL + 0.66 + dz);
  const shade = matt("#ffc8b0", { emissive: "#ff9e62", emissiveIntensity: 0.55 });
  put(new CylinderGeometry(0.09, 0.15, 0.42, 20), matt("#fff1df", { emissive: "#ffca8f", emissiveIntensity: 0.4 }), 1.85, 1.98, WALL + 0.66);
  put(new SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), shade, 1.85, 2.12, WALL + 0.66, { size: [0.42, 0.34, 0.42], shade: false });

  // ---- toys on the floor ----
  const fluff = colour => new MeshStandardMaterial({ color: colour, roughness: 1 });
  const bunny = (at, turn, size, colour) => {
    const g = new Group(), main = fluff(colour), pink = fluff("#f8c1cd"), dark = matt("#3a2a35", { roughness: 0.2 });
    const part = (geometry, material, x, y, z, s, t = [0, 0, 0]) => put(geometry, material, x, y, z, { size: s, turn: t, into: g });
    part(ball, main, 0, 0.42, 0, [0.4, 0.44, 0.36]); part(ball, main, 0, 1.0, 0.05, [0.33, 0.3, 0.3]); part(ball, fluff("#fffaf5"), 0, 0.4, 0.13, [0.26, 0.3, 0.26]);
    for (const s of [-1, 1]) {
      part(new CapsuleGeometry(0.09, 0.42, 6, 14), main, s * 0.13, 1.5, 0, [1, 1, 0.6], [0.1, 0, -s * 0.16]);
      part(new CapsuleGeometry(0.05, 0.34, 6, 12), pink, s * 0.133, 1.5, 0.04, [1, 1, 0.5], [0.1, 0, -s * 0.16]);
      part(ball, dark, s * 0.12, 1.04, 0.325, [0.036, 0.042, 0.025]); part(ball, main, s * 0.24, 0.13, 0.3, [0.14, 0.12, 0.24]); part(ball, main, s * 0.33, 0.55, 0.16, [0.1, 0.2, 0.1], [-0.5, 0, s * 0.3]);
    }
    part(ball, pink, 0, 0.96, 0.35, [0.035, 0.026, 0.02]);
    g.position.set(...at); g.rotation.y = turn; g.scale.setScalar(size);
    room.add(g);
  };
  [["#b8e0d2", 1.5, 0.16, 0.05], ["#fde2a7", 1.38, 0.2, -0.12], ["#f4b6c2", 1.22, 0.15, 0.1]].reduce((y, [colour, w, h, turn]) => { block(w, h, 1.0, matt(colour), -2.35, y + h / 2, -1.75, { turn: [0, turn, 0], round: 0.12 }); return y + h; }, 0);
  bunny([-2.35, 0.5, -1.75], 0.45, 1.05, "#e9e2ee");
  bunny([BX - 0.75, 1.42, -2.55], -0.25, 0.85, "#fbe9dc");
  // a knitted pouf at the foot of the bed
  const pouf = new SphereGeometry(1, 72, 24), p = pouf.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), r = 1 + 0.03 * Math.sin(a * 20) * (1 - p.getY(i) ** 6); p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
  pouf.computeVertexNormals();
  put(pouf, fluff("#b9e2d4"), 3.3, 0.36, 0.78, { size: [0.64, 0.36, 0.64] });
  put(ball, fluff("#fffaf5"), 3.3, 0.715, 0.78, { size: [0.075, 0.03, 0.075] });
  for (const [cx, cy, cz, colour, turn] of [[-3.75, 0.26, -0.55, "#fde2a7", 0.4], [-3.15, 0.26, -0.3, "#a9c9ef", -0.2], [-3.45, 0.78, -0.45, "#f4b6c2", 0.7]]) block(0.52, 0.52, 0.52, matt(colour), cx, cy, cz, { turn: [0, turn, 0], round: 0.14 });
  // What gives light itself, so it can dim with the room.
  return { room, glows: [outside.material, moon, warm] };
}
