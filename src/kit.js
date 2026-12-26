// What every scene on the page is made with: the phrases, points of light, a few shader helpers, and the life of a scene.
import {
  AddEquation, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, CustomBlending, DoubleSide, GLSL3, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Points,
  RawShaderMaterial, Scene, TextureLoader, Vector2, Vector3,
} from "three";
import atlas from "./atlas.json";
import atlasUrl from "./atlas.webp";

export const LANGUAGES = atlas.phrases.length;
export const mix = (a, b, t) => a + (b - a) * t;
/** Finds out how many seconds may pass between two pictures before a device counts as too slow. To save power some phones show only 30 pictures
 *  a second, whatever there is to draw: that must not be taken for weakness. */
export const patience = () => new Promise(done => {
  const gaps = [];
  let last = null;
  const tick = now => {
    if (last !== null) gaps.push(now - last);
    last = now;
    if (gaps.length < 16) requestAnimationFrame(tick);
    else done(Math.max(0.027, (gaps.sort((a, b) => a - b)[3] / 1000) * 1.45));
  };
  requestAnimationFrame(tick);
  setTimeout(() => done(0.027), 4000);
});
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** "#rrggbb" as the linear light values shaders work with. */
export const tint = (hex, strength = 1) => [1, 3, 5].map(i => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return strength * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
});

export function random(seed) {
  return () => {
    seed = (seed + 0x9e3779b9) | 0;
    let x = seed ^ (seed >>> 16);
    x = Math.imul(x, 0x21f0aaad);
    x ^= x >>> 15;
    x = Math.imul(x, 0x735a2d97);
    return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
  };
}

// ---- the phrases ----
/** Width of a phrase for height 1. */
export const wide = i => atlas.phrases[i][3] / atlas.cell;
const PADDING = 0.17; // empty margin of a phrase's box, as a share of its height
const SHORTEST = atlas.phrases.map((_, i) => i).sort((a, b) => wide(a) - wide(b)).slice(0, 24);

/** Hands out phrases in random order, each language once before any comes again, and fills lines with them. */
export function writer(rnd) {
  let bag = [];
  const next = (widest = Infinity) => {
    if (bag.length < 30) {
      const more = atlas.phrases.map((_, i) => i);
      for (let i = more.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [more[i], more[j]] = [more[j], more[i]]; }
      bag.push(...more);
    }
    const i = bag.slice(0, 30).findIndex(p => wide(p) <= widest);
    return i < 0 ? null : bag.splice(i, 1)[0];
  };
  /** A phrase no wider than this, whatever is left. */
  const fit = widest => next(widest) ?? SHORTEST[Math.floor(rnd() * SHORTEST.length)];
  /** Fills a line from start to end; size(a) is the text height there. What is left at the end gets a short phrase, made to fit. */
  const fill = (start, end, size, put) => {
    let a = start + rnd() * 0.03;
    for (let guard = 0; a < end && guard < 400; guard++) {
      let h = size(a + size(a));
      if (h < 0.03) { a += 0.02; continue; }
      let p = next((end - a) / h);
      if (p === null) {
        p = SHORTEST[Math.floor(rnd() * SHORTEST.length)];
        h = Math.min(h, (end - a) / wide(p));
        if (h < 0.045) return;
      }
      put(p, a, h);
      a += (wide(p) - PADDING) * h;
    }
  };
  return { next, fit, fill };
}

export const boxOf = i => {
  const [, x, y, w] = atlas.phrases[i];
  return [x / atlas.width, 1 - (y + atlas.cell) / atlas.height, w / atlas.width, atlas.cell / atlas.height];
};

export const loadWords = () => new Promise((done, fail) => {
  const map = new TextureLoader().load(atlasUrl, () => done(map), undefined, fail);
  Object.assign(map, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping });
});

// ---- shaders ----
const INPUTS = "in vec3 position, normal; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform vec3 cameraPosition;\n";

