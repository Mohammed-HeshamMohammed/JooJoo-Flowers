// Where the film takes place: one lake between mountains, from midnight to sunrise. The skies are photographs, the stars stand where they
// really stand, the mountains are a real valley, measured from above and coloured from a satellite's picture, and the water is a true mirror:
// everything is drawn a second time as the lake sees it, and ripples bend that picture.
import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, CubeCamera, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MirroredRepeatWrapping, OrthographicCamera, PerspectiveCamera, Plane, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene, Vector3, Vector4, WebGLCubeRenderTarget, WebGLRenderTarget } from "three";
import { HELP, INK, instanced, mix, NOISE, smooth } from "../kit.js";
import { LIGHT_DEVICE, pick } from "./stock.js";

const vec = (...v) => ({ value: new Vector3(...v) });

/** Draws a picture once, on the graphics card: `glsl` defines vec4 paint(vec2 uv). */
export function bake(renderer, width, height, glsl, { mips = false, wrapS = RepeatWrapping, wrapT = ClampToEdgeWrapping, uniforms = {} } = {}) {
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? LinearMipmapLinearFilter : LinearFilter, magFilter: LinearFilter, wrapS, wrapT });
  const material = new RawShaderMaterial({ glslVersion: GLSL3, depthTest: false, uniforms, vertexShader: "in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `precision highp float; precision highp int; in vec2 vUv; out vec4 color; ${NOISE} ${glsl} void main() { color = paint(vUv); }` });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material), scene = new Scene();
  mesh.frustumCulled = false;
  scene.add(mesh);
  if (mips) target.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, new OrthographicCamera());
  renderer.setRenderTarget(before);
  mesh.geometry.dispose();
  material.dispose();
  return target;
}

export const NOISE3 = /* glsl */ `
  float cell3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    vec4 a = vec4(cell3(i), cell3(i + vec3(1, 0, 0)), cell3(i + vec3(0, 1, 0)), cell3(i + vec3(1, 1, 0)));
    vec4 b = vec4(cell3(i + vec3(0, 0, 1)), cell3(i + vec3(1, 0, 1)), cell3(i + vec3(0, 1, 1)), cell3(i + vec3(1, 1, 1)));
    a = mix(a, b, f.z);
    return mix(mix(a.x, a.y, f.x), mix(a.z, a.w, f.x), f.y);
  }
`;

