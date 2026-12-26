// How the real things are drawn: one shader with the physics of light on rough and smooth, dull and metallic surfaces. Each of them shines with
// what stands around it - the sky and the mountains of that moment - and is lit by the sun or the moon, and by the small lights close by.
import { BufferAttribute, DoubleSide, FrontSide, GLSL3, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, OrthographicCamera, RawShaderMaterial, RedFormat, Vector3, Vector4, WebGLRenderTarget } from "three";
import { HELP, NOISE } from "../kit.js";
import { AIR } from "./world.js";

/** Lights close by: the golden light, the tree, the lantern. */
export const NEAR = 3;
export const LIGHT = /* glsl */ `
  #ifndef DITHER
  #define DITHER gl_FragCoord.xy
  #endif
  uniform samplerCube uAround;
  uniform vec4 uNear[${NEAR}];       // where, and how large
  uniform vec3 uNearTint[${NEAR}];
  uniform sampler2D uShade;
  uniform mat4 uToShade;
  uniform vec4 uShadeOn;   // for the moon, for the sun, how wide a step is
  /** What is in direction d. rough: 0 a mirror, 1 dull. */
  vec3 around(vec3 d, float rough) { return textureLod(uAround, d, 7.4 * rough * (1.7 - .7 * rough)).rgb; }
  /** How much of the sun or the moon gets here: 1 where nothing is in its way. */
  float reached(vec3 P, vec3 N) {
    vec4 s = uToShade * vec4(P + N * .012, 1.);
    if (any(greaterThan(abs(s.xyz - .5), vec3(.495)))) return 1.;
    float l = 0.;
    for (int i = 0; i < 8; i++) { float a = float(i) * 2.39996 + hash(dot(DITHER, vec2(.0717, .3217))) * 6.283, r = sqrt((float(i) + .5) / 8.) * uShadeOn.z; l += step(s.z - .0016, textureLod(uShade, s.xy + r * vec2(cos(a), sin(a)), 0.).r); }
    vec2 edge = smoothstep(.5, .42, abs(s.xy - .5));
    return mix(1., l / 8., edge.x * edge.y);
  }
  vec3 beam(vec3 L, vec3 tint, vec3 dull, vec3 F0, float a, vec3 N, vec3 V, float nv, float thin) {
    float nl = dot(N, L), l = max(nl, 0.), a2 = a * a;
    vec3 H = normalize(L + V);
    float nh = max(dot(N, H), 0.), d = nh * nh * (a2 - 1.) + 1., g = .5 / (l * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(l * l * (1. - a2) + a2) + 1e-4);
    vec3 F = (F0 + (1. - F0) * pow(1. - max(dot(V, H), 0.), 5.)) * max(.12, 1. - .9 * thin);   // leaves and petals do not shine like something hard
    return tint * (l * (dull + min(a2 / (d * d) * g, 60.) * F) + dull * thin * (max(-nl, 0.) * .85 + .10));
  }
  /** What reaches the eye. c: colour, r: how rough, m: how metallic, ao: how openly it lies, thin: how much light comes through from behind. */
  vec3 surface(vec3 c, float r, float m, vec3 N, vec3 P, float ao, float thin) {
    vec3 V = normalize(cameraPosition - P), F0 = mix(vec3(.04), c, m), dull = c * (1. - m);
    r = clamp(r, .03, 1.);
    float nv = max(abs(dot(N, V)), 1e-3), a = r * r;
    vec4 k = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04);
    vec2 ab = vec2(-1.04, 1.04) * (min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y) + k.zw;
    vec3 o = dull * mix(textureLod(uAround, N, 7.).rgb, textureLod(uAround, -N, 7.).rgb, thin * .35) * ao;
    o += around(reflect(-V, N), r) * (F0 * ab.x + ab.y) * max(.3, 1. - .6 * thin) * clamp(pow(nv + ao, exp2(-16. * r - 1.)) - 1. + ao, 0., 1.);
    float light = reached(P, N);
    if (uDawn.r > .001) o += beam(normalize(vec3(uSun.x, max(uSun.y, .02) + .05, uSun.z)), uDawn * 1.9 * mix(1., light, uShadeOn.y), dull, F0, a, N, V, nv, thin);
    o += beam(${"normalize(vec3(-.62, .55, .42))"}, uRock * 1.7 * mix(1., light, uShadeOn.x), dull, F0, a, N, V, nv, thin);
    for (int i = 0; i < ${NEAR}; i++) {
      if (uNearTint[i].r <= 0.) continue;
      vec3 L = uNear[i].xyz - P;
      float far = dot(L, L), size = uNear[i].w;
      o += beam(L / sqrt(far), uNearTint[i] / (far + size * size), dull, F0, max(a, min(.5, size / sqrt(far + .01) * .5)), N, V, nv, thin) * mix(ao, 1., .5);
    }
    return o;
  }
  /** For leaves and grass, reckoned at their corners: what falls on the side one sees, and what falls on the other and comes through. */
  void lightOn(vec3 P, vec3 N, float ao, out vec3 front, out vec3 through) {
    front = textureLod(uAround, N, 7.).rgb * ao; through = textureLod(uAround, -N, 7.).rgb * ao;
    float light = reached(P, vec3(0., 1., 0.));
    vec3 L = normalize(vec3(uSun.x, max(uSun.y, .02) + .05, uSun.z)), t = uDawn * 1.9 * mix(1., light, uShadeOn.y);
    front += t * max(dot(N, L), 0.); through += t * max(-dot(N, L), 0.);
    L = normalize(vec3(-.62, .55, .42)); t = uRock * 1.7 * mix(1., light, uShadeOn.x);
    front += t * max(dot(N, L), 0.); through += t * max(-dot(N, L), 0.);
    for (int i = 0; i < 3; i++) {
      if (uNearTint[i].r <= 0.) continue;
      L = uNear[i].xyz - P;
      float far = dot(L, L);
      t = uNearTint[i] / (far + uNear[i].w * uNear[i].w) * mix(ao, 1., .4); L /= sqrt(far);
      front += t * max(dot(N, L), 0.); through += t * max(-dot(N, L), 0.);
    }
  }
  /** Things far off fade into the air; at the beginning nothing is there before the light has reached it. */
  vec3 inAir(vec3 c, vec3 P) {
    vec3 to = P - cameraPosition;
    float far = length(to);
    return mix(c, haze(to / far), 1. - exp(-max(0., far - 6.) * uHeaven.w * .55));
  }
`;