export const HELP = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  uniform float uT, uTime, uMirror;
  float ease(float x) { x = clamp(x, 0., 1.); return x * x * x * (x * (x * 6. - 15.) + 10.); }
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
  vec3 turned(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  /** With uMirror at -1 a thing is drawn as its reflection in water at height 0. */
  vec3 inWater(vec3 p) {
    if (uMirror < 0.) { p.y = -p.y; p.x += sin(p.y * 5. + uTime * 1.7 + p.z) * .035 * min(2., -p.y); }
    return p;
  }
`;

export const NOISE = /* glsl */ `
  float grid(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(grid(i), grid(i + vec2(1, 0)), f.x), mix(grid(i + vec2(0, 1)), grid(i + vec2(1, 1)), f.x), f.y);
  }
`;

/** letters().x: how much of this pixel is ink; .y: the glow around it. */
export const LETTERS = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform float uSpread;
  in vec2 vUv, vBack, vPx;
  vec2 letters() {
    // Read from behind, a phrase would be mirrored: turn it round.
    float d = texture(uMap, gl_FrontFacing ? vUv : vBack).r;
    vec2 gx = dFdx(vPx), gy = dFdy(vPx);
    float perPixel = sqrt(max(dot(gx, gx), dot(gy, gy)) * .5 + .5 * min(dot(gx, gx), dot(gy, gy)));
    float range = max(1.6, 2. * uSpread / perPixel);
    return vec2(clamp((d - .5 + .05 * smoothstep(1., 4., perPixel)) * range + .5, 0., 1.), pow(smoothstep(.04, .5, d), 2.6));
  }
`;

export const INK = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };

const SHAPES = {
  dot: "m = pow(max(0., 1. - length(p)), 1.8);",
  heart: "p.y = -p.y * 1.15 + .12; m = smoothstep(.08, -.06, length(vec2(p.x, p.y - sqrt(abs(p.x)) * .62)) - .68);",
  star: "p *= mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)); float a = abs(fract(atan(p.x, p.y) / 1.25664 + .5) - .5) * 1.25664; m = smoothstep(.05, -.05, length(p) - .2348 / (.42 * sin(.62832 - a) + .951 * sin(a)));",
};

const strip = new PlaneGeometry(1, 1, 8, 1).translate(0.5, 0, 0);

export function instanced(base, count, attributes) {
  const g = new InstancedBufferGeometry();
  g.index = base.index.clone();
  for (const [name, attribute] of Object.entries(base.attributes)) if (name !== "uv") g.setAttribute(name, attribute.clone());
  for (const [name, [data, n]] of Object.entries(attributes)) g.setAttribute(name, new InstancedBufferAttribute(data instanceof Float32Array ? data : new Float32Array(data), n));
  g.instanceCount = count;
  return g;
}

/**
 * One scene. `shots` is the camera's path, in seconds: where it looks (height and depth), from how far, from which side and how high
 * (degrees), how much further back it goes on a narrow screen and, if not the middle, how far to the side it looks. `bloom` is the glow close by and far away.
 */
export class Act {
  constructor(stage, look = {}) {
    Object.assign(this, { end: 18, bloom: [0.05, 0.55], threshold: 0.3, radius: 0.55, reach: [1.9, 24], polar: [0.05, Math.PI / 2 - 0.03], spin: 0.45 }, look);
    this.scene = new Scene();
    this.trash = [];
    this.uniforms = { uT: { value: 0 }, uTime: { value: 0 }, uSway: { value: 0 }, uMirror: { value: 1 }, ...stage.uniforms };
  }