// ---- the times of day (light, not screen colours) ----
// sky: which photograph, how much of its red, green and blue. low: light that lies on the horizon. glow: around the sun, or where it will be.
// sun: how far to the right, how high (degrees), how strong. heaven: stars, star dust, how much the sky lights the land, how thick the haze is. rock: the moon's light.
export const MOODS = {
  night: { sky: ["night", 0.150, 0.205, 0.420], low: [0.016, 0.027, 0.066], glow: [0.010, 0.012, 0.024], sun: [0, 2, 0], heaven: [1, 0.8, 1.2, 0.0034], rock: [0.125, 0.170, 0.300] },
  hope: { sky: ["night", 0.190, 0.195, 0.390], low: [0.058, 0.040, 0.078], glow: [0.110, 0.060, 0.045], sun: [0.05, 2, 0], heaven: [0.9, 0.7, 1.2, 0.0036], rock: [0.180, 0.160, 0.245] },
  lavender: { sky: ["dusk", 0.260, 0.180, 0.330], low: [0.030, 0.012, 0.034], glow: [0.130, 0.055, 0.040], sun: [-0.1, 3, 0], heaven: [0.30, 0.10, 1.0, 0.0038], rock: [0.200, 0.140, 0.260] },
  quiet: { sky: ["night", 0.120, 0.135, 0.270], low: [0.020, 0.020, 0.044], glow: [0.012, 0.010, 0.016], sun: [0, 2, 0], heaven: [0.8, 0.5, 1.0, 0.0062], rock: [0.250, 0.275, 0.400] },
  tree: { sky: ["night", 0.185, 0.215, 0.430], low: [0.026, 0.028, 0.070], glow: [0.030, 0.018, 0.024], sun: [0, 2, 0], heaven: [1.1, 1.0, 1.2, 0.0040], rock: [0.150, 0.150, 0.250] },
  stars: { sky: ["night", 0.225, 0.275, 0.520], low: [0.018, 0.024, 0.060], glow: [0.012, 0.012, 0.022], sun: [0.1, 1, 0], heaven: [1.35, 1.35, 1.2, 0.0032], rock: [0.130, 0.160, 0.270] },
  dawn: { sky: ["dawn", 0.150, 0.140, 0.270], low: [0.024, 0.012, 0.028], glow: [0.105, 0.045, 0.026], sun: [0.13, -1.5, 0], heaven: [0.45, 0.3, 1.1, 0.0032], rock: [0.100, 0.085, 0.150] },
  sunrise: { sky: ["dawn", 0.330, 0.255, 0.330], low: [0.045, 0.020, 0.018], glow: [0.230, 0.100, 0.036], sun: [0.13, 4.4, 0.75], heaven: [0, 0, 1.1, 0.0022], rock: [0.090, 0.075, 0.120] },
  morning: { sky: ["dawn", 0.470, 0.395, 0.430], low: [0.045, 0.026, 0.020], glow: [0.250, 0.130, 0.056], sun: [0.13, 6.6, 1], heaven: [0, 0, 1.15, 0.0019], rock: [0.075, 0.068, 0.100] },
};
const MOON = "normalize(vec3(-.62, .55, .42))";
// Every shader that shows the air uses these.
export const AIR = /* glsl */ `
  uniform sampler2D uSkyA, uSkyB;
  uniform vec4 uTintA, uTintB;   // the colour's strength; how much finer the picture is than 2048 across
  uniform float uBlend;
  uniform vec3 uZenith, uMid, uHorizon, uLow, uGlow, uSun, uRock, uDawn;
  uniform vec4 uHeaven;   // stars, star dust, light for the land, how thick the haze is
  uniform vec4 uReveal;   // the light everything begins with, and how far it has spread
  /** Where direction d is in a photographed sky: finer in front and towards the horizon. */
  vec2 dome(vec3 d) {
    float a = atan(d.x, -d.z) * .318310, e = asin(clamp(d.y, 0., 1.)) * .636620;
    return vec2(a * 2.2 / (1. + 1.2 * abs(a)) * .5 + .5, e * 2. / (1. + e));
  }
  /** A photograph stops at white; the sky does not. */
  vec3 open(vec3 c) { float m = max(c.r, max(c.g, c.b)); return c * (1. + 1.4 * m * m * m * m); }
  /** The sky's light in direction d. soft: from 0, sharp, to 7, where only its large areas are left. */
  vec3 air(vec3 d, float soft) {
    vec2 u = dome(d);
    vec3 c = mix(open(textureLod(uSkyA, u, soft + uTintA.a).rgb) * uTintA.rgb, open(textureLod(uSkyB, u, soft + uTintB.a).rgb) * uTintB.rgb, uBlend);
    float h = max(d.y, 0.), side = .5 + .5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz)), to = max(0., dot(d, uSun));
    return c + uLow * exp(-h * 7.) + uGlow * (exp(-h * 6.) * pow(side, 7.) * .75 + pow(to, 18.) * .30 + pow(to, 220.) * .55);
  }
  /** The haze a far thing fades into. */
  vec3 haze(vec3 d) { return air(normalize(vec3(d.x, .05, d.z)), 4.5); }
  /** What has been uncovered of a place this far away from the first light, and the golden front of it. */
  float shown(float far) { float front = uReveal.w, w = 2. + front * .16; return smoothstep(front, front - w * 1.6, far); }
  vec3 uncover(vec3 c, float far) {
    float front = uReveal.w, w = 2. + front * .16;
    float edge = (far - front + w * .4) / (w * .55);
    return c * shown(far) + vec3(1., .56, .20) * .55 * exp(-edge * edge) * smoothstep(0., 3., front) * smoothstep(420., 90., front);
  }
  float farIn(vec3 d) { return 70. + 330. * acos(clamp(dot(d, normalize(uReveal.xyz - cameraPosition)), -1., 1.)) / 3.1416; }
`;