const IN = "in vec4 position, normal, ink; in vec2 uv; uniform mat4 projectionMatrix, viewMatrix, modelMatrix; uniform vec3 cameraPosition;\n";
const OUT = "vec4 vInk; vec3 vP, vN, vAt; vec2 vUv; float vMetal; float vPiece;";
const STAND = "void place(inout vec3 p, inout vec3 n) { p = (modelMatrix * vec4(p, 1.)).xyz; n = mat3(modelMatrix) * n; }";

/** A shape made here instead of a model: `ink` its colour (sRGB, 0 to 1), how rough and how metallic it is. */
export function made(geometry, { ink = [1, 1, 1], rough = 0.5, metal = 0 } = {}) {
  const n = geometry.attributes.position.count, wide = (from, w) => { const to = new Float32Array(n * 4); for (let i = 0; i < n; i++) { to.set(from.array.subarray(i * 3, i * 3 + 3), i * 4); to[i * 4 + 3] = w; } return new BufferAttribute(to, 4); };
  geometry.setAttribute("position", wide(geometry.attributes.position, 0));
  geometry.setAttribute("normal", wide(geometry.attributes.normal, metal));
  geometry.setAttribute("ink", new BufferAttribute(new Float32Array(Array.from({ length: n }, () => [...ink, rough]).flat()), 4));
  if (!geometry.attributes.uv) geometry.setAttribute("uv", new BufferAttribute(new Float32Array(n * 2), 2));
  return { geometry, at: [0, 0, 0], size: 1, uv: [0, 0, 1, 1] };
}

/**
 * Puts a model - its name, or a shape from made() - into the film and returns its mesh, which can be moved like any other.
 * place: GLSL, void place(inout vec3 p, inout vec3 n), from the model's own space into the world; it can use piece() and what `each` declares.
 * look: GLSL, void look(inout Look s), to change what the surface is like, with what `seen` declares. many: { attribute: [array, numbers] } for many of them at once.
 */
