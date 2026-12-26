// How a rose is built, petal by petal, and how leaves are. The flower field and the bouquet share this.
import { PlaneGeometry } from "three";
import { HELP, instanced } from "./kit.js";

/** A sheet that a shader bends into a petal or a leaf: x from 0 to 1 along it, y from -1 to 1 across. */
export const patch = (along, across) => new PlaneGeometry(1, 2, along, across).translate(0.5, 0, 0);
/** Many copies of a shape. Each one in `list` has up to four rows of 4 numbers: aA, aB, aC and aD in the shader. */
export function copies(base, list) {
  const data = list[0].map(() => new Float32Array(list.length * 4));
  for (let i = 0; i < list.length; i++) for (let k = 0; k < data.length; k++) data[k].set(list[i][k], i * 4);
  return instanced(base, list.length, Object.fromEntries(data.map((numbers, k) => [`a${"ABCD"[k]}`, [numbers, 4]])));
}
export const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

export const SHAPE = /* glsl */ `
  /** Turns q so that its y axis points along F. */
  vec3 stand(vec3 F, vec3 q) { vec3 R = normalize(cross(F, vec3(.31, .2, .93))); return R * q.x + F * q.y + cross(R, F) * q.z; }
  /** Along a circular arc: from angle phi, turning by c over length len, after distance t. */
  vec2 arc(float phi, float c, float len, float t) { float k = (abs(c) < .002 ? .002 : c) / len; return vec2(cos(phi) - cos(phi + k * t), sin(phi + k * t) - sin(phi)) / k; }
`;
/** How far inside an outline a pixel is, as a soft edge. */
export const EDGE = /* glsl */ `
  float inside(float rim) { return clamp(rim / max(fwidth(rim), .0015) + .5, 0., 1.); }
`;
// Red, pink, white, peach, lilac: deep in the flower, and at the rim.
export const ROSES = /* glsl */ `
  const vec3 DEEP[5] = vec3[5](vec3(.30, .002, .012), vec3(.74, .10, .22), vec3(.80, .62, .40), vec3(.86, .24, .07), vec3(.40, .07, .32));
  const vec3 PALE[5] = vec3[5](vec3(.88, .025, .045), vec3(1., .50, .62), vec3(1., .94, .86), vec3(1., .66, .40), vec3(.86, .46, .84));
  float roseRim(float u) { return (.16 + .84 * pow(u, .7)) * sqrt(max(0., 1. - pow(u, 6.))) / .77; }
`;
const PETAL = /* glsl */ `
  /** A rose, about 3 wide. i: the petal's number from the middle; k: the same from 0 to 1; u along it, v across (-1 to 1). */
  vec3 onRose(float i, float k, float open, float u, float v) {
    float rest = max(0., (k - .55) / .45), L = mix(1.34, 1.74, pow(k, .8)), W = mix(.36, 1., pow(k, .65)), angle = i * 2.39996 + .3 * sin(i * 7.);
    vec3 shut = vec3(6. + 34. * k, -8. - 34. * k, -6. - 22. * k);
    vec3 wide = vec3(mix(4., 76., pow(k, 1.45)), -mix(5., 36., sin(3.14159 * pow(k, 1.2))) + 8. * rest, mix(4., 78., pow(k, .8)) + 26. * rest);
    vec3 turn = mix(shut, wide, open) * .0174533;
    float a = u * L, s = v * W, m = .6 * L, phi = turn.x + turn.y * min(a, m) / m;
    vec2 mid = arc(turn.x, turn.y, m, min(a, m));
    if (a > m) { mid += arc(phi, turn.z, L - m, a - m); phi += turn.z * (a - m) / (L - m); }
    float r = .03 + .13 * k + mid.x, bow = max(.03, mix(1., mix(1.05, .66, k), open) / max(r, .17)), w = clamp(s * bow, -3., 3.);
    vec3 er = vec3(cos(angle), 0., sin(angle)), side = vec3(-er.z, 0., er.x), in_ = -er * cos(phi) + vec3(0., sin(phi), 0.);
    float lift = (1. - cos(w)) / bow - .16 * (1. - k) * s - (.08 + .3 * k) * open * W * smoothstep(.4, 1., u) * abs(v * v * v) + (.02 + .06 * k) * sin(u * 9. + v * 3.5 + i * 1.7) * v * v * u;
    return er * r + vec3(0., .1 - .06 * k + mid.y, 0.) + side * sin(w) / bow + in_ * lift;
  }
`;

/** The petals of one rose. `at`: where, `F`: which way it faces, `t`: a number for `place`, `more`: aD. */
export const rose = (at, size, F, t, colour, petals, dice, more) =>
  Array.from({ length: petals }, (_, i) => [[...at, size], [...F, t], [i, i / (petals - 1), colour, dice], ...(more ? [more] : [])]);

