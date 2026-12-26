// The teddy you press. His tummy is a glass dome of capsules; pressing him shakes them until one pops out and opens.
import {
  BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, Data3DTexture, DirectionalLight, DoubleSide,
  DynamicDrawUsage, ExtrudeGeometry, FrontSide, Group, HemisphereLight, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, MathUtils, Matrix4, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, PointLight, Quaternion, RepeatWrapping, RGFormat, Scene,
  Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, Vector4,
} from "three";
import { Act, clamp, HELP, INK, instanced, mix, random, smooth, tint } from "./kit.js";
import { aim, ON_PART, rig, skin } from "./plush.js";
import { TIERS } from "./prizes.js";
import { bedroom } from "./room.js";

/** What happens when, in seconds after the press. */
const WHEN = { shake: 0.34, out: 1.95, wobble: [3.5, 4.05, 4.6], glow: 5.05, pop: 5.6, veil: 5.85, end: 6.35 };
const SHELLS = 18;                                  // layers his fur is drawn in
const DOME = new Vector3(0, 0.93, 0.38), R = 0.58;  // the glass, measured from the body's joint
const RING = { z: 0.27, r: Math.sqrt(R * R - 0.27 * 0.27) };
const CHUTE = new Vector3(0, 0.235, 0.76);
const BALL = 0.145, PRIZE = 0.2;                    // capsules: in the dome, and the one that comes out
const FLOOR = 0.09;                                 // how high the rug carries him and the capsule
const BALLS = ["common", "rare", "common", "epic", "common", "rare", "legendary", "common", "rare", "common", "epic", "rare", "common", "legendary", "epic", "rare"];
const CREAM = "#fff6ec";
const EYE = [0.33, 0.755, 0.8];
/** Where his paws rest, on either side of the glass, and which way the palms face. The other side is the mirror image. */
const REST = [0.7, 0.93, 0.78], INWARDS = [-1, -0.25, 0.2], CHEEKS = [[0.5, 1.9, 1.0], [-0.3, 0.4, -1]];

/** The colour of a kind of prize as plastic: a little deeper than as light. */
const plasticOf = tier => new Color(TIERS[tier].colour).offsetHSL(0, 0.08, -0.09);
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

/** What he does while nobody presses him: how long it takes, and the pose. u: how far along (0 to 1), e: fades in and out, t: the time. */
const HABITS = {
  wave: [3.8, (g, u, e, t) => { g.paw(1, [1.24 + 0.2 * Math.sin(t * 10), 2.02, 0.5], [0, 0.1, 1], e); g.tilt += 0.17 * e; g.mouth = 0.6 * e; g.brow = 0.6 * e; }],
  feet: [5, (g, u, e, t) => {
    const s = Math.sin(t * 6.4) * e, sway = Math.sin(t * 3.2) * e, k = smooth(0.25, 0.35, u) * (1 - smooth(0.7, 0.8, u));
    for (const side of [-1, 1]) g.feet[side] = [0.08 * Math.abs(s), s * 0.32];
    g.tilt += sway * 0.15; g.roll += sway * 0.035; g.lid = g.happy = k; g.mouth = 0.2 * e;
  }],
  tummy: [4.6, (g, u, e, t) => { // looks at his capsules, pats the glass, then looks up: go on, press
    const k = e * (1 - smooth(0.64, 0.74, u)), up = smooth(0.7, 0.8, u) * (1 - smooth(0.93, 1, u)), pat = Math.max(0, Math.sin(t * 9)) * k;
    g.nod += 0.46 * k; g.pat = pat; g.paw(1, [0.56 + 0.1 * pat, 1.34, 0.93 + 0.05 * pat], [-0.7, -0.3, -0.6], k);
    g.look = [0, -0.4 * k]; g.brow = up; g.tilt += 0.2 * up; g.mouth = 0.35 * up; g.perk = up;
  }],
  shy: [4.2, (g, u, e, t) => { const s = Math.sin(t * 2.7) * e; for (const side of [-1, 1]) g.paw(side, ...CHEEKS, e); g.lid = g.happy = e; g.tilt += 0.14 * s; g.roll += 0.04 * s; g.nod += 0.12 * e; }],
  look: [3.8, (g, u, e) => { const s = Math.sin(u * Math.PI * 2) * e; g.turn += 0.6 * s; g.look = [0.5 * s, 0.1 * e]; g.perk = e; g.brow = 0.6 * e; g.nod -= 0.05 * e; }],
};

/** Where the strands of fur stand: a small 3D pattern that repeats. Red: distance to the nearest strand; green: a random number for it. */
function furPattern(n = 48, cells = 11) {
  const rnd = random(3), roots = Array.from({ length: cells ** 3 }, () => [rnd(), rnd(), rnd(), rnd()]), data = new Uint8Array(n ** 3 * 2);
  const wrap = c => (c + cells) % cells;
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) {
    const px = (x / n) * cells, py = (y / n) * cells, pz = (z / n) * cells, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let near = 9, id = 0;
    for (let k = cz - 1; k <= cz + 1; k++) for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      const root = roots[(wrap(k) * cells + wrap(j)) * cells + wrap(i)], d = (i + root[0] - px) ** 2 + (j + root[1] - py) ** 2 + (k + root[2] - pz) ** 2;
      if (d < near) { near = d; id = root[3]; }
    }
    data[o] = 255 * Math.min(1, Math.sqrt(near));
    data[o + 1] = 255 * id;
  }
  const map = new Data3DTexture(data, n, n, n);
  Object.assign(map, { format: RGFormat, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, wrapR: RepeatWrapping, generateMipmaps: true, needsUpdate: true });
  return map;
}

/** Windows and lamps around him, only seen as reflections in the shiny things. */
function studio(renderer) {
  const room = new Scene();
  room.background = new Color("#8d80a6");
  for (const [colour, strength, w, h, ...at] of [["#fff4e4", 9, 5, 4, -5, 5, 5], ["#fff0f4", 3, 2, 7, 7, 1, 1], ["#f0cfa6", 0.9, 14, 14, 0, -5, 0], ["#fff3e2", 5, 3, 4, -4, 4, -6]]) {
    const lamp = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(strength), side: DoubleSide }));
    lamp.position.set(...at);
    lamp.lookAt(0, 0, 0);
    room.add(lamp);
  }
  const maker = new PMREMGenerator(renderer), { texture } = maker.fromScene(room, 0.02);
  maker.dispose();
  return texture;
}

const LIGHT = /* glsl */ `
  uniform vec4 uBalls[7];      // his parts as balls, for the shade they throw on each other and on the rug
  uniform vec3 uLamp, uShine;  // the capsule: where, and what light comes out of it
  uniform float uDay;          // the light in the room
  const vec3 KEY = vec3(-.44, .72, .54);
`;