  material(vertex, fragment, options = {}, uniforms = {}) {
    return new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { ...this.uniforms, ...uniforms }, vertexShader: INPUTS + vertex, fragmentShader: fragment, side: DoubleSide, ...options });
  }

  show(object, order = 0) {
    object.frustumCulled = false;
    object.renderOrder = order;
    this.scene.add(object);
    return object;
  }

  /** Behind everything: almost black, with a dull glow at `at` (screen height). */
  backdrop(base, glow, { at = 0.18, from = 1, to = 11 } = {}) {
    this.show(new Mesh(new PlaneGeometry(2, 2), this.material(
      /* glsl */ `out vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`,
      /* glsl */ `
        precision highp float;
        in vec2 vP;
        out vec4 color;
        uniform float uT, uAspect;
        uniform vec3 uBase, uGlow, uWhen;
        void main() {
          float d = length(vP * vec2(max(.7, uAspect * .75), 1.) - vec2(0., uWhen.z));
          color = vec4(uBase + uGlow * exp(-d * d * 1.7) * smoothstep(uWhen.x, uWhen.y, uT), 1.);
        }`,
      { depthTest: false, depthWrite: false }, { uBase: { value: base }, uGlow: { value: glow }, uWhen: { value: [from, to, at] } })), -9);
  }

  /** All around: sky(d) is the colour seen in direction d. */
  sky(glsl, uniforms = {}) {
    this.show(new Mesh(new PlaneGeometry(2, 2), this.material(
      /* glsl */ `
        out vec3 vD;
        void main() {
          vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1., 1.);
          vD = transpose(mat3(viewMatrix)) * v.xyz;
          gl_Position = vec4(position.xy, 1., 1.);
        }`,
      /* glsl */ `
        ${HELP}
        in vec3 vD;
        out vec4 color;
        ${NOISE}
        /** Stars in direction d; n: how small. */
        float stars(vec3 d, float n) {
          vec3 p = d * n, i = floor(p);
          float h = fract(sin(dot(i, vec3(127.1, 311.7, 74.7))) * 43758.5453);
          vec3 o = (fract(h * vec3(13.1, 71.7, 157.3)) - .5) * .5;
          return step(.86, h) * smoothstep(.06 + .2 * fract(h * 917.), 0., length(p - i - .5 - o)) * (.65 + .35 * sin(uTime * (1. + 3. * fract(h * 51.)) + h * 90.));
        }
        ${glsl}
        void main() { color = vec4(sky(normalize(vD)), 1.); }`,
      { depthTest: false, depthWrite: false }, uniforms)), -9);
  }

  /**
   * Phrases. Each of `list` is { p: phrase, h: height, a: [4 numbers], b: [4 more], c: [4 more] }. The scene says where they go in GLSL:
   * void place(vec2 q, out vec3 P, inout vec4 C, inout float G), with q.x 0 to 1 along the phrase, q.y -0.5 to 0.5 up it, and
   * aSize (length, height, a random number, its place in the list), aA, aB and aC to work from. C is the colour (its alpha: how much it
   * covers what is behind), G the glow; below 0 it is a dark edge instead, to be read in front of something bright.
   */
  words(list, place, { uniforms = {}, options = {}, order = 2, help = "" } = {}) {
    const rnd = random(list.length), all = key => list.flatMap(key);
    const g = instanced(strip, list.length, {
      aBox: [all(w => boxOf(w.p)), 4], aSize: [all((w, i) => [wide(w.p) * w.h, w.h, rnd(), i]), 4],
      aA: [all(w => w.a), 4], aB: [all(w => w.b ?? [0, 0, 0, 0]), 4], ...(list[0].c && { aC: [all(w => w.c), 4] }),
    });
    const material = this.material(/* glsl */ `
      ${HELP}
      uniform vec2 uAtlas;
      in vec4 aBox, aSize, aA, aB, aC;
      out vec2 vUv, vBack, vPx;
      out vec4 vInk;
      out float vHalo;
      ${help}
      ${place}
      void main() {
        vec3 P; vec4 C = vec4(1.); float G = .1;
        place(position.xy, P, C, G);
        P = inWater(P);
        if (uMirror < 0.) C.rgb *= .3;
        vUv = aBox.xy + vec2(position.x, position.y + .5) * aBox.zw;
        vBack = aBox.xy + vec2(1. - position.x, position.y + .5) * aBox.zw;
        vPx = vUv * uAtlas;
        vInk = C; vHalo = G;
        gl_Position = max(C.a, max(C.r, max(C.g, C.b))) < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(P, 1.);
      }`, /* glsl */ `
      ${LETTERS}
      in vec4 vInk;
      in float vHalo;
      out vec4 color;
      void main() { vec2 l = letters(); color = vec4(vInk.rgb * (l.x + l.y * max(0., vHalo)), vInk.a * max(l.x, -vHalo * l.y)); }`, { ...INK, ...options }, uniforms);
    return this.show(new Mesh(g, material), order);
  }

  /**
   * Points of light. `data` holds 4 numbers a point (aA), and optionally 4 more (aB). In GLSL: void place(out vec3 P, out vec3 C, out
   * float S), S being the size. shape: dot, heart or star. cover: 1 hides what is behind, 0 only adds light.
   */
  points(data, place, { more, uniforms = {}, order = 3, shape = "dot", cover = 0, help = "", options = {} } = {}) {
    const g = new BufferGeometry(), n = data.length / 4;
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aA", new BufferAttribute(new Float32Array(data), 4));
    if (more) g.setAttribute("aB", new BufferAttribute(new Float32Array(more), 4));
    const material = this.material(/* glsl */ `
      ${HELP}
      uniform float uPixels;
      in vec4 aA, aB;
      out vec3 vC;
      out float vTurn;
      ${help}
      ${place}
      void main() {
        vec3 P, C; float S;
        place(P, C, S);
        vTurn = aA.w * 40. + uTime * (fract(aA.w * 17.) - .5) * 5.;
        vec4 m = viewMatrix * vec4(inWater(P), 1.);
        if (uMirror < 0.) C *= .3;
        float size = S * uPixels / max(.1, -m.z);
        vC = C * min(1., size * size);   // smaller than a pixel: fainter instead
        gl_PointSize = clamp(size, 1., 220.);
        gl_Position = S <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * m;
      }`, /* glsl */ `
      precision highp float;
      in vec3 vC;
      in float vTurn;
      out vec4 color;
      void main() {
        vec2 p = gl_PointCoord * 2. - 1.;
        vec3 c = vC;
        float m;
        ${SHAPES[shape]}
        color = vec4(c * m, m * ${cover.toFixed(2)});
      }`, { ...INK, ...options }, uniforms);
    return this.show(new Points(g, material), order);
  }

  /** Slow specks in the air around the middle of the scene. */
  dust(colour, { count = 240, wide: w = 7, high = 9, from = 0, size = 1 } = {}) {
    const data = Array.from({ length: count }, () => [(Math.random() * 2 - 1) * w, Math.random() * high, (Math.random() * 2 - 1) * w, Math.random()]).flat();
    this.points(data, /* glsl */ `
      uniform vec3 uTint;
      uniform vec3 uRoom;
      void place(out vec3 P, out vec3 C, out float S) {
        float s = aA.w;
        P = aA.xyz;
        P.y = mod(P.y + uTime * (.04 + .1 * s), uRoom.x);
        P.x += sin(uTime * .2 + s * 50.) * .4;
        P.z += cos(uTime * .17 + s * 31.) * .4;
        C = uTint * (.3 + .7 * pow(.5 + .5 * sin(uTime * (.6 + s) + s * 90.), 3.)) * smoothstep(uRoom.y, uRoom.y + 3., uT)
          * smoothstep(0., .8, P.y) * smoothstep(uRoom.x, uRoom.x - 2., P.y);
        S = (.024 + .044 * s) * uRoom.z;
      }`, { uniforms: { uTint: { value: colour }, uRoom: { value: [high, from, size] } } });
  }

  /** Rings of phrases on the ground, slowly turning. `more` is GLSL that may still change P, C and G. */
  rings(colour, { from = 0.6, to = 8, begins = -9, seed = 21, help = "", more = "", uniforms = {} } = {}) {
    const rnd = random(seed), { fill } = writer(rnd), list = [];
    for (let ring = 0, r = from; r < to; ring++, r *= 1.17) {
      const h = 0.1 + 0.045 * r, start = rnd() * 6.28;
      fill(0, Math.PI * 2 * r - h * 0.5, () => h, (p, a) => list.push({ p, h, a: [start + a / r, r, (ring % 2 ? 1 : -1) * 0.018, begins + r * 0.3 + rnd() * 0.6] }));
    }
    return this.words(list, /* glsl */ `
      uniform vec3 uTint;
      void place(vec2 q, out vec3 P, inout vec4 C, inout float G) {
        float r = aA.y - q.y * aSize.y, a = aA.x + uTime * aA.z + q.x * aSize.x / aA.y;
        P = vec3(sin(a) * r, .003, cos(a) * r);
        C = vec4(uTint * (.35 + .65 * aSize.z) * exp(-r * .30) * 1.6, 1.);
        G = .04;
        ${more}
        C *= smoothstep(aA.w, aA.w + .8, uT);
      }`, { help, uniforms: { ...uniforms, uTint: { value: colour } } });
  }

  /** The same thing again, as its reflection in the water at height 0. */
  reflect(object, order = object.renderOrder - 5) {
    const copy = new object.constructor(object.geometry, object.material.clone());
    copy.material.uniforms = { ...object.material.uniforms, uMirror: { value: -1 } };
    return this.show(copy, order);
  }

  dispose() {
    this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    this.trash.forEach(t => t.dispose());
  }
}

