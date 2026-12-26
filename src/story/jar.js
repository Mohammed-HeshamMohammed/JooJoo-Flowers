// Beautifully imperfect: a white jar, broken once and whole again, floats over still water. The light inside shines through every crack.
import { BufferAttribute, BufferGeometry, LatheGeometry, Mesh, SphereGeometry, Vector2, Vector3 } from "three";
import { HELP, INK, instanced, NOISE, random, smooth } from "../kit.js";
import { JAR } from "./places.js";
import { LIGHT, made, thing } from "./real.js";
import { when } from "./words.js";
import { AIR, bake, NOISE3 } from "./world.js";

export function jar(film) {
  const { act, renderer, world } = film, rnd = random(9);
  const from = when("moments", "end", -3.4), to = when("jar", "end"), light = { value: 0 }, shown = { value: 0 };

  // The cracks, as a picture that goes round the jar: how far the next one is (r), fine lines in the glaze (g), the pieces (b).
  const cracks = bake(renderer, 1536, 768, /* glsl */ `
    ${NOISE3}
    vec3 point(vec3 i) { return i + .5 + (vec3(cell3(i + 3.1), cell3(i + 17.7), cell3(i + 41.3)) - .5) * .92; }
    /** Distance to the nearest border between cells, and the cell's number. */
    vec2 borders(vec3 p) {
      vec3 i = floor(p), near, own; float best = 9.;
      for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 c = i + vec3(x, y, z), q = point(c) - p; float d = dot(q, q); if (d < best) { best = d; near = q; own = c; } }
      float edge = 9.;
      for (int x = -2; x < 3; x++) for (int y = -2; y < 3; y++) for (int z = -2; z < 3; z++) { vec3 q = point(own + vec3(x, y, z)) - p, d = q - near; if (dot(d, d) > 1e-5) edge = min(edge, dot(.5 * (near + q), normalize(d))); }
      return vec2(edge, cell3(own + 7.));
    }
    vec4 paint(vec2 uv) {
      float a = uv.x * 6.283185, e = (uv.y - .5) * 3.14159;
      vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e));
      vec3 bent = d + (vec3(noise3(d * 5.), noise3(d * 5. + 9.), noise3(d * 5. + 21.)) - .5) * .17 + (vec3(noise3(d * 17.), noise3(d * 17. + 9.), noise3(d * 17. + 21.)) - .5) * .040;
      vec2 big = borders(bent * 1.28 + vec3(4.3, 1.7, 8.2)), small = borders(bent * 2.7 + 11.);
      // Smaller cracks only where it was hit.
      float hit = smoothstep(.20, .85, dot(d, normalize(vec3(-.25, .22, .95))) + (noise3(d * 3.) - .5) * .5);
      float wide = .55 + 1.3 * noise3(d * 3.4 + 5.) * noise3(d * 3.4 + 5.) + .55 * hit;
      // Rounded at the bottom: the finest cracks are thinner than one point of this picture, and would come out as dots.
      float r = min(big.x / wide, length(vec2(small.x, .0080)) * .62 / max(.05, hit) + .0065);
      float glaze = min(borders(d * 9. + noise3(d * 12.) * .6).x, borders(d.zxy * 13. + 5.).x * 1.4);
      return vec4(r, glaze, fract(big.y * 7.13 + (hit > .4 ? small.y * 3.7 : 0.)), noise3(d * 8.) * .6 + noise3(d * 23.) * .4);
    }`);
  cracks.texture.anisotropy = 4;
  act.trash.push(cracks);

  // A moon jar: nearly round, a little lopsided.
  const profile = [];
  for (let i = 0; i <= 72; i++) { const e = -1.16 + (i / 72) * 2.24, r = 1.10 * Math.cos(e) ** 0.92; profile.push(new Vector2(r, Math.sin(e) * 1.03)); }
  profile.push(new Vector2(0.515, 0.965), new Vector2(0.505, 1.02), new Vector2(0.535, 1.085), new Vector2(0.525, 1.105), new Vector2(0.485, 1.09), new Vector2(0.46, 1.0), new Vector2(0.50, 0.90));
  profile.unshift(new Vector2(0.001, -0.93), new Vector2(0.36, -0.95), new Vector2(0.40, -1.045), new Vector2(0.455, -1.05), new Vector2(0.46, -0.965));
  const body = new LatheGeometry(profile, 144), PLACE = /* glsl */ `
    uniform float uThere;
    const vec3 JAR = vec3(${JAR.map(v => v.toFixed(2)).join(", ")});
    vec3 crooked(vec3 p) { p.x *= 1. + .022 * sin(p.y * 2.3 + 1.); p.z *= 1. - .018 * sin(p.y * 1.7); p.x += .020 * p.y * p.y; p.y += .012 * sin(atan(p.x, p.z) * 2. + 1.) * step(.9, p.y); return p; }
    mat2 slow() { return rot(uTime * .035 + .35); }
    vec3 float_(vec3 p) { p.xy = rot(.075 + .015 * sin(uTime * .37)) * p.xy; p.xz = slow() * p.xz; return JAR + p * (.25 + .75 * uThere) + vec3(0., .07 * sin(uTime * .45), 0.); }
    vec3 leaned(vec3 n) { n.xy = rot(.075) * n.xy; n.xz = slow() * n.xz; return n; }
  `, LOOK = /* glsl */ `
    uniform sampler2D uCracks;
    vec2 round_(vec3 p) { return vec2(atan(p.x, p.z) / 6.283185, asin(clamp(p.y / 1.10, -1., 1.)) / 3.14159 + .5); }
    /** The picture has a seam at the back, where its left and right side meet: there the slopes would be wrong. */
    vec4 look(vec3 p, float blur) { return textureLod(uCracks, round_(p), blur); }
  `, shared = { uThere: shown, uCracks: { value: cracks.texture }, uLight: light };
  const vessel = act.show(new Mesh(body, act.material(/* glsl */ `
    ${HELP} ${PLACE}
    out vec3 vAt, vN, vP, vWay;
    void main() {
      vAt = position; vN = leaned(normal); vP = float_(crooked(position));
      // The way the eye looks, as the jar sees it.
      vWay = vP - cameraPosition; vWay.xz = transpose(slow()) * vWay.xz; vWay.xy = transpose(rot(.075)) * vWay.xy;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
    }`, /* glsl */ `
    ${HELP} ${NOISE}
    uniform vec3 cameraPosition, uRay;
    uniform float uLight, uTouch, uThere;
    ${AIR} ${LIGHT} ${LOOK}
    in vec3 vAt, vN, vP, vWay;
    out vec4 color;
    const float WALL = .095;
    /** What is seen through a gap: the light in the middle of the jar, and the glow of the walls around it. */
    vec3 within(vec3 p, vec3 d, float warm) { float t = max(0., dot(-p, d)), r = length(p + d * t); return (vec3(1.10, .50, .15) * .55 + vec3(2.6, 1.55, .62) * (.10 / (r * r * 2.2 + .07))) * warm; }
    void main() {
      vec4 k = look(vAt, 0.);
      vec3 V = normalize(cameraPosition - vP), N = normalize(vN), to = vP - cameraPosition, d = normalize(vWay);
      float beside = length(to - uRay * dot(to, uRay)), warm = uLight * (1. + 1.1 * uTouch * exp(-beside * beside * 5.)) * (.92 + .08 * sin(uTime * .9 + vAt.y * 2.));
      float gap = .0115, fine = noise(vAt.xy * 60. + vAt.z * 47.);
      vec3 gx = dFdx(vP), gy = dFdy(vP), c = vec3(0.);
      vec2 kr = vec2(dFdx(k.r), dFdy(k.r));
      // How much of this pixel is gap: a crack finer than a pixel stays a line, and doesn't break into dots.
      float open_ = gl_FrontFacing ? clamp((gap - k.r) / max(length(kr), 1e-5) + .5, 0., 1.) : 0.;
      if (!gl_FrontFacing) {   // the inside, through the neck; at the very edge of the jar it is only a sliver, and dark
        c = (within(vAt, d, warm) * .55 + vec3(1.6, .80, .30) * warm * .55 * smoothstep(1.2, .2, vAt.y)) * smoothstep(.04, .22, abs(dot(N, V))) + around(-N, 1.) * .20;
      }
      if (open_ > 0.) {
        // A gap: the eye goes in between two broken edges, and either meets one of them or gets through.
        vec3 n = normalize(vec3(vAt.x, vAt.y * .9, vAt.z)), p = vAt;
        float deep = 0., hit = 0., into = max(.12, -dot(d, n));
        for (int i = 0; i < 12; i++) {
          p += d * (WALL / 12.) / into; deep += 1. / 12.;
          if (look(p, 0.).r > gap + .0035 * deep) { hit = 1.; break; }
        }
        vec3 clay = mix(vec3(.62, .52, .44), vec3(.80, .70, .60), noise(p.xy * 45. + p.z * 31.) * .7 + .3 * fine);
        vec3 wall = clay * (around(N, 1.) * (1. - deep) + vec3(2.1, .98, .32) * warm * (.10 + 1.35 * deep * deep));
        c = mix(within(p, d, warm), wall, hit) * open_;
      }
      if (gl_FrontFacing && open_ < 1.) {
        // Every piece sits a little differently, and is chipped where it broke.
        float id = k.b * 6.283;
        vec3 X = cross(gy, N), Y = cross(N, gx), G = X * kr.x + Y * kr.y;
        G = dot(G, G) > 0. ? normalize(G) * sign(dot(gx, X)) : vec3(0.);
        float chip = smoothstep(gap + .010 + .010 * fine, gap, k.r), lip = smoothstep(gap + .030, gap + .006, k.r);
        N = normalize(N + vec3(sin(id * 5.), sin(id * 9. + 2.), cos(id * 7.)) * .040 - G * (lip * .42 + chip * .5) + (vec3(noise(vAt.xy * 5. + 3.), noise(vAt.yz * 5.), noise(vAt.zx * 5. + 9.)) - .5) * .045);
        float craze = smoothstep(.022, .0, k.g), speck = smoothstep(.74, .80, noise(vAt.xy * 23. + vAt.z * 29.));
        vec3 clay = mix(vec3(.70, .70, .67), vec3(.84, .83, .78), k.a) * (.97 + .05 * sin(id * 3.));
        clay = mix(clay, clay * vec3(.60, .50, .40), craze * .30 + speck * .22);
        clay = mix(clay, vec3(.52, .42, .34) * (.8 + .4 * fine), chip);
        vec3 s = surface(clay, mix(.13 + .10 * k.a, .85, chip), 0., N, vP, 1. - .45 * lip, 0.);
        // Near a gap the clay is thin enough to let some of the light through.
        s += clay * vec3(1.35, .46, .11) * (exp(-max(0., k.r - gap) * 46.) * .62 + exp(-max(0., k.r - gap) * 9.) * .055) * warm;
        c += s * (1. - open_);
      }
      color = vec4(inAir(c, vP), 1.);
    }`, {}, shared)), 0);

  // The light in the air: what leaves through the gaps goes on in thin sheets, fainter and fainter.
  const beams = act.show(new Mesh(new SphereGeometry(1.95, 32, 22), act.material(/* glsl */ `
    ${HELP} ${PLACE}
    out vec3 vAt, vEye;
    vec3 back(vec3 P) { vec3 q = (P - JAR - vec3(0., .07 * sin(uTime * .45), 0.)) / (.25 + .75 * uThere); q.xz = transpose(slow()) * q.xz; q.xy = transpose(rot(.075 + .015 * sin(uTime * .37))) * q.xy; return q; }
    void main() { vAt = position; vEye = back(cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(float_(position), 1.); }`, /* glsl */ `
    ${HELP} ${LOOK}
    uniform float uLight, uThere;
    in vec3 vAt, vEye;
    out vec4 color;
    void main() {
      vec3 d = normalize(vAt - vEye);
      float b = dot(vEye, d), c = dot(vEye, vEye), out_ = b * b - c + 3.80, body = b * b - c + 1.17;
      if (out_ <= 0.) discard;
      float a = max(0., -b - sqrt(out_)), e = body > 0. ? -b - sqrt(body) : -b + sqrt(out_), step_ = (e - a) / 26., sum = 0.;
      float t = a + step_ * (.35 + .3 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))));
      for (int i = 0; i < 26; i++, t += step_) {
        vec3 p = vEye + d * t;
        float h = length(p) - 1.08;
        float r = look(p * (1.08 / (1.08 + h)), 0.).r;
        sum += smoothstep(.036 + .055 * h, .0, r) * exp(-h * 3.6) * smoothstep(.0, .10, h) * smoothstep(.86, .45, h);
      }
      color = vec4(vec3(1.25, .58, .17) * sum * step_ * uLight * uThere * .80, 0.);
    }`, { ...INK, side: 0 }, shared)), 5);

  // A few pieces that never found their place: glazed outside, bare clay where they broke.
  const fragment = seed => {
    const r = random(seed), n = 5 + Math.floor(r() * 3), at = [], uv = [], glazed = [], T = 0.16, rim = Array.from({ length: n }, (_, i) => { const a = ((i + 0.55 * (r() - 0.5)) / n) * 6.283, l = 0.62 + 0.5 * r(); return [Math.cos(a) * l * 1.25, Math.sin(a) * l]; });
    const edge = rim.flatMap((p, i) => { const q = rim[(i + 1) % n]; return Array.from({ length: 6 }, (_, k) => { const u = k / 6, j = (k ? 0.05 : 0) * (r() - 0.5); return [p[0] + (q[0] - p[0]) * u + j, p[1] + (q[1] - p[1]) * u + j]; }); }), bend = ([x, y], z) => new Vector3(x * (1 + z * 0.3), y * (1 + z * 0.3), z - 0.24 * (x * x + y * y)), put = (white, ...points) => points.forEach(p => { at.push(...p.toArray()); glazed.push(white); }), ring = k => edge.map(p => [p[0] * k, p[1] * k]);
    const steps = [0.001, 0.34, 0.67, 1].map(ring);
    for (const [z, white] of [[0, 1], [-T, 0]]) for (let s = 0; s < 3; s++) edge.forEach((_, i) => { const j = (i + 1) % edge.length, a = bend(steps[s][i], z), b = bend(steps[s][j], z), c = bend(steps[s + 1][j], z), d = bend(steps[s + 1][i], z); if (white) put(1, a, d, c, a, c, b); else put(0, a, c, d, a, b, c); });
    edge.forEach((p, i) => { const q = edge[(i + 1) % edge.length], a = bend(p, 0), b = bend(q, 0), c = bend(q, -T), d = bend(p, -T); put(0, a, d, c, a, c, b); });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
    g.computeVertexNormals();
    // The two faces are smooth.
    const nor = g.attributes.normal, faces = 2 * 3 * edge.length * 6, v = new Vector3();
    for (let i = 0; i < faces; i++) { const up = glazed[i] ? 1 : -1; v.set(0.48 * at[i * 3], 0.48 * at[i * 3 + 1], 1).normalize().multiplyScalar(up); nor.setXYZ(i, v.x, v.y, v.z); }
    g.setIndex(Array.from({ length: at.length / 3 }, (_, i) => i));
    const shape = made(g, { ink: [0.80, 0.72, 0.64], rough: 0.85 });
    glazed.forEach((white, i) => { if (white) shape.geometry.attributes.ink.setXYZW(i, 0.86, 0.86, 0.83, 0.16); });
    return shape;
  };
  const bits = [3, 8, 14].map(seed => { const list = Array.from({ length: 6 }, () => [[rnd() * 6.283, 1.6 + 1.2 * rnd(), (rnd() - 0.5) * 1.8, 0.07 + 0.13 * rnd() ** 1.5], [rnd(), rnd(), rnd(), rnd()]]); return thing(film, fragment(seed), { count: 6, many: { aA: [list.flatMap(c => c[0]), 4], aB: [list.flatMap(c => c[1]), 4] }, each: "in vec4 aA, aB; uniform float uThere;", uniforms: shared, place: /* glsl */ `
    void place(inout vec3 p, inout vec3 n) {
      float a = aA.x + uTime * (.030 + .03 * aB.x), t = uTime * (.10 + .13 * aB.y) + aB.z * 40.;
      p.z += .1; p.xy = rot(t) * p.xy; n.xy = rot(t) * n.xy; p.yz = rot(t * .7 + 1.) * p.yz; n.yz = rot(t * .7 + 1.) * n.yz;
      p = vec3(${JAR.map(v => v.toFixed(2)).join(", ")}) + vec3(sin(a) * aA.y, aA.z + .07 * sin(uTime * .4 + aB.x * 20.), cos(a) * aA.y) + p * aA.w * uThere;
    }` }); });

  // What came from the memories keeps circling the jar.
  const motes = Array.from({ length: 300 }, () => [rnd() * 6.283, 1.5 + 3.8 * rnd() ** 1.5, (rnd() - 0.5) * 3.4, rnd()]).flat();
  const ring = act.points(motes, /* glsl */ `
    uniform float uThere, uLight;
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, a = aA.x + uTime * .16 / (.5 + aA.y * .35);
      P = vec3(${JAR.join(", ")}) + vec3(sin(a) * aA.y, aA.z + .25 * sin(uTime * .3 + s * 60.) + .3 * sin(a * 2.), cos(a) * aA.y);
      C = mix(vec3(1.7, .92, .38), vec3(1., .72, 1.5), step(.75, fract(s * 37.))) * uThere * (.25 + .75 * pow(.5 + .5 * sin(uTime * (.5 + s) + s * 90.), 2.)) * smoothstep(.12, .5, P.y);
      S = .012 + .034 * pow(s, 4.);
    }`, { uniforms: shared, order: 6 });

  const all = [vessel, beams, ...bits, ring], round = (T, angle, far, up, drop) => { const a = (angle * Math.PI) / 180; return [T, JAR[0] + Math.sin(a) * far, JAR[1] + up, JAR[2] + Math.cos(a) * far, JAR[0], JAR[1] + drop, JAR[2]]; };
  return {
    id: "jar", from, to, still: when("jar", 3, 2),
    before: [
      round(when("jar", 1, -0.2), 24, 7.2, 0.05, -0.62), round(when("jar", 3), 9, 6.0, 0.30, -0.55), round(when("jar", 5), -13, 5.3, 0.10, -0.50),
      round(when("jar", 6, 3), -24, 5.0, -0.05, -0.46), round(when("jar", "end", -3.2), -26, 4.6, 0.0, -0.36), round(when("jar", "end", 0.3), -14, 1.25, 0.10, 0),
    ],
    glare: T => 0.30 + 0.5 * smooth(when("jar", "end", -3), when("jar", "end"), T),
    gold: T => smooth(when("jar", "end", -2.2), when("jar", "end", -0.1), T),
    show(on) { for (const o of all) o.visible = on; },
    frame(T) {
      shown.value = smooth(from, from + 4.4, T);
      light.value = shown.value * (0.40 + 0.22 * smooth(when("jar", 1), when("jar", 6), T) + 0.9 * smooth(when("jar", "end", -3.4), when("jar", "end", -0.6), T));
      world.uniforms.uLamp.value[1].set(...JAR, light.value * 0.45);
      world.uniforms.uLampTint.value[1].set(1, 0.55, 0.2);
      film.lamp(1, ...JAR, 0.5, [1, 0.52, 0.18], light.value * 4.5);
      if (T >= to - 0.05) world.uniforms.uLamp.value[1].w = 0;
    },
  };
}