export function thing(film, model, { place = STAND, each = "", seen = "", look = "void look(inout Look s) {}", uniforms = {}, many = null, count = 1, order = 0, cut = false, thin = 0, both = false, options = {}, shade = false, colour = model } = {}) {
  const { act, stock } = film, shape = model.geometry ? model : stock.shape(model), textured = stock.textures[`${colour}-c`] ?? null, detail = stock.textures[`${colour}-d`] ?? null;
  let g = shape.geometry;
  if (many) {
    g = new InstancedBufferGeometry();
    g.index = shape.geometry.index;
    for (const [key, value] of Object.entries(shape.geometry.attributes)) g.setAttribute(key, value);
    for (const [key, [data, n]] of Object.entries(many)) g.setAttribute(key, new InstancedBufferAttribute(data instanceof Float32Array ? data : new Float32Array(data), n));
    g.instanceCount = count;
  }
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, side: both || cut ? DoubleSide : FrontSide, alphaToCoverage: cut, ...options,
    uniforms: { ...act.uniforms, uAt: { value: new Vector4(...shape.at, shape.size) }, uUv: { value: new Vector4(...shape.uv) }, uColour: { value: textured }, uDetail: { value: detail }, ...uniforms },
    vertexShader: `${IN} ${HELP} ${NOISE} out ${OUT.replace(/; /g, "; out ")}
      uniform vec4 uAt, uUv;
      ${each}
      float piece() { return position.w * 65535.; }
      ${place}
      void main() {
        vec3 p = uAt.xyz + position.xyz * uAt.w, n = normalize(normal.xyz);
        vInk = ink; vAt = p; vMetal = normal.w; vPiece = piece(); vUv = uUv.xy + uv * uUv.zw;
        place(p, n);
        vP = p; vN = n;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `${HELP} ${NOISE} uniform vec3 cameraPosition; ${AIR} ${LIGHT} in ${OUT.replace(/; /g, "; in ")}
      uniform sampler2D uColour, uDetail;
      uniform float uBelow;
      out vec4 color;
      struct Look { vec3 colour; float rough, metal, thin, ao; vec3 N, glow; };
      ${seen}
      ${look}
      void main() {
        Look s;
        vec4 t = ${textured ? "texture(uColour, vUv)" : "vec4(1.)"};
        ${cut ? "float cover = clamp((t.a * (1. + .25 * max(0., log2(max(fwidth(vUv.x), fwidth(vUv.y)) * float(textureSize(uColour, 0).x)))) - .5) / max(fwidth(t.a), .06) + .5, 0., 1.); if (cover < .06) discard;" : "float cover = 1.;"}
        if (vP.y < 0.) discard;   // under water
        if (uBelow > 2.5) { color = vec4(gl_FragCoord.z, 0., 0., 1.); return; }
        s.colour = t.rgb * vInk.rgb * vInk.rgb; s.rough = vInk.a; s.metal = vMetal; s.thin = ${thin.toFixed(3)}; s.ao = 1.; s.glow = vec3(0.);
        s.N = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
        ${detail ? `vec3 d = texture(uDetail, vUv).rgb;
        s.rough *= d.b;
        vec2 slope = d.rg * 2. - 1.004;
        vec3 gx = dFdx(vP), gy = dFdy(vP);
        vec2 ux = dFdx(vUv), uy = dFdy(vUv);
        vec3 X = cross(gy, s.N), Y = cross(s.N, gx), T = X * ux.x + Y * uy.x, B = X * ux.y + Y * uy.y;
        float big = max(dot(T, T), dot(B, B));
        if (big > 0.) s.N = normalize(s.N * sqrt(max(.05, 1. - dot(slope, slope))) + (T * slope.x - B * slope.y) * inversesqrt(big));` : ""}
        look(s);
        vec3 c = surface(s.colour, s.rough, s.metal, s.N, vP, s.ao, s.thin) + s.glow;
        color = vec4(inAir(c, vP) * shown(distance(vP, uReveal.xyz)), cover);
      }`,
  });
  const mesh = act.show(new Mesh(g, material), order);
  if (shade) mesh.layers.enable(2);
  return mesh;
}

/** The shadows of the moon or the sun around one place. */
export class Shade {
  constructor(film, centre, wide) {
    this.film = film; this.centre = new Vector3(...centre); this.wide = wide;
    this.target = new WebGLRenderTarget(film.few < 1 ? 1024 : 1536, film.few < 1 ? 1024 : 1536, { type: HalfFloatType, format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter });
    this.camera = new OrthographicCamera(-wide, wide, wide * 0.62, -wide * 0.62, 0.1, wide * 4.2);
    this.camera.layers.set(2);
    film.act.uniforms.uShade.value = this.target.texture;
  }

  draw(sun) {
    const { film: { renderer, act, world: { uniforms: u } }, camera, target } = this, way = sun ? u.uSun.value.clone().setY(Math.max(u.uSun.value.y, 0.02) + 0.05).normalize() : new Vector3(-0.62, 0.55, 0.42).normalize();
    camera.position.copy(this.centre).addScaledVector(way, this.wide * 2);
    camera.lookAt(this.centre);
    camera.updateMatrixWorld();
    const before = renderer.getRenderTarget(), shade = act.uniforms.uShade.value;
    u.uBelow.value = 3;
    act.uniforms.uShade.value = null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(act.scene, camera);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(before);
    act.uniforms.uShade.value = shade;
    u.uBelow.value = 0;
    act.uniforms.uToShade.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    act.uniforms.uShadeOn.value.set(sun ? 0 : 1, sun ? 1 : 0, sun ? 0.0022 : 0.0014, 0);
  }

  off() { this.film.act.uniforms.uShadeOn.value.set(0, 0, 0.0016, 0); }
  dispose() { this.target.dispose(); }
}