/**
 * What roses are drawn with, on copies of a patch. `place` is GLSL that starts from at, F, size and open (0 a bud, 1 in full bloom) and may change them; `help` has to
 * define vec3 settle(vec3 p), the last say on where a point goes, and `light` vec3 lit(vec3 colour, vec3 N, vec3 P, float thin).
 */
export const roseMaterial = (act, { place, help, light, uniforms }) => act.material(/* glsl */ `
  ${HELP} ${SHAPE} ${PETAL} ${help}
  in vec4 aA, aB, aC, aD;
  out vec2 vAt;
  out vec3 vN, vP;
  out vec4 vWhat;
  void main() {
    vec3 at = aA.xyz, F = aB.xyz;
    float size = aA.w, open = 1.;
    ${place}
    size *= mix(.45, 1., open);
    float u = position.x, v = position.y * 1.02, e = .02;
    vec3 q = onRose(aC.x, aC.y, open, u, v), a = onRose(aC.x, aC.y, open, u + e, v) - q, s = onRose(aC.x, aC.y, open, u, v + e) - q;
    vN = stand(F, normalize(cross(a, s) + 1e-9)); vP = settle(at + size * stand(F, q));
    vAt = vec2(u, v); vWhat = vec4(aC.yzw, open);
    gl_Position = size < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
  }`, /* glsl */ `
  ${HELP} ${light} ${EDGE} ${ROSES}
  in vec2 vAt;
  in vec3 vN, vP;
  in vec4 vWhat;
  out vec4 color;
  void main() {
    float u = vAt.x, k = vWhat.x, rim = roseRim(u) * (1. + .025 * sin(u * 23. + vWhat.z * 40.)) - abs(vAt.y), cover = inside(rim);
    if (cover < .06) discard;
    int i = int(vWhat.y + .5);
    vec3 c = mix(DEEP[i], PALE[i], smoothstep(.10, 1., u) * (.5 + .5 * k)) * (.88 + .24 * vWhat.z);
    c = mix(c, PALE[i] * 1.12, smoothstep(.22, 0., rim) * smoothstep(.3, .9, u) * .55);
    c = lit(c, normalize(vN), vP, .75) * mix(.26, 1., smoothstep(.02, .72, u)) * mix(.66, 1., k);
    color = vec4(c, cover);
  }`, { alphaToCoverage: true }, uniforms);

/**
 * What leaves are drawn with: [[where, length], [which way, how far it rolls], [kind, width, random, a number for `place`]]. Kinds: 0 of a rose, 1 of a dandelion,
 * 2 of a lily. `place` may change at, D (which way) and L (length); `help` and `light` as for roses.
 */
export const leafMaterial = (act, { place = "", help, light, uniforms }) => act.material(/* glsl */ `
  ${HELP} ${help}
  in vec4 aA, aB, aC;
  out vec2 vAt;
  out vec3 vN, vP, vWhat;
  void main() {
    vec3 at = aA.xyz, D = aB.xyz;
    float L = aA.w, u = position.x, v = position.y, droop = aC.x < .5 ? .22 : aC.x < 1.5 ? .75 : .62;
    ${place}
    vec3 S = normalize(cross(D, vec3(0., 1., 0.) + .8 * aB.w * vec3(D.z, 0., -D.x))), N = cross(S, D);
    vP = settle(at + L * (D * u + S * v * aC.y + N * (.22 * aC.y * abs(v)) - vec3(0., droop * u * u * .6, 0.)));
    vN = normalize(N + D * droop * u * .8 - S * sign(v) * .22); vAt = vec2(u, v); vWhat = aC.xyz;
    gl_Position = L < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vP, 1.);
  }`, /* glsl */ `
  ${HELP} ${light} ${EDGE}
  in vec2 vAt;
  in vec3 vN, vP, vWhat;
  out vec4 color;
  void main() {
    float u = vAt.x, v = abs(vAt.y), w, kind = vWhat.x;
    if (kind < .5) w = pow(max(0., sin(3.14159 * pow(u, .78))), .8) * (.95 - .09 * fract(u * 11.));
    else if (kind < 1.5) w = pow(max(0., sin(3.14159 * pow(u, 1.6))), .7) * (.35 + .65 * fract(1. - u * 5.5));
    else w = pow(max(0., sin(3.14159 * pow(u, .6))), .7);
    float cover = inside(w - v);
    if (cover < .06) discard;
    vec3 c = mix(vec3(.030, .085, .022), vec3(.085, .165, .030), vWhat.z) * (kind > .5 ? 1.45 : 1.);
    c = mix(c, c * 1.9 + .02, smoothstep(.07, .02, v) * .6 + (kind < .5 ? smoothstep(.10, .03, abs(fract(u * 6. - v * 1.6) - .5)) * .18 : 0.));
    vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
    if (dot(N, V) < 0.) N = -N;
    color = vec4(lit(c, N, vP, 2.4) + vec3(.55, .42, .36) * pow(max(0., dot(N, normalize(V + normalize(vec3(-.2, 1., -.5))))), 26.) * .20, cover);
  }`, { alphaToCoverage: true }, uniforms);
