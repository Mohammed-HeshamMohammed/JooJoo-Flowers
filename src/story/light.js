// One small golden light goes through the whole film: it is the first thing in the dark, it leads from place to place, and it ends as the sunrise.
import { Mesh, PlaneGeometry, Vector3 } from "three";
import { HELP, INK, random, shotAt, smooth } from "../kit.js";
import { LANTERN, FIRST, JAR, MEMORIES } from "./places.js";
import { END, when } from "./words.js";

const FLAME = [LANTERN[0], LANTERN[1] - 0.035, LANTERN[2] + 0.09];
/** When the light opens and shows where we are. */
export const OPENS = when("light", "end", -13.4);

/** A soft round glow that always faces the camera. `rays`: how much of a star it is. */
export function glow(act, { rays = 0, order = 6 } = {}) {
  const at = { value: new Vector3() }, tint = { value: new Vector3() }, size = { value: 1 }, star = { value: rays };
  const mesh = act.show(new Mesh(new PlaneGeometry(2, 2), act.material(/* glsl */ `
    uniform vec3 uAt;
    uniform float uSize;
    out vec2 vAt;
    void main() {
      vAt = position.xy;
      vec4 m = viewMatrix * vec4(uAt, 1.);
      m.xy += position.xy * uSize;
      gl_Position = projectionMatrix * m;
    }`, /* glsl */ `
    ${HELP}
    uniform vec3 uTint;
    uniform float uStar;
    in vec2 vAt;
    out vec4 color;
    void main() {
      float r = length(vAt), a = atan(vAt.y, vAt.x), out_ = smoothstep(1., .55, r);
      float k = .0085 / (r * r * 8. + .0050) * out_ * .55 + exp(-r * r * 8.) * .16 * out_;
      float beam = pow(abs(cos(a * 2. + .3)), 60.) + .6 * pow(abs(cos(a * 3. - .5 + uTime * .05)), 40.);
      k += uStar * beam * .050 * pow(max(0., 1. - r), 2.) / (r * 3. + .10);
      color = vec4(uTint * k, 0.);
    }`, { ...INK, depthTest: true }, { uAt: at, uTint: tint, uSize: size, uStar: star })), order);
  return { mesh, at: at.value, tint: tint.value, size, star, set(x, y, z, r, colour, power) { at.value.set(x, y, z); size.value = r; tint.value.fromArray(colour).multiplyScalar(power); mesh.visible = power > 0.001; } };
}