export const atlasUniforms = map => ({ uMap: { value: map }, uAtlas: { value: new Vector2(atlas.width, atlas.height) }, uSpread: { value: atlas.spread } });

/** Where the camera is at second t of a path. The curve through the shots never stops, so they flow into each other. */
export function shotAt(shots, t) {
  let i = 0;
  while (i < shots.length - 2 && t > shots[i + 1][0]) i++;
  const a = shots[i], b = shots[i + 1], span = b[0] - a[0], x = clamp((t - a[0]) / span);
  // Slope at a point: that of its neighbours, none at the two ends.
  const slope = (n, k) => (n === 0 || n === shots.length - 1 ? 0 : (shots[n + 1][k] - shots[n - 1][k]) / (shots[n + 1][0] - shots[n - 1][0]));
  return a.map((_, k) => {
    const p = a[k], q = b[k], m = slope(i, k) * span, n = slope(i + 1, k) * span;
    return p + x * (m + x * (3 * (q - p) - 2 * m - n + x * (2 * (p - q) + m + n)));
  });
}

/** A heart's outline as `n` points evenly spaced along it, from the notch round clockwise; also its length. */
export function heartLine(n = 128) {
  const at = t => new Vector3(16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5, 0).divideScalar(17);
  const fine = Array.from({ length: 2001 }, (_, i) => at((i / 2000) * Math.PI * 2)), far = [0];
  for (let i = 1; i < fine.length; i++) far.push(far[i - 1] + fine[i].distanceTo(fine[i - 1]));
  const length = far.at(-1), points = [];
  for (let i = 0, j = 0; i < n; i++) { while (far[j + 1] < (i / n) * length) j++; points.push(fine[j].x, fine[j].y); }
  return { points: new Float32Array(points), length };
}
/** GLSL for heartLine: curve(s), s from 0 to 1 once round. */
export const CURVE = /* glsl */ `
  uniform vec2 uCurve[128];
  vec2 curve(float s) { float f = fract(s) * 128.; int i = int(f); return mix(uCurve[i], uCurve[(i + 1) % 128], f - float(i)); }
`;

/** Last of all, a trace of noise, so dark colours fade smoothly instead of in visible steps. */
export const GRAIN = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    float noise(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      gl_FragColor = texture2D(tDiffuse, vUv) + (noise(gl_FragCoord.xy) + noise(gl_FragCoord.yx + 71.) - 1.) / 255.;
    }`,
};
