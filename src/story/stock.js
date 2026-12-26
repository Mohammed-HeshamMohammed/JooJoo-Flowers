// The real things of the film - photographed skies, measured mountains, scanned objects - and how they get here. Where each is from: README.
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const named = list => Object.fromEntries(Object.entries(list).map(([path, url]) => [path.slice(path.lastIndexOf("/") + 1), url]));
const FILES = named(import.meta.glob("./real/*", { eager: true, query: "?url", import: "default" })), SMALL = named(import.meta.glob("./real/small/*", { eager: true, query: "?url", import: "default" }));
/** A phone, or a computer with little memory: it gets smaller pictures and thinner grass. */
export const LIGHT_DEVICE = typeof screen !== "undefined" && (Math.min(screen.width, screen.height) < 620 || (navigator.deviceMemory ?? 8) < 4);
/** Where every file of the film is, for this device. */
export const PLACES = LIGHT_DEVICE ? { ...FILES, ...SMALL } : FILES;

const got = new Map();
/** One file, fetched once. */
function file(name, priority = "auto") {
  if (!got.has(name)) got.set(name, fetch(PLACES[name], { priority }).then(r => { if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.blob(); }).catch(error => { got.delete(name); throw error; }));
  return got.get(name);
}
/** Fetches everything quietly, three files at a time, while someone is still reading the first page. */
export function fetchAhead() {
  const left = Object.keys(PLACES).filter(name => !PLACES[name].startsWith("data:")), one = async () => { while (left.length) await file(left.shift(), "low").catch(() => {}); };
  for (let i = 0; i < 3; i++) one();
}
// In a copy of the site that is a single page, the files are inside it as text.
const inside = name => PLACES[name].startsWith("data:") && PLACES[name];
const bytes = async name => (inside(name) ? Uint8Array.from(atob(inside(name).split(",")[1]), c => c.charCodeAt(0)).buffer : (await file(name)).arrayBuffer());
async function picture(name) {
  const image = new Image(), url = inside(name) || URL.createObjectURL(await file(name));
  image.src = url;
  await image.decode();
  URL.revokeObjectURL(url);
  return image;
}

/** A pack: how long the header is, the header, then the meshes, squeezed. */
async function unpack(name) {
  const [file] = await Promise.all([bytes(name), MeshoptDecoder.ready]), long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long)));
  const part = ([at, size]) => new Uint8Array(file, 4 + long + at, size);
  for (const m of Object.values(head.m)) {
    m.data = new Uint8Array(m.n * m.stride);
    MeshoptDecoder.decodeVertexBuffer(m.data, m.n, m.stride, part(m.v));
    if (!m.i) continue;
    const index = new Uint8Array(m.c * m.big);
    MeshoptDecoder.decodeIndexBuffer(index, m.c, m.big, part(m.i));
    m.index = m.big === 4 ? new Uint32Array(index.buffer) : new Uint16Array(index.buffer);
  }
  return head;
}

/** One kind of number out of a packed mesh: where it starts, what type, how many, how many for each corner. */
export function pick(m, start, Type, count, scaled = true) {
  const from = new Type(m.data.buffer), step = m.stride / Type.BYTES_PER_ELEMENT, first = start / Type.BYTES_PER_ELEMENT, out = new Type(m.n * count);
  for (let i = 0; i < m.n; i++) for (let k = 0; k < count; k++) out[i * count + k] = from[i * step + first + k];
  return new BufferAttribute(out, count, scaled);
}

/** Loads everything. `on` hears how far it is, from 0 to 1. */
export async function stock(renderer, on = () => {}) {
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy()), textures = {}, packs = {}, meshes = {}, names = Object.keys(PLACES);
  let ready = 0, stars;
  await Promise.all(names.map(async name => {
    if (name.endsWith(".webp")) {
      const t = textures[name.slice(0, -5)] = new Texture(await picture(name)), whole = /^(sky|land|pine|cards|screens)-/.test(name);
      t.colorSpace = /^sky-|-(c|colour)\.webp$/.test(name) ? SRGBColorSpace : NoColorSpace;
      t.flipY = whole; t.wrapS = RepeatWrapping; t.wrapT = whole ? ClampToEdgeWrapping : RepeatWrapping;
      t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = /^(sky|pine)-/.test(name) ? 1 : sharp;
      t.needsUpdate = true;
    } else if (name === "stars.bin") stars = await bytes(name);
    else packs[name.slice(0, -4)] = await unpack(name);
    on(++ready / names.length);
  }));
  for (const [name, pack] of Object.entries(packs)) if (name !== "land") Object.assign(meshes, pack.m);
  const shapes = new Map();
  return {
    textures, packs, stars,
    has: name => name in meshes,
    /** A model's shape: position (its w: which piece), normal (w: how metallic), uv, ink (a colour; w: how rough), and what it needs to be put together. */
    shape(name) {
      if (shapes.has(name)) return shapes.get(name);
      const m = meshes[name], g = new BufferGeometry();
      g.setIndex(new BufferAttribute(m.index, 1));
      g.setAttribute("position", pick(m, 0, Uint16Array, 4)); g.setAttribute("normal", pick(m, 8, Int8Array, 4)); g.setAttribute("uv", pick(m, 12, Uint16Array, 2)); g.setAttribute("ink", pick(m, 16, Uint8Array, 4));
      const s = { geometry: g, at: m.at, size: m.size, uv: m.uv, box: m.box, tex: m.tex };
      shapes.set(name, s);
      return s;
    },
    /** The mean colour a sky has in a part of it: s and t from 0 to 1. */
    mean(name, s0, s1, t0, t1) {
      const c = document.createElement("canvas"), image = textures[name].image, x = c.getContext("2d", { willReadFrequently: true });
      c.width = c.height = 4;
      x.drawImage(image, s0 * image.width, (1 - t1) * image.height, (s1 - s0) * image.width, (t1 - t0) * image.height, 0, 0, 4, 4);
      const d = x.getImageData(0, 0, 4, 4).data;
      return [0, 1, 2].map(k => { let v = 0; for (let i = k; i < 64; i += 4) v += (d[i] / 255) ** 2.2; return v / 16; });
    },
    dispose() { for (const t of Object.values(textures)) t.dispose(); for (const s of shapes.values()) s.geometry.dispose(); },
  };
}