export function light(film) {
  const { act, world } = film, rnd = random(5);
  // Where it goes: second, x, y, z, how bright.
  const path = [
    [0, ...FIRST, 0], [2.2, ...FIRST, 0], [5, ...FIRST, 1], [OPENS, ...FIRST, 1.15], [OPENS + 5, 0.2, 2.2, 4, 0.6],
    [when("mirrors", 1), 0.9, 2.5, 1.5, 0.45], [when("mirrors", 2, 2), -1.5, 1.7, 0.6, 0.45], [when("mirrors", 4), 1.3, 3.2, -0.6, 0.6], [when("mirrors", 5), 0.1, 2.55, -1.6, 1], [when("mirrors", "end", -1.5), 0, 2.5, -5, 0.9],
    // It goes from memory to memory and wakes each one.
    [when("moments", 0, 1), 0, 2.6, -8.5, 0.6], ...MEMORIES.flatMap(({ p: [x, y, z], in: a, out: b }, i) => { const s = Math.sign(x); return [[a - 0.8, x - s * 1.02, y + 0.42, z + 0.95, 0.36], [b, x - s * 0.98, y + (i % 2 ? 0.80 : 0.55), z + 0.75, 0.42]]; }),
    [when("moments", "end"), 0, 2.5, -48, 0.7], [when("jar", 1, -1.6), ...JAR, 0.7], [when("jar", 1, -0.8), ...JAR, 0.62], [when("jar", 2), ...JAR, 0.30], [when("jar", "end", -3.4), ...JAR, 0.34], [when("jar", "end"), ...JAR, 1],
  ];
  const later = [
    [when("jar", "end"), 0.4, 5.4, -100.2, 0], [when("tree", 5), 0.4, 5.4, -100.2, 0], [when("tree", 6), 1.2, 4.6, -96, 0.5], [when("tree", "end", 1), 0.8, 2.6, -86, 0.5],
    // Into the lantern, for as long as the night lasts; then up, to where the sun will be.
    [when("chairs", 1, 2), 0.05, 1.5, -78.6, 0.5], [when("chairs", 2, 1), ...FLAME, 0.24], [when("chairs", 2, 1.8), ...FLAME, 0.24], [when("sunrise", 0, 0.7), ...FLAME, 0.24], [when("sunrise", 0, 1.5), ...FLAME, 0.24], [when("sunrise", 1), 0.4, 2.7, -84, 0.45], [when("sunrise", 2, 2), 2.6, 7, -118, 0.45], [when("sunrise", 3), 7, 9, -160, 0], [END + 1, 7, 9, -160, 0],
  ];
  const cut = when("jar", "end");
  const at = T => shotAt(T < cut ? path : later, T);

  // ---- the light itself ----
  const core = glow(act, { rays: 1, order: 8 }), halo = glow(act, { order: 7 });
  const GOLD = [1, 0.60, 0.23], WARM = [1, 0.46, 0.13];

  // ---- a trail of sparks behind it ----
  const TRAIL = 26, STEP = 0.17, line = { value: Array.from({ length: TRAIL }, () => new Vector3()) }, bright = { value: 0 };
  const sparks = Array.from({ length: 260 }, () => [rnd() ** 1.4, rnd() * 6.283, rnd(), rnd()]).flat();
  const trail = act.points(sparks, /* glsl */ `
    uniform vec3 uLine[${TRAIL}];
    uniform float uBright;
    void place(out vec3 P, out vec3 C, out float S) {
      float age = fract(aA.x + uTime * (.05 + .05 * aA.z)), f = age * ${(TRAIL - 1).toFixed(1)}, s = aA.w;
      int i = int(f);
      P = mix(uLine[i], uLine[min(i + 1, ${TRAIL - 1})], fract(f));
      P += (.05 + .55 * age) * vec3(sin(aA.y + uTime * (.3 + s)), cos(aA.y * 2.1 + uTime * (.4 + .5 * s)) - .25 * age, sin(aA.y * 3.3 - uTime * .37)) * (.3 + s);
      C = mix(vec3(2.2, 1.25, .48), vec3(1.0, .42, .12), age) * uBright * pow(1. - age, 1.6) * smoothstep(0., .04, age) * (.55 + .45 * sin(uTime * (2. + 4. * s) + s * 90.));
      S = .012 + .030 * s * s;
    }`, { uniforms: { uLine: line, uBright: bright }, order: 8 });

  // ---- the first dark: specks that drift around the light, and are carried outwards when it opens ----
  const swarm = Array.from({ length: 900 }, () => { const u = rnd() * 2 - 1, r = 0.35 + 11 * rnd() ** 1.7; return [rnd() * 6.283, u, r, rnd()]; }).flat();
  const cloud = act.points(swarm, /* glsl */ `
    uniform vec2 uWhen;
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w, r = aA.z, open = max(0., uT - uWhen.y + r * .05);
      float a = aA.x + uTime * .055 / (.4 + r * .16) + open * .12;
      r += open * open * (.25 + .5 * s) + open * .7;
      float c = sqrt(max(0., 1. - aA.y * aA.y));
      P = vec3(${FIRST.map(v => v.toFixed(2)).join(", ")}) + r * vec3(cos(a) * c, aA.y * .55, sin(a) * c);
      P.y += .25 * sin(uTime * .23 + s * 60.);
      if (P.y < .1) P.y = .1 + (.1 - P.y) * .4;
      float lit = 1. / (1. + aA.z * aA.z * .10) + .5 * smoothstep(0., .8, open) * exp(-open * .5);
      C = vec3(3.2, 1.75, .70) * lit * smoothstep(2.5, 6.5, uT) * exp(-open * .22) * (.45 + .55 * sin(uTime * (.5 + 1.6 * s) + s * 90.));
      S = .026 + .066 * s * s * s;
    }`, { uniforms: { uWhen: { value: [0, OPENS] } }, order: 7 });

  // ---- dust in the air, wherever the camera is ----
  const tint = { value: new Vector3() };
  const box = [17, 8, 17], dust = Array.from({ length: 520 }, () => [rnd() * box[0], rnd() * box[1], rnd() * box[2], rnd()]).flat();
  act.points(dust, /* glsl */ `
    uniform vec3 uTint, uRay;
    uniform float uTouch;
    const vec3 BOX = vec3(${box.map(v => v.toFixed(1)).join(", ")});
    void place(out vec3 P, out vec3 C, out float S) {
      float s = aA.w;
      vec3 eye = vec3(cameraPosition.x, 0., cameraPosition.z);
      P = aA.xyz + vec3(uTime * (.05 + .06 * s) + .3 * sin(uTime * .21 + s * 70.), uTime * (.03 + .05 * s), .3 * cos(uTime * .17 + s * 41.));
      P.xz = mod(P.xz - eye.xz, BOX.xz) - BOX.xz * .5 + eye.xz;
      P.y = mod(P.y, BOX.y);
      vec3 to = P - cameraPosition;
      float far = length(to), beside = length(to - uRay * dot(to, uRay));
      C = uTint * (.25 + .75 * pow(.5 + .5 * sin(uTime * (.4 + .9 * s) + s * 90.), 2.)) * smoothstep(0., .7, P.y) * smoothstep(8., 5.5, P.y) * smoothstep(8.4, 6., far) * smoothstep(.5, 1.4, far);
      C *= 1. + 5. * uTouch * exp(-beside * beside * 5.);
      S = .010 + .022 * s * s;
    }`, { uniforms: { uTint: tint }, order: 7 });

  const GOLDEN = [1.5, 0.85, 0.36];
  return {
    at,
    frame(T) {
      let [, x, y, z, power] = at(T);
      // Right in front of the camera it would only dazzle.
      const near = T < OPENS + 6 ? 1 : 0.25 + 0.75 * smooth(0.6, 4, Math.hypot(x - film.camera.position.x, y - film.camera.position.y, z - film.camera.position.z));
      power *= near;
      const opening = T - OPENS, breath = 1 + 0.06 * Math.sin(act.uniforms.uTime.value * 1.3);
      // It opens: a wave of light runs over the lake and up the sky.
      const burst = smooth(-0.6, 1.5, opening) * (1 - smooth(1.7, 6.5, opening));
      core.set(x, y, z, (1.05 + 2.2 * burst) * breath * (0.6 + 0.5 * power), GOLD, power * (3.4 + 3.2 * burst));
      halo.set(x, y, z, 3 * (0.6 + 0.6 * power) + 11 * burst, WARM, power * 0.55 * breath + 0.75 * burst);
      core.star.value = T < OPENS + 6 ? 1 : 0.45;
      world.uniforms.uReveal.value.set(...FIRST, opening < 0 ? 0 : opening > 9 ? 1e4 : 1.5 * opening + 2.4 * opening ** 2.75);
      world.uniforms.uLamp.value[0].set(x, y, z, power + burst * 3);
      world.uniforms.uLampTint.value[0].fromArray(GOLD).multiplyScalar(1.25);
      film.lamp(0, x, y, z, 0.12, GOLD, power * 3.2 + burst * 8);
      bright.value = T < when("mirrors", 0, -4) ? 0 : power * 1.2;
      trail.visible = bright.value > 0;
      if (trail.visible) line.value.forEach((v, i) => { const p = at(Math.max(when("mirrors", 0, -8), T - i * STEP)); v.set(p[1], p[2], p[3]); });
      cloud.visible = T < OPENS + 16;
      const day = smooth(when("sunrise", 0, 2), when("sunrise", 3), T), veil = smooth(OPENS + 2, OPENS + 6, T);
      tint.value.fromArray(GOLDEN).multiplyScalar(veil * (0.16 + 0.14 * smooth(when("mirrors", 5), when("moments"), T) + 0.75 * day));
    },
  };
}
