// The picture of the film: one place, one camera, no cut. Everything in it follows from the second it is at, so it can wait, move on, or be
// looked at anywhere.
import { HalfFloatType, Matrix4, NeutralToneMapping, PerspectiveCamera, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { Act, clamp, mix, patience, shotAt, smooth } from "../kit.js";
import { jar } from "./jar.js";
import { light, OPENS } from "./light.js";
import { mirrors } from "./mirrors.js";
import { moments } from "./moments.js";
import { NEAR } from "./real.js";
import { shore } from "./shore.js";
import { LIGHT_DEVICE, stock } from "./stock.js";
import { tree } from "./tree.js";
import { END, SCENES, when } from "./words.js";
import { World } from "./world.js";

/** What light falls on: times of day, one after the other. */
const HOURS = [
  [0, "night"], [when("mirrors", 4), "night"], [when("mirrors", "end"), "hope"], [when("moments", 1), "lavender"], [when("moments", 5), "lavender"], [when("jar", 1, -1), "quiet"], [when("jar", "end", -0.5), "quiet"],
  [when("jar", "end", 0.5), "tree"], [when("tree", 6), "tree"], [when("chairs", 2), "stars"], [when("sunrise", 0, -1), "stars"], [when("sunrise", 1, 1), "dawn"], [when("sunrise", 3, 2), "sunrise"], [when("sunrise", 6), "morning"], [END + 1, "morning"],
];
/** The last touch: darker corners, a trace of noise so dark colours fade smoothly, and the fade to black. */
const FINISH = {
  uniforms: { tDiffuse: { value: null }, uFade: { value: 1 }, uGold: { value: 0 }, uShape: { value: 1 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFade, uGold, uShape;
    varying vec2 vUv;
    float grain(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec2 p = (vUv - .5) * vec2(min(uShape, 1.2), min(1. / uShape, 1.2));
      vec3 c = texture2D(tDiffuse, vUv).rgb * mix(1., .50, smoothstep(.22, .85, length(p)));
      c = mix(c, vec3(1., .86, .62), uGold) * uFade;
      gl_FragColor = vec4(c + (grain(gl_FragCoord.xy) + grain(gl_FragCoord.yx + 71.) - 1.) / 255., 1.);
    }`,
};

/** Makes the film ready on `canvas`; fails where there is no WebGL 2. `touched(x)` is called when someone touches the picture, x from 0 to 1;
 *  `loaded(x)` as its things arrive. */
export async function film({ canvas, calm, touched, loaded }) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  const stage = { renderer, uniforms: { uPixels: { value: 1 }, uAspect: { value: 1 } } };
  const [goods, limit] = await Promise.all([stock(renderer, loaded), patience()]);
  const act = new Act(stage), world = new World(act, renderer, goods), camera = new PerspectiveCamera(38, 1, 0.08, 9000);
  camera.layers.enable(3);   // what stands there is too far from the water to be seen in it
  const near = Array.from({ length: NEAR }, () => new Vector4(0, 0, 0, 0.1)), tints = near.map(() => new Vector3());
  Object.assign(act.uniforms, { uNear: { value: near }, uNearTint: { value: tints }, uShade: { value: null }, uToShade: { value: new Matrix4().makeScale(0, 0, 0) }, uShadeOn: { value: new Vector4() } });
  const self = {
    act, world, stock: goods, renderer, camera, calm, stages: [],
    /** How much grows: less where the device is small. */
    few: LIGHT_DEVICE ? 0.6 : 1, lantern: { value: 0 }, morning: { value: null },
    /** Sets one of the small lights: 0 the golden one, 1 the tree or what is in the jar, 2 the lantern. */
    lamp(i, x, y, z, size, colour, power) { near[i].set(x, y, z, size); tints[i].fromArray(colour).multiplyScalar(power); },
  };
  self.light = light(self);
  for (const make of [mirrors, moments, jar, tree, shore]) self.stages.push(make(self));

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
  composer.renderTarget1.samples = 0;   // only what is drawn in 3D needs smooth edges
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.5, 0.75, 0.85), finish = new ShaderPass(FINISH);
  [new RenderPass(act.scene, camera), bloom, new OutputPass(), finish].forEach(p => composer.addPass(p));

  // ---- the camera: second; where it is; what it looks at ----
  const cut = when("jar", "end");
  const before = [
    [0, 0, 1.75, 50, 0, 2.1, 6], [when("light", 1), 0, 1.75, 40, 0, 2.1, 6], [OPENS, 0, 1.85, 17.5, 0, 2.2, 6], [OPENS + 6, 0, 1.9, 14.5, 0, 3.1, 0],
    ...self.stages.flatMap(s => s.before ?? []),
  ].sort((a, b) => a[0] - b[0]);
  const after = self.stages.flatMap(s => s.after ?? []).sort((a, b) => a[0] - b[0]);
  const target = new Vector3(), right = new Vector3(), look = { x: 0, y: 0, toX: 0, toY: 0 };
  const frame = T => {
    const t = calm ? still(T) : T, [, x, y, z, a, b, c] = shotAt(t < cut ? before : after, t);
    camera.position.set(x, y, z);
    target.set(a, b, c);
    // Someone looking around: the camera leans a little.
    right.subVectors(target, camera.position);
    const far = right.length();
    right.cross(camera.up).normalize();
    camera.position.addScaledVector(right, look.x * Math.min(0.5, far * 0.05));
    camera.position.y = Math.max(0.35, camera.position.y + look.y * Math.min(0.35, far * 0.03));
    target.addScaledVector(right, look.x * far * 0.075);
    target.y += look.y * far * 0.05;
    camera.lookAt(target);
  };
  /** With reduced motion the camera stands still, and changes place while the picture is dark. */
  const still = T => { const s = SCENES.find(scene => T < scene.to) ?? SCENES.at(-1); return self.stages.find(g => g.id === s.id)?.still ?? (s.id === "light" ? OPENS + 6 : mix(s.from, s.to, 0.5)); };

  // ---- size ----
  let sharp = Math.min(devicePixelRatio, LIGHT_DEVICE ? 1.7 : 2);
  const resize = () => {
    const w = innerWidth, h = innerHeight, aspect = w / h;
    renderer.setPixelRatio(sharp);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(sharp);
    composer.setSize(w, h);
    world.size(w * sharp, h * sharp);
    // An upright phone sees higher instead of narrower.
    camera.aspect = aspect;
    camera.fov = (2 * Math.atan(Math.tan(0.332) * clamp(1.3 / aspect, 1, 1.72)) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    finish.uniforms.uShape.value = aspect;
    stage.uniforms.uAspect.value = aspect;
    stage.uniforms.uPixels.value = (h * sharp) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  };
  addEventListener("resize", resize);
  resize();

  // ---- one picture ----
  let T = 0;
  const picture = whole => {
    act.uniforms.uT.value = T;
    let i = 0;
    while (i < HOURS.length - 2 && T >= HOURS[i + 1][0]) i++;
    const [from, a] = HOURS[i], [to, b] = HOURS[i + 1];
    world.mood(a, b, smooth(from, to, T));
    frame(T);
    for (const t of tints) t.set(0, 0, 0);
    self.light.frame(T);
    for (const s of self.stages) { const on = T >= s.from && T <= s.to; s.show(on); if (on) s.frame(T); }
    const gold = Math.max(0, ...self.stages.map(s => (T >= s.from && T <= s.to ? s.gold?.(T) ?? 0 : 0)));
    finish.uniforms.uGold.value = gold;
    bloom.strength = Math.min(...self.stages.map(s => (T >= s.from && T <= s.to ? s.glare?.(T) ?? 0.5 : 0.5)), 0.5);
    let fade = smooth(0.2, 2, T) * (1 - smooth(END - 7, END - 1.2, T));
    if (calm) for (const s of SCENES) fade *= smooth(0, 1.2, Math.abs(T - s.to));
    finish.uniforms.uFade.value = fade;
    if (whole || eased < 2 || ++turn % 3 === 0) world.look(renderer, act.scene, camera, whole);
    world.mirror(renderer, act.scene, camera);
    composer.render();
  };

  // ---- on a device that can't keep up: fewer pixels, then also less grass ----
  let was = null, slow = 0, frames = 0, eased = 0, turn = 0;
  const pace = () => {
    const now = performance.now(), passed = (now - (was ?? now)) / 1000;
    was = now;
    slow += Math.min(passed, 0.5);
    if (++frames < 45) return;
    if (slow / frames > limit && eased < 4) {
      eased++;
      sharp = Math.max(0.65, sharp * 0.8);
      resize();
      // Blades and flowers stand in no order, so the last ones can be left out.
      act.scene.traverse(({ geometry, userData: { all } }) => { if (all > 20) geometry.instanceCount = Math.ceil(all * [1, 1, 0.7, 0.5, 0.35][eased]); });
    }
    slow = frames = 0;
  };

  // ---- looking around, and touching things ----
  const ray = new Vector3();
  let held = null, dripped = 0, lost = false;
  const point = (e, strength) => {
    const x = (e.clientX / innerWidth) * 2 - 1, y = 1 - (e.clientY / innerHeight) * 2;
    ray.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    act.uniforms.uRay.value.copy(ray);
    act.uniforms.uTouch.value = Math.max(act.uniforms.uTouch.value, strength);
    if (e.pointerType === "mouse") { look.toX = x; look.toY = y; }
    const now = performance.now();
    if (ray.y < -0.02 && (strength >= 1 || now - dripped > 420) && T > OPENS + 3) {
      const far = -camera.position.y / ray.y;
      if (far < 40) { dripped = now; world.drop(camera.position.x + ray.x * far, camera.position.z + ray.z * far, strength >= 1 ? 1 : 0.35); }
    }
  };
  const on = {
    pointerdown: e => { held = [e.clientX, e.clientY, look.toX, look.toY]; point(e, 1); touched(e.clientX / innerWidth); },
    pointermove: e => { if (held && e.pointerType !== "mouse") { look.toX = clamp(held[2] - ((e.clientX - held[0]) / innerWidth) * 2.6, -1.6, 1.6); look.toY = clamp(held[3] + ((e.clientY - held[1]) / innerHeight) * 2, -1, 1); } point(e, 0.7); },
    pointerup: e => { held = null; if (e.pointerType !== "mouse") look.toX = look.toY = 0; },
    pointercancel: () => { held = null; look.toX = look.toY = 0; },
    // Should the graphics card give up, the words go on in front of a plain sky.
    webglcontextlost: () => { lost = canvas.hidden = true; },
  };
  for (const [name, f] of Object.entries(on)) canvas.addEventListener(name, f);
  // What the mirrors will show: this valley as it will be in the morning.
  for (const s of self.stages) s.show(false);
  self.morning.value = world.postcard(renderer, act.scene, 768, 1024, { mood: "sunrise", from: [0, 2.6, -60], to: [6, 9.5, -160], fov: 40 });
  // Everything is sent to the graphics card now, so that no scene starts with a hitch.
  for (const s of self.stages) s.show(true);
  await renderer.compileAsync(act.scene, camera);
  for (const t of Object.values(goods.textures)) renderer.initTexture(t);
  world.look(renderer, act.scene, camera, true);
  world.mirror(renderer, act.scene, camera);

  return {
    /** Draws second `t`; `step` is how many seconds have passed since the last picture, 0 while the film waits. */
    draw(t, step) {
      if (lost) return;
      T = t;
      act.uniforms.uTime.value += step * (calm ? 0.35 : 1) * (self.calmness?.(T) ?? 1);
      const k = 1 - Math.exp(-0.045);
      look.x += (look.toX - look.x) * k;
      look.y += (look.toY - look.y) * k;
      act.uniforms.uTouch.value *= Math.exp(-step * 0.9);
      picture();
      pace();
    },
    /** One moment by itself, looked at from a little to the side: for taking pictures. */
    still(t, x = 0, y = 0) { T = t; act.uniforms.uTime.value = 20 + t; look.x = x; look.y = y; picture(true); picture(true); },
    close() {
      removeEventListener("resize", resize);
      act.dispose();
      world.dispose();
      goods.dispose();
      composer.dispose();
      bloom.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