export class Teddy extends Act {
  constructor(stage) {
    super(stage, { bloom: [0.13, 0.13], threshold: 1.25, radius: 0.55 });
    this.time = 0;
    this.p = -1;      // seconds since the press; below 0 nobody has pressed him
    this.rate = 1;
    this.eyes = [0, 0]; this.gaze = [0, 0]; this.dart = [0, 0]; this.held = 0;
    this.springs = {};
    this.rnd = random((Math.random() * 1e9) | 0);
    this.habit = { name: "wave", at: 0.7 };
    this.push = new Vector3();
    const { root, joints, uniforms } = rig();
    Object.assign(this, { root, joints, parts: uniforms });
    this.scene.add(root);
    this.scene.environment = studio(stage.renderer);
    this.light = {
      uBalls: { value: Array.from({ length: 7 }, () => new Vector4()) }, uLamp: { value: new Vector3() }, uShine: { value: new Vector3() }, uDay: { value: 1 },
      uPop: { value: -1 }, uTint: { value: new Vector3(1, 1, 1) }, uLag: { value: new Vector3() }, uLook: { value: new Vector2() },
    };
    this.room();
    this.fur();
    this.face();
    this.bow();
    this.machine();
    this.prize();
    this.reset();
  }

  /** The bedroom, the light in it, and balls in his shape that throw his shadow. */
  room() {
    const { room, glows } = bedroom();
    this.scene.add(room);
    this.glows = glows.map(material => [material, material.color.clone()]);
    this.sun = new DirectionalLight("#fff0dc", 1.5);
    this.sun.position.set(-4.4, 7.2, 5.4).multiplyScalar(1.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 5;
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -7.5, right: 7.5, top: 7, bottom: -5, near: 1, far: 24 });
    this.air = new HemisphereLight("#efe8ff", "#e2c3a2", 0.86);
    this.bedside = new PointLight("#ffb884", 2.6, 6, 1.7);
    this.bedside.position.set(1.85, 2.3, -3.0);
    this.lamp = new PointLight("#ffffff", 0, 9, 1.6);
    this.scene.add(this.sun, this.air, this.bedside, this.lamp);
    const hidden = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.shades = Array.from({ length: 9 }, () => { const m = new Mesh(new SphereGeometry(1, 16, 12), hidden); m.castShadow = true; this.scene.add(m); return m; });
    this.dust([0.5, 0.42, 0.3], { count: 90, wide: 5, high: 7, size: 0.5 });
  }

  fur() {
    // Every second layer comes first, so drawing only the first half still gives whole, thinner fur.
    const layers = n => ({ aShell: [[...Array(n).keys()].sort((a, b) => (a % 2) - (b % 2) || a - b).map(i => i / (n - 1)), 1] });
    const material = this.material(/* glsl */ `
      ${HELP} ${ON_PART} ${LIGHT}
      in vec2 aSkin;
      in float aShell;
      uniform vec3 uLag;
      flat out int vPart;
      out vec3 vSkin, vN, vP;
      out float vH, vOpen, vShade;
      const int WHOSE[7] = int[7](0, 1, 5, 6, 7, 8, -1);
      void main() {
        vPart = int(aSkin.x + .5); vSkin = position; vH = aShell;
        bool rug = vPart == 9;
        mat4 M = rug ? mat4(1.) : uPart[min(vPart, 8)];
        vec3 base = (M * vec4(position, 1.)).xyz, N = normalize(mat3(M) * normal);
        // Which way the fur is brushed: away from the nose on his face, towards the paws on his limbs, down on his body.
        vec3 way = vPart == 1 ? position - vec3(0., .52, .75) : vPart == 2 ? position - vec3(0., .14, .22) : vPart == 3 || vPart == 4 ? position - vec3(0., .1, 0.) : vPart > 4 && !rug ? vec3(0., -1., 0.) : vec3(position.x * .5, -1., 0.);
        way = rug ? vec3(0.) : normalize(mat3(M) * way) * .85;
        vec3 comb = way + vec3(sin(position.y * 8. + position.z * 5.), .5 * sin(position.x * 9. + position.z * 4.), cos(position.x * 7. + position.y * 6.)) * (rug ? .9 : .38) + (rug ? vec3(0.) : uLag);
        comb -= N * dot(comb, N);
        vP = base + aSkin.y * (N * aShell * (rug ? 1. : .92) + comb * aShell * aShell * .85);
        vN = normalize(N + comb * .28 * aShell);
        vOpen = 1.; vShade = 1.;
        for (int i = 0; i < 7; i++) {
          int own = WHOSE[i];
          if (own == vPart || (own == 1 && vPart >= 2 && vPart <= 4)) continue;
          vec3 v = uBalls[i].xyz - base;
          float l = length(v), s = uBalls[i].w;
          vOpen *= 1. - .85 * clamp((dot(N, v) / l * .6 + .4) * s * s / max(l * l, s * s * .8), 0., 1.);
          float b = -dot(v, KEY), h = b * b - dot(v, v) + s * s;
          if (b < 0.) vShade *= .2 + .8 * smoothstep(0., 1., h * (rug ? .9 : 1.3) / b);
        }
        if (!rug) vOpen *= .55 + .45 * smoothstep(-.05, .8, base.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
      }`, /* glsl */ `
      precision highp float;
      precision highp int;
      precision highp sampler3D;
      ${LIGHT}
      uniform sampler3D uFur;
      uniform vec3 cameraPosition;
      flat in int vPart;
      in vec3 vSkin, vN, vP;
      in float vH, vOpen, vShade;
      out vec4 color;
      /** A paw pad with four toes; below 0 inside. */
      float pad(vec2 p, float s) {
        p /= s;
        float d = length(p * vec2(.82, 1.06)) - .60;
        p.x = abs(p.x);
        d = min(d, length((p - vec2(.31, 1.0)) * vec2(1.1, .88)) - .225);
        return min(d, length((p - vec2(.83, .60)) * vec2(1.1, .9)) - .215) * s;
      }
      void main() {
        float shorter = 1., dense = 3.3, thick = .98;
        vec3 tip = vec3(.74, .385, .150), root = vec3(.190, .070, .021), felt = vec3(.83, .47, .42);
        if (vPart == 0) {                                   // no fur under the glass, shorter fur around it and around the chute; a paler tummy
          float r = length(vSkin.xy - vec2(${DOME.x.toFixed(3)}, ${DOME.y.toFixed(3)})), c = length(vSkin.xy - vec2(0., ${CHUTE.y.toFixed(3)}));
          if (vSkin.z > 0.) { if (r < ${RING.r.toFixed(3)} || c < .15) discard; shorter = smoothstep(-.02, .2, min(r - ${RING.r.toFixed(3)}, c - .15)); }
          tip = mix(tip, vec3(.88, .62, .36), .6 * smoothstep(1.0, .5, r) * smoothstep(0., .5, vSkin.z));
        } else if (vPart == 1) {                            // rosy cheeks, a seam over the forehead, no fur over the eyes
          float d = length((vec3(abs(vSkin.x), vSkin.yz) - vec3(.62, .48, .58)));
          tip = mix(tip, vec3(.93, .33, .24), .62 * smoothstep(.30, .04, d));
          shorter = smoothstep(.09, .2, length((vec3(abs(vSkin.x), vSkin.yz) - vec3(${EYE.join(", ")})) * vec3(1., .9, 1.)));
          shorter *= mix(.55, 1., smoothstep(.0, .035, abs(vSkin.x) + step(vSkin.z, .0)));
        } else if (vPart == 2) {
          tip = vec3(.93, .79, .60); root = vec3(.58, .39, .24); shorter = smoothstep(-.06, .10, vSkin.z);
        } else if (vPart < 5) {                             // the inside of the ears
          float k = smoothstep(.235, .20, length(vSkin.xy - vec2(0., .15))) * step(0., vSkin.z);
          tip = mix(tip, vec3(.92, .62, .52), k); root = mix(root, vec3(.60, .28, .22), k); shorter = 1. - .55 * k;
        } else if (vPart < 9) {                             // pads on soles and palms
          float d = vPart > 6 ? (vSkin.y < -.6 ? pad(vec2(vSkin.x, vSkin.z + .035), .175) : 1.) : (vSkin.z > .04 ? pad(vec2(vSkin.x, -vSkin.y - .77), .115) : 1.);
          float k = smoothstep(.008, -.008, d);
          tip = mix(tip, felt, k); root = mix(root, felt * .72, k); shorter = min(1., mix(smoothstep(-.01, .06, d) * .6 + .4, .22, k));
        } else {                                            // the rug: cream, with a mint band
          float r = length(vSkin.xz), band = smoothstep(.05, .0, abs(r - 2.28) - .09) + smoothstep(.05, .0, abs(r - 1.93) - .02);
          tip = mix(vec3(.74, .66, .585), vec3(.30, .58, .49), band); root = tip * .62; dense = 2.1; thick = 1.05; shorter = smoothstep(2.78, 2.6, r) * .75 + .25;
        }
        vec2 w = texture(uFur, vSkin * dense).rg;
        float x = vH / ((.45 + .55 * w.g) * max(.02, shorter)), a = 1.;
        if (vH > .001) a = clamp((mix(thick, .08, pow(min(x, 1.), 1.2)) - w.r) / max(.05, fwidth(w.r) * 1.2) + .5, 0., 1.) * step(x, 1.);
        if (a < .06) discard;

        vec3 N = normalize(vN), V = normalize(cameraPosition - vP), glow = uLamp - vP;
        float up = min(1., mix(vH, x, .5)), sun = clamp((dot(N, KEY) + .35) / 1.35, 0., 1.) * vShade, edge = 1. - max(0., dot(N, V));
        float patchy = texture(uFur, vSkin * .35).r;
        vec3 c = mix(root, tip * (.80 + .34 * w.g) * (.86 + .24 * patchy), smoothstep(.0, .9, up));
        c *= (vec3(1.62, 1.48, 1.28) * sun * (.55 + .6 * up) + mix(vec3(.34, .265, .22), vec3(.50, .455, .52), N.y * .5 + .5) * vOpen * (.45 + .75 * up)) * uDay;
        // Light from the window behind him on the edges of his fur.
        c += vec3(1., .86, .68) * pow(edge, 3.) * .38 * up * (.3 + .7 * vOpen) * smoothstep(-.35, .8, dot(N, vec3(-.62, .60, -.5))) * (.35 + .65 * uDay) * (vPart == 9 ? 0. : 1.);
        c += (tip * .8 + .05) * uShine * max(0., dot(N, normalize(glow)) * .8 + .2) / (.35 + dot(glow, glow)) * (.3 + .7 * up) * .9;
        color = vec4(c, a);
      }`, { side: FrontSide, alphaToCoverage: true }, { ...this.parts, ...this.light, uFur: { value: furPattern() } });
    this.coat = this.show(new Mesh(instanced(skin(), SHELLS, layers(SHELLS)), material), 1);

    const rug = new BufferGeometry(), at = [], up = [], which = [], index = [], rows = 26, cols = 84;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const a = (j / cols) * Math.PI * 2, r = (i / rows) * 2.75 * (1 + 0.012 * Math.sin(a * 14));
      at.push(Math.sin(a) * r, 0.012, Math.cos(a) * r); up.push(0, 1, 0); which.push(9, 0.17);
      if (i < rows && j < cols) { const k = i * (cols + 1) + j, l = k + cols + 1; index.push(k, l, k + 1, l, l + 1, k + 1); }
    }
    rug.setIndex(index);
    for (const [name, data, n] of [["position", at, 3], ["normal", up, 3], ["aSkin", which, 2]]) rug.setAttribute(name, new BufferAttribute(new Float32Array(data), n));
    this.show(new Mesh(instanced(rug, 11, layers(11)), material), 1);
  }

  add(joint, geometry, material, at = [0, 0, 0], scale = [1, 1, 1], order = 1) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.scale.set(...scale);
    mesh.renderOrder = order;
    joint.add(mesh);
    return mesh;
  }

  face() {
    const { head } = this.joints, ball = new SphereGeometry(1, 32, 24);
    // Glass eyes: a dark pupil in a brown iris that follows what he looks at, and lights that stay where they are.
    const glass = this.material(/* glsl */ `
      out vec3 vAt, vP, vN;
      void main() {
        vec4 P = modelMatrix * vec4(position, 1.);
        vAt = position; vP = P.xyz; vN = mat3(modelMatrix) * (position / vec3(.013, .0165, .0066));
        gl_Position = projectionMatrix * viewMatrix * P;
      }`, /* glsl */ `
      precision highp float;
      ${LIGHT}
      uniform vec2 uLook;
      uniform vec3 cameraPosition;
      in vec3 vAt, vP, vN;
      out vec4 color;
      void main() {
        vec3 e = normalize(vAt), N = normalize(vN), V = normalize(cameraPosition - vP), M = reflect(-V, N), g = normalize(vec3(uLook, 1.));
        float a = acos(clamp(dot(e, g), -1., 1.)), ray = .5 + .5 * sin(atan(dot(e, normalize(cross(vec3(0., 1., 0.), g))), e.y - g.y) * 34.);
        vec3 iris = mix(vec3(.30, .115, .030), vec3(.070, .022, .008), smoothstep(.62, 1.0, a)) * (.75 + .35 * ray) * (1. + 1.5 * smoothstep(.15, -.75, e.y - g.y * .5));
        vec3 c = mix(vec3(.006, .004, .005), iris, smoothstep(.60, .67, a));
        c = mix(c, vec3(.010, .005, .004), smoothstep(.92, 1.04, a)) * (.35 + .65 * uDay);
        c += vec3(1., .97, .93) * smoothstep(.27, .22, acos(dot(e, normalize(vec3(-.40, .46, .80))))) * 1.05;
        c += vec3(1., .95, .9) * smoothstep(.12, .08, acos(dot(e, normalize(vec3(.36, -.40, .84))))) * .7;
        c += vec3(.55, .52, .62) * (pow(1. - max(0., dot(N, V)), 4.) * .5 + .10 * smoothstep(.2, .9, M.y)) * uDay + uShine * .035 * pow(max(0., dot(M, normalize(uLamp - vP))), 6.);
        color = vec4(c, 1.);
      }`, { side: FrontSide }, this.light);
    const velvet = new MeshStandardMaterial({ color: "#d9a05c", roughness: 1 }), dark = new MeshStandardMaterial({ color: "#3b1d10", roughness: 0.8 });
    this.lids = [-1, 1].map(side => {
      const eye = new Group(), size = [0.114, 0.129, 0.081];
      eye.position.set(side * EYE[0], EYE[1], EYE[2] + 0.02);
      eye.rotation.y = side * 0.34;
      this.add(eye, ball, glass, [0, 0, 0], size);
      const lid = up => { // half a ball, with the lashes along its rim
        const half = new Group();
        this.add(half, new SphereGeometry(1.06, 28, 12, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2), velvet);
        this.add(half, new TorusGeometry(1.06, up ? 0.11 : 0.07, 8, 28, Math.PI).rotateX(Math.PI / 2), dark);
        const holder = new Group();
        holder.scale.set(...size);
        holder.add(half);
        eye.add(holder);
        return half;
      };
      const brow = this.add(head, new CapsuleGeometry(0.021, 0.12, 6, 12), dark, [side * 0.34, 1.0, 0.775]);
      head.add(eye);
      return { eye, brow, side, top: lid(true), bottom: lid(false) };
    });

    this.nose = this.add(head, ball, new MeshPhysicalMaterial({ color: "#24110c", roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 }), [0, 0.6, 0.945], [0.138, 0.094, 0.082]);
    // The mouth is stitched on: a line down from the nose, and a smile. It can also open.
    const on = (x, y, out = 0.022) => new Vector3(x, y, 0.64 + 0.31 * Math.sqrt(Math.max(0, 1 - (x / 0.4) ** 2 - ((y - 0.45) / 0.3) ** 2)) + out);
    const line = points => this.add(head, new TubeGeometry(new CatmullRomCurve3(points), 24, 0.0135, 6), dark);
    line([on(0, 0.54), on(0, 0.45), on(0, 0.375)]);
    this.smile = line([-0.18, -0.14, -0.075, 0, 0.075, 0.14, 0.18].map(x => on(x, 0.375 - 0.058 * Math.sin((Math.abs(x) / 0.18) * Math.PI) + 0.4 * x * x)));
    this.mouth = new Group();
    this.mouth.position.copy(on(0, 0.362, 0.016));
    this.mouth.rotation.x = 0.3;
    this.add(this.mouth, ball, new MeshStandardMaterial({ color: "#5b1f22", roughness: 0.7 }), [0, -0.066, 0.004], [0.08, 0.07, 0.04]);
    this.add(this.mouth, ball, new MeshStandardMaterial({ color: "#f08d92", roughness: 0.6 }), [0, -0.103, 0.02], [0.052, 0.034, 0.03]);
    head.add(this.mouth);
  }

  bow() {
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    canvas.width = canvas.height = 128;
    c.fillStyle = "#f490b0"; c.fillRect(0, 0, 128, 128);
    c.fillStyle = "#fff6f8"; for (const [x, y] of [[32, 32], [96, 96]]) { c.beginPath(); c.arc(x, y, 12.5, 0, 7); c.fill(); }
    const dots = new CanvasTexture(canvas);
    Object.assign(dots, { colorSpace: SRGBColorSpace, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 8 });
    const satin = new MeshPhysicalMaterial({ map: dots, roughness: 0.45, sheen: 1, sheenRoughness: 0.35, sheenColor: new Color("#ffd3de"), side: DoubleSide });
    const bow = this.ribbon = new Group();
    bow.position.set(0, 1.63, 0.71);
    this.joints.body.add(bow);
    /** A bent sheet: at(u, v) gives the point, u 0 to 1 along the ribbon, v -1 to 1 across. */
    const sheet = (at, long, into = bow) => {
      const nu = 40, nv = 10, points = [], uv = [], index = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        points.push(...at(i / nu, (j / nv) * 2 - 1));
        uv.push((i / nu) * long, (j / nv) * 2);
        if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
      }
      const g = new BufferGeometry();
      g.setIndex(index);
      g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
      g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
      g.computeVertexNormals();
      return this.add(into, g, satin);
    };
    this.tails = [];
    for (const side of [-1, 1]) {
      sheet((u, v) => { // a loop: out to the side in front and back behind, tight at the knot
        const s = Math.sin(Math.PI * u), x = 0.52 * s ** 0.85, w = 0.045 + 0.175 * s ** 0.8, crease = 0.02 * Math.sin(v * 8) * Math.exp(-x * 5);
        return [side * x, v * w + 0.05 * s, 0.13 * Math.sin(2 * Math.PI * u) + 0.05 * s * (1 - v * v) + crease];
      }, 6);
      const tail = new Group();
      sheet((u, v) => { // an end, falling over the glass, with a notch
        const w = 0.035 + 0.075 * u ** 0.6, down = 0.42 * u - (u > 0.94 ? 0.07 * (1 - Math.abs(v)) : 0);
        return [side * (0.03 + 0.32 * u) + v * w, -down + side * v * 0.03, 0.045 + 0.22 * u ** 1.3 + 0.02 * Math.sin(u * 6) + 0.012 * v * v];
      }, 3, tail);
      bow.add(tail);
      this.tails.push(tail);
    }
    this.add(bow, new SphereGeometry(1, 24, 16), satin, [0, 0.01, 0.07], [0.085, 0.1, 0.07]);
  }

  /** The glass dome in his tummy, the capsules in it, and the chute with its star-shaped door. */
  machine() {
    const { body } = this.joints, gold = new MeshPhysicalMaterial({ color: "#f3c48d", metalness: 1, roughness: 0.22 });
    this.add(body, new SphereGeometry(R - 0.004, 40, 28), new MeshStandardMaterial({ color: "#8b79bd", roughness: 0.8, side: BackSide }), DOME.toArray());
    this.add(body, new TorusGeometry(RING.r + 0.018, 0.05, 16, 72), gold, [DOME.x, DOME.y, DOME.z + RING.z]);
    this.add(body, new TorusGeometry(0.168, 0.03, 14, 48), gold, CHUTE.toArray());
    this.add(body, new SphereGeometry(0.168, 24, 16), new MeshBasicMaterial({ color: "#2b1d3d", side: BackSide }), [CHUTE.x, CHUTE.y, CHUTE.z - 0.02]);
    const star = new Shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.5 : 1; return new Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
    this.door = new Group();
    this.door.position.set(CHUTE.x, CHUTE.y + 0.12, CHUTE.z);
    this.add(this.door, new ExtrudeGeometry(star, { depth: 0.1, bevelSize: 0.16, bevelThickness: 0.2, bevelSegments: 5 }), new MeshPhysicalMaterial({ color: "#ffcf4d", roughness: 0.22, clearcoat: 1 }), [0, -0.127, 0], [0.122, 0.122, 0.128]);
    body.add(this.door);

    // Capsules: a coloured half, a white half, and the rim where they meet.
    const plastic = { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 };
    this.halves = [
      [new SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new MeshPhysicalMaterial({ color: "#ffffff", ...plastic })],
      [new SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new MeshPhysicalMaterial({ color: CREAM, ...plastic })],
      [new TorusGeometry(1, 0.055, 8, 40).rotateX(Math.PI / 2), new MeshPhysicalMaterial({ color: CREAM, ...plastic })],
    ].map(([geometry, material], part) => {
      const mesh = new InstancedMesh(geometry, material, BALLS.length);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      if (part === 0) BALLS.forEach((tier, i) => mesh.setColorAt(i, plasticOf(tier)));
      mesh.position.copy(DOME);
      body.add(mesh);
      return mesh;
    });
    const rnd = random(8);
    this.balls = BALLS.map(tier => {
      const at = new Vector3((rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.6);
      return { tier, at, was: at.clone(), turn: new Quaternion().set(rnd(), rnd(), rnd(), rnd()).normalize(), size: 1 };
    });

    const glass = new Mesh(new SphereGeometry(R, 48, 32), this.material(/* glsl */ `
      out vec3 vN, vV;
      void main() {
        vec4 P = modelMatrix * vec4(position, 1.);
        vN = mat3(modelMatrix) * normal; vV = cameraPosition - P.xyz;
        gl_Position = projectionMatrix * viewMatrix * P;
      }`, /* glsl */ `
      precision highp float;
      uniform vec3 uShine;
      uniform float uDay;
      in vec3 vN, vV;
      out vec4 color;
      float box(vec2 p, vec2 b) { vec2 d = smoothstep(b + .02, b - .02, abs(p)); return d.x * d.y; }
      void main() {
        vec3 N = normalize(vN), V = normalize(vV), M = reflect(-V, N);
        float edge = pow(1. - max(0., dot(N, V)), 3.);
        // A window reflected at the upper left, and a soft strip on the right.
        vec3 w = normalize(vec3(-.55, .62, .56)), s = normalize(cross(vec3(0., 1., 0.), w)), u = cross(w, s);
        vec2 p = vec2(dot(M, s), dot(M, u)) / max(.05, dot(M, w)) * step(0., dot(M, w));
        float pane = dot(M, w) > 0. ? (box(p - vec2(-.21, .17), vec2(.17, .13)) + box(p - vec2(.21, .17), vec2(.17, .13)) + box(p - vec2(-.21, -.17), vec2(.17, .13)) + box(p - vec2(.21, -.17), vec2(.17, .13))) : 0.;
        float strip = smoothstep(.10, .0, abs(dot(M, normalize(vec3(.93, .1, .35))) - .93)) * .35;
        color = vec4((vec3(1., .98, .95) * (pane * .72 + strip * .5) + vec3(.80, .76, .92) * edge * .6 + .02) * uDay + uShine * edge * .03, .04 + .3 * edge + pane * .45);
      }`, { ...INK, side: FrontSide }, this.light));
    glass.position.copy(DOME);
    glass.renderOrder = 6;
    body.add(glass);
  }

  /** The capsule that comes out, the light in it, and what flies out when it opens. */
  prize() {
    const make = i => { const m = new Mesh(this.halves[i].geometry, this.halves[i].material.clone()); m.castShadow = true; return m; };
    this.capsule = new Group();
    this.top = make(0); this.bottom = make(1); this.rim = make(2);
    this.bottom.add(this.rim);
    this.capsule.add(this.top, this.bottom);
    this.scene.add(this.capsule);
    const glow = this.light;
    this.points([0, 0, 0, 0.5, 0, 0, 0, 1.3, 0, 0, 0, 3.4], /* glsl */ `
      ${LIGHT}
      void place(out vec3 P, out vec3 C, out float S) { P = uLamp; S = aA.w * (.8 + .5 * min(2., length(uShine) * .3)); C = uShine * (aA.w < 1. ? .5 : aA.w < 2. ? .12 : .035); }`,
      { uniforms: glow, order: 7, options: { depthTest: false } });
    this.rays = this.show(new Mesh(new PlaneGeometry(2, 2), this.material(/* glsl */ `
      ${LIGHT}
      uniform float uPop;
      out vec2 vP;
      void main() {
        vP = position.xy;
        vec4 m = viewMatrix * vec4(uLamp, 1.);
        m.xy += position.xy * 5.5;
        gl_Position = uPop < -.55 ? vec4(2., 2., 2., 1.) : projectionMatrix * m;
      }`, /* glsl */ `
      precision highp float;
      uniform float uPop, uTime;
      uniform vec3 uTint;
      in vec2 vP;
      out vec4 color;
      float beams(float a) { return pow(.5 + .5 * sin(a), 5.); }
      void main() {
        float r = length(vP), a = atan(vP.y, vP.x), t = uTime * .5, open = smoothstep(-.55, .25, uPop);
        float b = beams(a * 7. + t * 3.) * .6 + beams(a * 11. - t * 4. + 1.) * .5 + beams(a * 4. + t) * .35;
        color = vec4(mix(uTint, vec3(1.), .15) * b * open * exp(-r * mix(9., 2.2, open)) * smoothstep(1., .6, r) * 1.5, 0.);
      }`, { ...INK, depthTest: false }, glow)), 7);
    const rnd = random(4), burst = Array.from({ length: 330 }, () => {
      const a = rnd() * Math.PI * 2, y = rnd() * 1.6 - 0.35, s = Math.sqrt(Math.max(0.05, 1 - y * y * 0.4));
      return [Math.cos(a) * s, y, Math.sin(a) * s, rnd()];
    });
    const fly = big => /* glsl */ `
      ${LIGHT}
      uniform float uPop;
      uniform vec3 uTint;
      void place(out vec3 P, out vec3 C, out float S) {
        float t = max(0., uPop), s = aA.w, far = (1. + 2.6 * s) * (1. - exp(-t * 3.2)), k = fract(s * 13.);
        P = uLamp + aA.xyz * far - vec3(0., .9 * t * t, 0.);
        P.x += sin(t * 6. + s * 50.) * .06; P.y = max(P.y, .1);
        C = (k < .45 ? uTint * 1.3 : k < .7 ? vec3(1.2, .88, .32) : k < .85 ? vec3(.55, 1.0, .85) : vec3(1.2, 1.1, 1.05)) * smoothstep(1.6, .8, t);
        S = uPop < 0. ? 0. : ${big} * (.5 + fract(s * 29.));
      }`;
    this.points(burst.slice(0, 150).flat(), fly(".19"), { uniforms: glow, shape: "star", cover: 1, order: 8 });
    this.points(burst.slice(150).flat(), fly(".075"), { uniforms: glow, order: 8 });
  }

  // ---- what main.js calls ----
  look(x, y) { this.eyes = [x, y]; }
  /** Is he under the pointer? x and y as in the camera's picture, -1 to 1. */
  hit(x, y, camera) {
    const ray = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    return this.light.uBalls.value.slice(0, 6).some(({ x: a, y: b, z: c, w }) => {
      const to = new Vector3(a, b, c).sub(camera.position), along = to.dot(ray);
      return to.lengthSq() - along * along < (w * 1.12) ** 2;
    });
  }
  /** A finger rests on him: he gives a little. */
  touch(on) { this.held = on ? 1 : 0; }
  hurry() { this.rate = 3; }
  /** Fewer layers of fur, for a device that can't keep up. */
  lighter() { this.coat.geometry.instanceCount = Math.max(SHELLS / 2, this.coat.geometry.instanceCount - SHELLS / 2); }

  reset() {
    this.p = -1;
    this.rate = 1;
    this.held = 0;
    this.done = this.veil = null;
    this.habit = { name: "wave", at: this.time + 0.7 };
    for (const ball of this.balls) if (ball.size < 1) { ball.at.set(0, 0.36, 0); ball.was.copy(ball.at); ball.size = 1; }
  }

  /** Runs the gacha. Calls veil when the light should fill the screen; the promise is kept when it has. */
  pull(tier, veil) {
    this.reset();
    this.p = 0;
    this.veil = veil;
    const colour = TIERS[tier].colour;
    this.chosen = this.balls.filter(b => b.tier === tier).sort((a, b) => a.at.y - b.at.y)[0];
    this.top.material.color.copy(plasticOf(tier));
    this.lamp.color.set(colour);
    this.shine = tint(colour).map(c => c ** 1.35);
    this.light.uTint.value.set(...this.shine);
    return new Promise(done => { this.done = done; });
  }

  /** The capsules in the dome: balls that push each other and the glass away. */
  tumble(step, tilt, ax, ay, az) {
    const room = R - BALL * 1.06, dt = step / 3, { balls, chosen, p } = this, d = new Vector3(), axis = new Vector3(), q = new Quaternion();
    if (step <= 0) return;
    for (let pass = 0; pass < 3; pass++) {
      for (const b of balls) {
        d.subVectors(b.at, b.was).multiplyScalar(0.992);
        b.was.copy(b.at);
        b.at.add(d);
        b.at.x += (Math.sin(tilt) * -9 + ax) * dt * dt;
        b.at.y += (-9 * Math.cos(tilt) + ay) * dt * dt;
        b.at.z += az * dt * dt;
        if (p > 1.4 && b === chosen) b.at.lerp(d.set(0, -0.34, 0.2), 0.05);
      }
      for (let round = 0; round < 3; round++) {
        for (let i = 0; i < balls.length; i++) for (let j = 0; j < i; j++) {
          const a = balls[i], b = balls[j], gap = BALL * 1.03 * (a.size + b.size);
          d.subVectors(a.at, b.at);
          const l = d.length();
          if (l < gap && l > 1e-6) { d.multiplyScalar(((gap - l) / l) * 0.5); a.at.add(d); b.at.sub(d); }
        }
        for (const b of balls) { const l = b.at.length(); if (l > room) b.at.multiplyScalar(room / l); }
      }
      for (const b of balls) { // rub against the glass, and roll
        d.subVectors(b.at, b.was);
        if (d.lengthSq() < 1e-9) b.was.copy(b.at);
        axis.copy(b.at).negate().normalize().cross(d);
        const angle = axis.length() / BALL;
        if (angle > 1e-5) b.turn.premultiply(q.setFromAxisAngle(axis.normalize(), angle));
        if (b.at.length() > room * 0.97) b.was.lerp(b.at, 0.04);
      }
    }
  }

  /** The way of the capsule that comes out: a high hop, two bounces, three wobbles, then it opens. */
  roll(p) {
    const q = p - WHEN.out, c = this.capsule, lift = smooth(WHEN.glow, WHEN.pop, p), open = p - WHEN.pop, went = 1 - Math.exp(-Math.max(0, q) * 3);
    c.visible = q > 0 && p < WHEN.end + 1;
    let y = PRIZE + FLOOR;
    for (const [from, long, high] of [[0, 0.72, 0.95], [0.72, 0.42, 0.3], [1.14, 0.22, 0.08]]) if (q >= from && q < from + long) y += 4 * high * ((q - from) / long) * (1 - (q - from) / long);
    c.position.set(0, y + (CHUTE.y + 0.1 - PRIZE) * Math.max(0, 1 - q * 3) + 0.42 * lift, mix(CHUTE.z, 1.95, went));
    let leak = 0;
    this.wobble = 0;
    for (const w of WHEN.wobble) { const x = (p - w) / 0.42; if (x > 0 && x < 1) this.wobble = Math.sin(x * Math.PI * 2) * (1 - x); leak += 0.33 * smooth(w, w + 0.15, p); }
    c.rotation.set((1 - went) * -Math.PI * 4 + 0.1, 0, this.wobble * 0.62 + 0.05 * lift * Math.sin(p * 70));
    c.scale.setScalar(PRIZE * (1 + 0.14 * lift));
    const flown = Math.max(0, open), gape = 0.09 * leak + 0.12 * lift;
    this.top.position.set(1.5 * flown, gape + flown * 9 - flown * flown * 6, -flown * 5);
    this.top.rotation.set(-flown * 9, 0, -flown * 5);
    this.bottom.position.set(0, -gape, 0);
    const power = p < 0 ? 0 : leak * 1.7 * (0.8 + 0.2 * Math.sin(p * 30)) + lift * 4 + smooth(0, 0.25, open) * 7, { uLamp, uShine, uPop, uBalls, uDay } = this.light;
    uLamp.value.copy(c.position);
    uShine.value.set(...(this.shine ?? [1, 1, 1])).lerp(this.push.set(1, 1, 1), 0.12 * lift).multiplyScalar(power);
    uPop.value = p >= 0 ? open : -9;
    this.lamp.position.copy(c.position);
    this.lamp.intensity = power * 1.6;
    uBalls.value[6].set(c.position.x, c.position.y, c.position.z, c.visible ? PRIZE * (1 - smooth(0, 0.1, open)) : 0);
    // The room dims while the capsule begins to shine.
    const day = uDay.value = 1 - 0.62 * smooth(WHEN.wobble[0], WHEN.pop, p);
    this.sun.intensity = 1.5 * day; this.air.intensity = 0.86 * day; this.scene.environmentIntensity = 0.3 * day;
    this.glows.forEach(([material, colour]) => material.color.copy(colour).multiplyScalar(0.25 + 0.75 * day));
  }

  /** What he wants to be doing right now. The springs in move() carry him there. */
  pose(t, p) {
    const g = {
      nod: -this.gaze[1] * 0.2, turn: this.gaze[0] * 0.45, tilt: Math.sin(t * 0.6) * 0.045, lean: 0, roll: Math.sin(t * 0.6 + 0.6) * 0.014, sit: 0.05 * this.held, hop: 0,
      lid: 0.35 * this.held, happy: this.held, brow: 0, mouth: 0, perk: 0, pat: 0, look: [0, 0], feet: { [-1]: [0, 0], 1: [0, 0] }, paws: {}, palms: {},
      paw(side, at, palm, k) { this.paws[side] = blend(this.paws[side], [at[0] * side, at[1], at[2]], k); this.palms[side] = blend(this.palms[side], [palm[0] * side, palm[1], palm[2]], k); },
    };
    for (const side of [-1, 1]) { g.paws[side] = [REST[0] * side, REST[1], REST[2]]; g.palms[side] = [INWARDS[0] * side, INWARDS[1], INWARDS[2]]; }

    if (p < 0) {
      const [long, act] = HABITS[this.habit.name], u = (t - this.habit.at) / long;
      if (u > 1) {
        const next = Object.keys(HABITS).filter(n => n !== this.habit.name);
        // Every other time he shows his tummy, so it is clear what there is to do.
        this.habit = { name: this.habit.name !== "tummy" && this.rnd() < 0.45 ? "tummy" : next[Math.floor(this.rnd() * next.length)], at: t + 1 + this.rnd() * 1.8 };
      } else if (u > 0) act(g, u, smooth(0, 0.13, u) * (1 - smooth(0.87, 1, u)), t);
      if (t % 3.9 > 3.74) g.lid = 1;
      return g;
    }
    const between = (a, b, c, d) => smooth(a, b, p) * (1 - smooth(c, d, p)), both = (at, palm, k) => { g.paw(-1, at, palm, k); g.paw(1, at, palm, k); };
    const brace = between(0, 0.1, 0.28, 0.4), shake = this.shake, hic = between(1.84, 1.98, 2.1, 2.35), { pop, glow } = WHEN;
    g.sit = 0.11 * brace - 0.17 * hic; g.nod += 0.2 * brace; g.brow = -0.7 * brace;
    g.lid = Math.max(0.55 * brace, shake); g.happy = shake;
    for (const side of [-1, 1]) {
      g.paw(side, [0.98 + 0.22 * Math.sin(p * 25 + side), 1.25 + 0.4 * Math.cos(p * 19 + side * 2), 0.6], [0, 0, 1], shake);
      g.feet[side] = [0.34 * shake * Math.abs(Math.sin(p * 12.5 + side)), 0.15 * shake * side];
    }
    both([1.1, 1.5, 0.62], [0, 0, 1], hic);
    // He follows the capsule, and leans with it when it wobbles.
    const c = this.capsule.position, k = between(1.98, 2.15, pop - 0.02, pop + 0.1);
    g.nod = mix(g.nod, clamp(Math.atan2(2.4 - c.y, c.z - 0.3) * 0.56, 0, 0.62), k); g.turn = mix(g.turn, 0, k); g.look = [this.wobble * 0.3, -0.32 * k];
    g.lean = 0.13 * k; g.perk = k; g.brow += 0.65 * k; g.tilt = mix(g.tilt, -this.wobble * 0.3, k); g.roll -= this.wobble * 0.05;
    both([0.17, 1.36, 1.0], [-1, 0.1, 0], between(2.9, 3.4, glow - 0.05, glow + 0.15));
    const thrill = between(glow, glow + 0.2, pop - 0.04, pop + 0.06), cheer = smooth(pop - 0.02, pop + 0.14, p);
    both(...CHEEKS, thrill); g.roll += 0.02 * Math.sin(p * 62) * thrill; g.brow += 0.4 * thrill;
    both([1.12, 2.25, 0.5], [0, 0.1, 1], cheer);
    g.lid = Math.max(g.lid, cheer); g.happy = Math.max(g.happy, cheer); g.nod -= 0.16 * cheer; g.lean -= 0.05 * cheer; g.hop = 0.12 * cheer * Math.abs(Math.sin(p * 13));
    g.mouth = Math.max(0.3 * shake, hic, 0.5 * thrill, cheer);
    return g;
  }

  /** A value on its way to its goal like something soft: it overshoots and settles. k: how stiff, d: how much it is held back. */
  soft(name, goal, k = 110, d = 13) {
    const s = (this.springs[name] ??= { x: goal, v: 0 }), n = Math.max(1, Math.ceil(this.dt * 150)), h = this.dt / n;
    for (let i = 0; i < n; i++) { s.v += ((goal - s.x) * k - s.v * d) * h; s.x += s.v * h; }
    return s.x;
  }
  move(step) {
    const { joints: j, light, root } = this, t = (this.time += step), dt = (this.dt = step * this.rate);
    if (this.p >= 0) this.p += dt;
    const p = this.p, soft = this.soft.bind(this), swing = name => this.springs[name]?.v ?? 0;
    this.uniforms.uTime.value = t;
    this.gaze = this.gaze.map((g, i) => mix(g, this.eyes[i], 1 - Math.exp(-step * 5)));
    if (this.rnd() < step * 0.7) this.dart = [(this.rnd() - 0.5) * 0.24, (this.rnd() - 0.5) * 0.12]; // eyes never rest quite still
    this.shake = p < 0 ? 0 : smooth(WHEN.shake, 0.55, p) * (1 - smooth(1.62, 1.88, p));
    this.roll(p);

    const g = this.pose(t, p), breath = Math.sin(t * 1.8), { shake } = this, wag = Math.sin(p * 25), beat = Math.abs(Math.sin(p * 12.5));
    root.position.set(shake * wag * 0.06, FLOOR - 0.02 + shake * beat * 0.15 + g.hop, 0);
    root.rotation.z = shake * wag * 0.085;
    const sit = soft("sit", g.sit - 0.04 * shake * beat, 260, 12);
    j.body.scale.set(1 + sit * 0.6 + 0.007 * breath, 1 - sit + 0.008 * breath, 1 + sit * 0.6 + 0.012 * breath);
    j.body.rotation.set(soft("lean", g.lean, 90, 12), 0, soft("roll", g.roll, 90, 9));
    j.head.rotation.set(soft("nod", g.nod + 0.015 * breath, 105, 12), soft("turn", g.turn, 90, 13), soft("tilt", g.tilt - shake * wag * 0.2, 95, 10));
    for (const [side, l] of [[-1, "L"], [1, "R"]]) {
      const to = (name, goal, k, d) => goal.map((v, i) => soft(name + l + i, v, k, d));
      aim(j[`arm${l}`], to("paw", g.paws[side], 150, 14), to("palm", g.palms[side], 110, 15));
      const [kick, yaw] = to("foot", g.feet[side], 190, 12);
      j[`leg${l}`].rotation.set(-1.42 - kick, side * 0.42 + yaw, 0);
      // Ears are light: they swing after the head.
      j[`ear${l}`].rotation.set(soft("flop" + l, -swing("nod") * 0.1 - 0.22 * g.perk, 170, 9), side * 0.24, -side * (0.44 - 0.12 * g.perk) + soft("flap" + l, -swing("tilt") * 0.11 + shake * wag * 0.2, 170, 9));
      this.tails[side < 0 ? 0 : 1].rotation.set(0, 0, soft("tail" + l, -swing("roll") * 0.25 - swing("lean") * 0.1 + shake * wag * 0.35, 120, 7));
    }
    const lid = soft("lid", g.lid, 900, 46), happy = soft("happy", g.happy, 300, 30), brow = soft("brow", g.brow, 200, 17), mouth = clamp(soft("mouth", g.mouth, 260, 19), 0, 1.15);
    const meet = mix(-0.4, 0.5, happy);
    for (const { top, bottom, brow: b, side } of this.lids) {
      top.rotation.x = -mix(1.02 + 0.2 * Math.max(0, brow), meet, clamp(lid));
      bottom.rotation.x = -mix(-1.3, meet, clamp(lid));
      b.position.y = 1.0 + 0.06 * brow;
      b.rotation.set(0, side * 0.3, side * (Math.PI / 2 + 0.05 - 0.15 * brow));
    }
    this.mouth.scale.set(0.6 + 0.4 * mouth, Math.max(0.001, mouth), 1);
    this.mouth.visible = mouth > 0.04;
    light.uLook.value.set(soft("eyeX", this.gaze[0] * 0.45 + this.dart[0] + g.look[0], 420, 34), soft("eyeY", this.gaze[1] * 0.3 + this.dart[1] + g.look[1], 420, 34));
    root.updateMatrixWorld(true);

    const at = (joint, x, y, z, r, i) => { const v = this.push.set(x, y, z).applyMatrix4(joint.matrixWorld); if (i < 6) light.uBalls.value[i].set(v.x, v.y, v.z, r); this.shades[i].position.copy(v); this.shades[i].scale.setScalar(r); };
    at(j.body, 0, 0.88, 0, 0.88, 0); at(j.head, 0, 0.66, 0.06, 0.85, 1);
    at(j.armL, 0, -0.62, 0, 0.27, 2); at(j.armR, 0, -0.62, 0, 0.27, 3); at(j.legL, 0, -0.62, 0, 0.35, 4); at(j.legR, 0, -0.62, 0, 0.35, 5);
    at(j.earL, 0, 0.16, 0, 0.32, 6); at(j.earR, 0, 0.16, 0, 0.32, 7); at(j.body, 0, 1.4, 0, 0.7, 8);
    light.uLag.value.set(-shake * Math.cos(p * 25) * 1.3 - swing("roll") * 0.5, -sit * 2 - shake * Math.cos(p * 25) * Math.sign(wag) * 0.8, 0);

    // ---- the capsules in the dome ----
    if (this.chosen && p > WHEN.out - 0.12) this.chosen.size = Math.max(0.001, 1 - smooth(WHEN.out - 0.12, WHEN.out, p));
    this.tumble(Math.min(dt, 0.05), root.rotation.z + j.body.rotation.z, shake * 62 * Math.sin(p * 25) - g.pat * 14, shake * 58 * Math.cos(p * 23) + g.pat * 16, shake * 40 * Math.sin(p * 17) - g.pat * 9);
    const m = new Matrix4(), s = new Vector3();
    this.balls.forEach((b, i) => { m.compose(b.at, b.turn, s.setScalar(BALL * b.size)); this.halves.forEach(h => h.setMatrixAt(i, m)); });
    this.halves.forEach(h => { h.instanceMatrix.needsUpdate = true; });
    this.door.rotation.x = soft("door", p > WHEN.out - 0.14 && p < 2.6 ? -1.9 : 0, 260, 11);

    if (p > WHEN.veil && this.veil) { this.veil(); this.veil = null; }
    if (p > WHEN.end && this.done) { this.done(); this.done = null; }
  }

  frame(step, camera, focus) {
    this.move(step);
    const p = this.p, near = smooth(1.8, 3.1, p), close = smooth(WHEN.glow, WHEN.pop, p), k = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2)), wideness = camera.aspect;
    const far = Math.max(4.75 / k, 3.05 / (k * wideness)), by = Math.max(3.55 / k, 2.05 / (k * wideness));
    const back = mix(far, by, near) * (1 - 0.1 * close), up = MathUtils.degToRad(mix(5.5, 2, near) + this.gaze[1] * 2 * (1 - near)), side = MathUtils.degToRad(this.gaze[0] * 7 * (1 - near));
    // On a tall phone screen there is room under him for the button.
    const y = mix(1.42 - 0.12 * Math.max(0, 1 - wideness), 1.2, near), z = mix(0.2, 1.1, near), jolt = p > WHEN.pop ? 0.03 * Math.sin(p * 90) * Math.exp(-(p - WHEN.pop) * 5) : 0;
    camera.position.set(Math.sin(side) * back + jolt, y + Math.sin(up) * back, z + Math.cos(side) * Math.cos(up) * back);
    camera.lookAt(jolt, y, z);
    focus.set(camera.position.z + 1.1, camera.position.z + 4.6);
  }

  /** For looking at one moment: p seconds after the press, or below 0 the seconds before it. */
  still(p, tier, habit) {
    this.reset();
    this.time = 0;
    this.springs = {};
    this.habit = { name: habit ?? "wave", at: 0.7 };
    if (p >= 0) this.pull(tier, null);
    for (let t = 0; t < (p >= 0 ? p : -p); t += 1 / 60) this.move(1 / 60);
  }
}