export const SKY = /* glsl */ `
  uniform sampler2D uNight;
  /** Stars too many to count, in direction d; n: how small. */
  vec3 dust(vec3 d, float n, float many) {
    vec3 p = d * n, i = floor(p);
    float h = fract(sin(dot(i, vec3(127.1, 311.7, 74.7))) * 43758.5453), size = fract(h * 917.);
    vec3 o = (fract(h * vec3(13.1, 71.7, 157.3)) - .5) * .5;
    return step(1. - many, h) * smoothstep(.10 + .22 * size, 0., length(p - i - .5 - o)) * (.3 + .7 * size) * mix(vec3(1., .86, .72), vec3(.74, .86, 1.), fract(h * 311.));
  }
  vec3 sky(vec3 d) {
    float h = max(d.y, 0.);
    vec3 c = air(d, 0.);
    if (uHeaven.y > .01) {
      float river = dot(textureLod(uNight, dome(d), 1.).rgb, vec3(.4));
      c += uHeaven.y * smoothstep(.03, .30, h) * (dust(d.yzx, 260., .05 + .55 * river) * (.05 + .70 * river) + dust(d.zxy, 170., .05 + .40 * river) * (.08 + .60 * river));
    }
    // The sun itself.
    float to = max(0., dot(d, uSun));
    return c + uDawn * (smoothstep(.99958, .99975, to) * 2.6 + pow(to, 700.) * .55);
  }
`;

export class World {
  constructor(act, renderer, stock) {
    this.act = act;
    this.stock = stock;
    this.wide = 1.08;                 // the lake sees a little more than the screen, for ripples at its edge
    this.camera = new PerspectiveCamera();
    this.target = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
    this.plane = new Plane();
    this.clip = new Vector4();
    this.q = new Vector4();
    // Ripples: how the water slopes, as a picture that repeats.
    this.ripples = bake(renderer, 512, 512, /* glsl */ `
      vec4 paint(vec2 uv) {
        vec2 g = vec2(0.);
        for (int i = 0; i < 46; i++) {
          float f = float(i), k = 2. + f * .62, a = 6.283 * fract(sin(f * 12.9898) * 43758.5453);
          vec2 w = floor(vec2(cos(a), sin(a) * 1.35) * k + .5);
          float l = max(1., length(w));
          g += w / l * cos(6.283185 * (dot(w, uv) + fract(sin(f * 78.233) * 9631.17))) * pow(l, -.35);
        }
        return vec4(g * .16, 0., 1.);
      }`, { mips: true, wrapT: RepeatWrapping });
    this.means = Object.fromEntries(["night", "dusk", "dawn"].map(n => [n, { zenith: stock.mean(`sky-${n}`, 0.25, 0.75, 0.72, 1), mid: stock.mean(`sky-${n}`, 0.25, 0.75, 0.28, 0.55), horizon: stock.mean(`sky-${n}`, 0.3, 0.7, 0.02, 0.16), fine: Math.log2(stock.textures[`sky-${n}`].image.width / 2048) }]));
    // What stands around a thing, for its shine: the sky and the land, seen from where the camera is.
    this.round = new CubeCamera(1, 9000, new WebGLCubeRenderTarget(LIGHT_DEVICE ? 256 : 512, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }));
    this.round.layers.set(1);
    this.face = 0;
    const u = this.uniforms = {
      uSkyA: { value: stock.textures["sky-night"] }, uSkyB: { value: stock.textures["sky-night"] }, uNight: { value: stock.textures["sky-night"] }, uTintA: { value: new Vector4() }, uTintB: { value: new Vector4() }, uBlend: { value: 0 },
      uZenith: vec(), uMid: vec(), uHorizon: vec(), uLow: vec(), uGlow: vec(), uSun: vec(0, 0, -1), uRock: vec(), uDawn: vec(),
      uHeaven: { value: new Vector4(1, 1, 1, 0.004) }, uReveal: { value: new Vector4(0, 2, 0, 1e4) },
      uRipples: { value: this.ripples.texture }, uReflection: { value: this.target.texture }, uAround: { value: this.round.renderTarget.texture },
      uToReflection: { value: new Matrix4() }, uBelow: { value: 0 }, uWind: { value: 1 },
      uDrops: { value: Array.from({ length: 6 }, () => new Vector4(0, 0, -99, 0)) },
      uLamp: { value: [new Vector4(), new Vector4()] }, uLampTint: { value: [new Vector3(), new Vector3()] },
      uRay: vec(0, 0, -1), uTouch: { value: 0 },
    };
    Object.assign(act.uniforms, u);
    this.shell();
    this.land();
    this.stars();
  }

  /** The sky, and the lake up to the horizon. */
  shell() {
    const { act } = this;
    this.sky = act.show(new Mesh(new PlaneGeometry(2, 2), act.material(/* glsl */ `
      out vec3 vD;
      void main() {
        vD = transpose(mat3(viewMatrix)) * vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.);
        gl_Position = vec4(position.xy, 1., 1.);
      }`, /* glsl */ `
      ${HELP}
      uniform vec3 cameraPosition;
      ${AIR} ${SKY}
      uniform sampler2D uRipples, uReflection;
      uniform mat4 uToReflection;
      uniform float uBelow, uWind;
      uniform vec4 uDrops[6], uLamp[2];
      uniform vec3 uLampTint[2];
      in vec3 vD;
      out vec4 color;
      void main() {
        vec3 d = normalize(vD);
        if (uBelow > 1.5) {   // for the shine on things: a quiet lake, without what floats over it
          vec3 up = vec3(d.x, abs(d.y), d.z), c = air(up, 2.);
          color = vec4(uncover(d.y > 0. ? c : mix(uMid * .10, c, .25 + .70 * pow(1. - up.y, 3.)), farIn(d)), 0.);   // no weight: things that shine put a finer sky here
          return;
        }
        if (uBelow > .5) { d.y = abs(d.y); color = vec4(uncover(sky(d), farIn(d)), 1.); return; }
        float t = cameraPosition.y / max(-d.y, 1e-4);
        vec3 P = cameraPosition + d * t;
        vec2 gx = dFdx(P.xz), gy = dFdy(P.xz);
        if (d.y >= -1e-4) { color = vec4(uncover(sky(d), farIn(d)), 1.); return; }
        // Two layers of ripples that cross, calmer far away, and rings where someone touched the water.
        vec2 slope = textureGrad(uRipples, P.xz * .145 + uTime * vec2(.0095, .0062), gx * .145, gy * .145).rg + .7 * textureGrad(uRipples, P.zx * .061 - uTime * vec2(.0042, .0060), gx.yx * .061, gy.yx * .061).rg;
        slope *= .050 * uWind * (.35 + .65 * exp(-t * .010));
        for (int i = 0; i < 6; i++) {
          float age = uTime - uDrops[i].z;
          if (age > 7. || uDrops[i].w <= 0.) continue;
          vec2 o = P.xz - uDrops[i].xy;
          float r = length(o) + 1e-4, x = r - age * .85;
          slope += o / r * sin(x * 13.) * exp(-x * x * 5.) * exp(-age * .55) * uDrops[i].w * .16 / (1. + r * .45);
        }
        vec3 N = normalize(vec3(-slope.x, 1., -slope.y)), R = reflect(d, N);
        R.y = abs(R.y) + .002;
        vec4 s = uToReflection * vec4(P + R * 14., 1.);
        float facing = max(0., dot(-d, N)), f = mix(.20, .97, pow(1. - facing, 3.));
        // Far away the ripples are smaller than a pixel: there the picture is drawn out downwards, as it is on every real lake.
        vec2 at = s.xy / s.w;
        float stretch = .030 * uWind * smoothstep(9., 90., t);
        vec3 seen = vec3(0.);
        for (int i = 0; i < 5; i++) { float k = float(i) - 2. + (hash(dot(gl_FragCoord.xy, vec2(.0717, .3217)) + float(i)) - .5) * .9; seen += texture(uReflection, clamp(at + vec2(0., k * stretch * .5), .002, .998)).rgb * (i == 2 ? .30 : i == 1 || i == 3 ? .22 : .13); }
        vec3 c = mix(mix(uZenith, uMid, .35) * vec3(.10, .16, .20), seen, f);
        // A lamp near the water scatters into a trail of glints.
        for (int i = 0; i < 2; i++) {
          if (uLamp[i].w <= 0.) continue;
          vec3 L = uLamp[i].xyz - P;
          vec2 to = normalize(L.xz + 1e-4), dir = normalize(R.xz + 1e-4);
          float side = dot(dir, vec2(-to.y, to.x)), up = R.y / length(R.xz) - L.y / length(L.xz), near = 1. / (1. + dot(L, L) * .012);
          float glints = smoothstep(-.012, .030, slope.x * to.x + slope.y * to.y) * .85 + .15;
          c += uLampTint[i] * uLamp[i].w * near * (exp(-side * side * 240. - up * up * 9.) * glints * step(0., dot(dir, to)) * .62 + .035 * exp(-dot(L, L) * .05));
        }
        float thick = 1. - exp(-t * uHeaven.w);
        c = mix(c, haze(d), thick * .92);
        color = vec4(uncover(c, min(distance(P, uReveal.xyz), farIn(d))), 1.);
      }`, { depthWrite: false })), -8);
    this.sky.layers.enable(1);
  }

  /** St Mary Lake in Montana, 3 metres to the unit: 45,000 triangles that keep every ridge as it looks from the water, and its forest. */
  land() {
    const { act, stock } = this, { m, K, R0, R1 } = stock.packs.land, { land, trees } = m, g = new BufferGeometry(), f = n => n.toFixed(5);
    const LAND = /* glsl */ `
      const vec3 HERE = vec3(0., 0., -55.);
      const float K = ${f(K)}, R0 = ${f(R0)}, WIDE = ${f(Math.log(R1 / R0))};
      uniform sampler2D uGround, uSlope;
      /** What the land is lit by: the sky around it, the moon, and the sun where no mountain is in its way. */
      vec3 daylight(vec3 N, float free) {
        vec3 L = normalize(vec3(uSun.x, max(uSun.y, 0.) + .10, uSun.z));
        return air(normalize(vec3(N.x, .30 + .70 * N.y, N.z)), 6.) * uHeaven.z + uDawn * 1.5 * max(0., dot(N, L)) * free + uRock * 1.9 * max(0., dot(N, ${MOON}));
      }
      vec3 through(vec3 c, vec3 P, float far, vec3 d) {
        float thick = uHeaven.w / .0034, veil = 1. - exp(-max(0., far - 60.) * .00036 * thick), low = exp(-P.y * .035) * (1. - exp(-far * .0022 * thick)) * .62;
        return uncover(mix(c, haze(d), clamp(veil + low * (1. - veil), 0., .97)), farIn(d));
      }`;
    g.setIndex(new BufferAttribute(land.index, 1));
    g.setAttribute("aGrid", pick(land, 0, Uint16Array, 4, false));
    const maps = { uGround: { value: stock.textures["land-colour"] }, uSlope: { value: stock.textures["land-slope"] } };
    this.rocks = act.show(new Mesh(g, act.material(/* glsl */ `
      in vec4 aGrid;
      out vec3 vP;
      const float K = ${f(K)};
      void main() {
        float s = aGrid.x / 1024. - 1., a = 3.14159265 * s / ((1. + K) - K * abs(s)), r = ${f(R0)} * exp(aGrid.y / 1024. * ${f(Math.log(R1 / R0))});
        vP = vec3(sin(a) * r, mix(${f(land.low)}, ${f(land.high)}, aGrid.z / 65535.), -cos(a) * r - 55.);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`, /* glsl */ `
      ${HELP} ${NOISE}
      uniform vec3 cameraPosition;
      ${AIR} ${LAND}
      in vec3 vP;
      out vec4 color;
      void main() {
        if (vP.y < 0.) discard;
        vec3 o = vP - HERE, to = vP - cameraPosition, d = normalize(to);
        float far = length(to), a = atan(o.x, -o.z) * .318310, u = a * (1. + K) / (1. + K * abs(a)) * .5 + .5, other = fract(u + .5) - .5;
        vec2 at = vec2(fwidth(u) <= fwidth(other) + 1e-5 ? u : other, log(length(o.xz) / R0) / WIDE);
        vec3 ground = texture(uGround, at).rgb, slope = texture(uSlope, at).rgb, N = vec3(slope.x * 2. - 1., 0., slope.y * 2. - 1.);
        N.y = sqrt(max(.03, 1. - dot(N, N)));
        // Bushes and stones too small for a satellite.
        float near = smoothstep(900., 150., far), one = noise(vP.xz * .42) - .5, two = noise(vP.xz * 1.7 + vP.y) - .5;
        ground *= 1. + near * (one * .8 + two * .7);
        N = normalize(N + near * .5 * vec3(two, 0., one));
        float free = smoothstep(-.02, .035, uSun.y / length(uSun.xz) - slope.z * .40);
        color = vec4(through(ground * daylight(N, free), vP, far, d), 1.);
      }`, {}, maps)), -7);
    this.rocks.layers.enable(1);

    // Every tree is two triangles that turn to the camera, with one of four photographs of a real model on them.
    const spots = new Float32Array(trees.n * 4), from = new Int16Array(trees.data.buffer);
    for (let i = 0; i < trees.n; i++) { spots[i * 4] = from[i * 4] / 24; spots[i * 4 + 1] = from[i * 4 + 1] / 80; spots[i * 4 + 2] = from[i * 4 + 2] / 24 - 55; spots[i * 4 + 3] = from[i * 4 + 3] / 32000; }
    this.wood = act.show(new Mesh(instanced(new PlaneGeometry(1, 1), trees.n, { aSpot: [spots, 4] }), act.material(/* glsl */ `
      ${HELP}
      in vec4 aSpot;
      out vec3 vP, vSide, vTo;
      out vec2 vUv;
      out float vAge;
      void main() {
        float s = aSpot.w, tall = mix(4.6, 9.4, s * s * .7 + .3 * fract(s * 37.)), wide = tall * mix(.36, .56, fract(s * 91.)), way = fract(s * 53.) < .5 ? -1. : 1.;
        vTo = normalize(vec3(cameraPosition.x - aSpot.x, 0., cameraPosition.z - aSpot.z));
        vSide = vec3(vTo.z, 0., -vTo.x);
        vP = aSpot.xyz + vSide * position.x * wide + vec3(0., (position.y + .5) * tall - tall * .10, 0.);
        vP.x += sin(uTime * .7 + aSpot.x) * .012 * tall * pow(position.y + .5, 2.);
        vUv = vec2((floor(fract(s * 17.) * 4.) + .5 + position.x * way * .99) * .25, position.y + .5);
        vSide *= way;
        vAge = fract(s * 71.);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`, /* glsl */ `
      ${HELP}
      uniform vec3 cameraPosition;
      ${AIR} ${LAND}
      uniform sampler2D uPine, uPineSlope;
      in vec3 vP, vSide, vTo;
      in vec2 vUv;
      in float vAge;
      out vec4 color;
      void main() {
        if (vP.y < 0.) discard;
        vec2 size = fwidth(vUv) * vec2(1024., 512.);
        float fine = max(0., log2(max(size.x, size.y)));
        vec4 t = texture(uPine, vUv);
        float a = t.a * (1. + fine * .28), cover = clamp((a - .5) / max(fwidth(a), .08) + .5, 0., 1.);
        if (cover < .04) discard;
        vec3 n = texture(uPineSlope, vUv).rgb * 2. - 1., N = normalize(vSide * n.x + vec3(0., n.y + .25, 0.) + vTo * n.z), to = vP - cameraPosition;
        vec3 c = t.rgb * mix(vec3(1.0, 1.15, .95), vec3(1.7, 1.55, 1.0), vAge * vAge) * daylight(N, smoothstep(0., .10, uSun.y));
        color = vec4(through(c, vP, length(to), normalize(to)), cover);
      }`, { alphaToCoverage: true }, { ...maps, uPine: { value: stock.textures["pine-c"] }, uPineSlope: { value: stock.textures["pine-n"] } })), -6);
  }

  /** The nine thousand brightest stars of the photographed night, each a point of its own. */
  stars() {
    const { act, stock } = this, from = new DataView(stock.stars), n = from.byteLength / 10, at = new Float32Array(n * 3), star = new Uint8Array(n * 4), g = new BufferGeometry();
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { if (k < 3) at[i * 3 + k] = from.getInt16(i * 10 + k * 2, true) / 32767; star[i * 4 + k] = from.getUint8(i * 10 + 6 + k); }
    g.setAttribute("position", new BufferAttribute(at, 3));
    g.setAttribute("aStar", new BufferAttribute(star, 4, true));
    this.lights = act.show(new Points(g, act.material(/* glsl */ `
      ${HELP}
      uniform float uPixels;
      ${AIR}
      in vec4 aStar;
      out vec3 vC;
      void main() {
        vec3 d = normalize(position);
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.);
        gl_Position = vec4(p.xy, p.w * .999999, p.w);
        float b = aStar.x, n = fract(sin(dot(d, vec3(127.1, 311.7, 74.7))) * 4375.85), size = uPixels * mix(.0016, .0062, b * b);
        gl_PointSize = max(size, 2.);
        vC = mix(vec3(1.), aStar.yzw, .8) * (.25 + 3.2 * b * b) * min(1., size * size / 4.) * (.78 + .22 * sin(uTime * (.9 + 2.6 * n) + n * 90.));
        vC *= uHeaven.x * smoothstep(.012, .17, d.y) * shown(farIn(d));
      }`, /* glsl */ `
      precision highp float;
      in vec3 vC;
      out vec4 color;
      void main() {
        float r = length(gl_PointCoord * 2. - 1.);
        color = vec4(vC * (exp(-r * r * 7.) + .10 * max(0., 1. - r)), 0.);
      }`, { ...INK, depthTest: true })), -5);
  }

  /** Mixes two times of day. */
  mood(a, b, k) {
    const u = this.uniforms, A = MOODS[a], B = MOODS[b], { stock, means } = this, [first, ...left] = A.sky, [second, ...right] = B.sky;
    for (const [key, name] of [["low", "uLow"], ["glow", "uGlow"], ["rock", "uRock"], ["heaven", "uHeaven"]]) u[name].value.fromArray(A[key].map((v, i) => mix(v, B[key][i], k)));
    u.uSkyA.value = stock.textures[`sky-${first}`]; u.uSkyB.value = stock.textures[`sky-${second}`];
    u.uTintA.value.set(...left, means[first].fine); u.uTintB.value.set(...right, means[second].fine);
    u.uBlend.value = k;
    for (const [key, name, low] of [["zenith", "uZenith", 0], ["mid", "uMid", 0.1], ["horizon", "uHorizon", 0.8]]) u[name].value.fromArray(left.map((v, i) => mix(v * means[first][key][i], right[i] * means[second][key][i], k))).addScaledVector(u.uLow.value, low);
    const az = mix(A.sun[0], B.sun[0], k), el = (mix(A.sun[1], B.sun[1], k) * Math.PI) / 180;
    u.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const day = mix(A.sun[2], B.sun[2], k) * smooth(-1, 2, (el * 180) / Math.PI);
    u.uDawn.value.set(1.35 * day, 0.80 * day, 0.40 * day);
  }

  /** Someone touches the lake: rings run outwards. */
  drop(x, z, strength = 1) {
    this.next = ((this.next ?? -1) + 1) % 6;
    this.uniforms.uDrops.value[this.next].set(x, z, this.act.uniforms.uTime.value, strength);
  }

  size(w, h) { this.target.setSize(Math.max(4, Math.round(w * 0.5)), Math.max(4, Math.round(h * 0.5))); }

  /** Draws what the lake sees. */
  mirror(renderer, scene, camera) {
    const u = this.uniforms, v = this.camera, { act, plane, clip, q } = this, m = v.projectionMatrix;
    const turn = camera.getWorldDirection(new Vector3());
    v.position.set(camera.position.x, -camera.position.y, camera.position.z);
    v.up.set(0, 1, 0);
    v.lookAt(v.position.x + turn.x, v.position.y - turn.y, v.position.z + turn.z);
    v.updateMatrixWorld();
    m.copy(camera.projectionMatrix);
    m.elements[0] /= this.wide;
    m.elements[5] /= this.wide;
    u.uToReflection.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(m).multiply(v.matrixWorldInverse);
    // Nothing below the surface may be in that picture: its near side lies on the water.
    plane.setFromNormalAndCoplanarPoint(new Vector3(0, 1, 0), new Vector3()).applyMatrix4(v.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set((Math.sign(clip.x) + m.elements[8]) / m.elements[0], (Math.sign(clip.y) + m.elements[9]) / m.elements[5], -1, (1 + m.elements[10]) / m.elements[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    m.elements[2] = clip.x; m.elements[6] = clip.y; m.elements[10] = clip.z + 1; m.elements[14] = clip.w;
    v.projectionMatrixInverse.copy(m).invert();
    const pixels = act.uniforms.uPixels.value, before = renderer.getRenderTarget();
    act.uniforms.uPixels.value = (pixels * 0.5) / this.wide;
    u.uBelow.value = 1;
    u.uReflection.value = null;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, v);
    renderer.setRenderTarget(before);
    u.uReflection.value = this.target.texture;
    u.uBelow.value = 0;
    act.uniforms.uPixels.value = pixels;
  }

  /** Looks around from where the camera is, one side at a time (all six at once with `all`). */
  look(renderer, scene, camera, all = false) {
    const u = this.uniforms, { round } = this, target = round.renderTarget, before = renderer.getRenderTarget();
    if (round.coordinateSystem !== renderer.coordinateSystem) { round.coordinateSystem = renderer.coordinateSystem; round.updateCoordinateSystem(); }
    round.position.set(camera.position.x, Math.max(1.5, camera.position.y), camera.position.z);
    round.updateMatrixWorld();
    u.uBelow.value = 2;
    u.uAround.value = null;
    for (let i = 0; i < (all ? 6 : 1); i++) {
      target.texture.generateMipmaps = all ? i === 5 : true;
      renderer.setRenderTarget(target, this.face);
      renderer.clear();
      renderer.render(scene, round.children[this.face]);
      this.face = (this.face + 1) % 6;
    }
    renderer.setRenderTarget(before);
    u.uAround.value = target.texture;
    u.uBelow.value = 0;
  }

  /** This place at another hour, as a picture `w` by `h`: for the mirrors. */
  postcard(renderer, scene, w, h, { mood, from, to, fov }) {
    const drawn = new WebGLRenderTarget(w, h, { type: HalfFloatType, samples: 4 }), camera = new PerspectiveCamera(fov, w / h, 0.5, 9000), before = renderer.getRenderTarget();
    camera.position.set(...from);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    this.mood(mood, mood, 0);
    this.mirror(renderer, scene, camera);
    renderer.setRenderTarget(drawn);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    // Kept without what was only needed to draw it.
    const picture = bake(renderer, w, h, "uniform sampler2D uFrom; vec4 paint(vec2 uv) { return texture(uFrom, uv); }", { mips: true, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping, uniforms: { uFrom: { value: drawn.texture } } });
    drawn.dispose();
    this.act.trash.push(picture);
    return picture.texture;
  }

  dispose() { this.ripples.dispose(); this.target.dispose(); this.round.renderTarget.dispose(); }
}
