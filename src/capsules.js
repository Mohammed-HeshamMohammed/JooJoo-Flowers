// The teddy: press him, a capsule pops out of his tummy, and one of the scenes plays.
import "@fontsource/lora/latin-400-italic.css";
import "@fontsource-variable/fredoka/wght.css";
import { DepthTexture, HalfFloatType, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Vector2, WebGLRenderer, WebGLRenderTarget } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { Focus } from "./focus.js";
import { credits } from "./credits.js";
import { atlasUniforms, GRAIN, loadWords, mix, patience, shotAt } from "./kit.js";
import { pick, PRIZES, TIERS } from "./prizes.js";
import { Teddy } from "./teddy.js";
import face from "./teddy.svg";

const $ = id => document.getElementById(id);
const canvas = $("scene"), body = document.body;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pictures = import.meta.glob("./album/*.webp", { eager: true, import: "default" });

// ---- the capsules found so far, remembered in this browser ----
const found = new Set();
try { JSON.parse(localStorage.getItem("found") ?? "[]").forEach(id => PRIZES.some(p => p.id === id) && found.add(id)); } catch { /* nothing kept */ }
const keep = id => {
  found.add(id);
  try { localStorage.setItem("found", JSON.stringify([...found])); } catch { /* a private window: only until it is closed */ }
};

export async function start() {
  document.title = "Press the teddy";
  document.querySelector('link[rel="icon"]').href = face;
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  } catch {
    body.dataset.mode = "none";
    canvas.hidden = $("controls").hidden = $("veil").hidden = true;
    $("unsupported").hidden = false;
    return;
  }
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const map = await loadWords();
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const camera = new PerspectiveCamera(35, 1, 0.05, 120);
  const stage = { renderer, uniforms: { uPixels: { value: 1 }, uAspect: { value: 1 }, ...atlasUniforms(map) } };
  const teddy = new Teddy(stage);
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(1, 1) }));
  const pass = new RenderPass(teddy.scene, camera), lens = new Focus(camera);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.4, 0.55, 0.3);
  [pass, lens, bloom, new OutputPass(), new ShaderPass(GRAIN)].forEach(p => composer.addPass(p));

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.05, enablePan: false, rotateSpeed: 0.7 });

  // ---- which scene is on ----
  let act = teddy, prize = null, last = null, clock = 0, paused = false, filming = true, pushed = false, turn = 0;
  const mode = name => { body.dataset.mode = name; };
  const setPaused = value => {
    paused = value;
    body.classList.toggle("paused", paused);
    $("pause").setAttribute("aria-label", paused ? "Play" : "Pause");
  };
  const replay = () => { clock = calm ? act.end : 0; act.uniforms.uTime.value = 0; filming = true; setPaused(false); };
  const show = next => {
    if (act !== teddy) act.dispose();
    act = next;
    pass.scene = act.scene;
    bloom.threshold = act.threshold;
    bloom.radius = act.radius;
    controls.enabled = act !== teddy;
    lens.enabled = act === teddy;
    [controls.minDistance, controls.maxDistance] = act.reach;
    [controls.minPolarAngle, controls.maxPolarAngle] = act.polar;
    controls.autoRotateSpeed = act.spin;
    body.classList.remove("open");
    replay();
  };
  const home = back => {
    turn++;
    prize = null;
    teddy.reset();
    show(teddy);
    canvas.setAttribute("aria-label", "A fluffy teddy bear sits on a rug in a bedroom. His tummy is a glass dome full of coloured capsules.");
    $("veil").classList.remove("on");
    mode("home");
    drawAlbum();
    if (back) $("press").focus({ preventScroll: true });
  };
  /** Makes a scene and has the graphics card prepare it, so it starts without a hitch. */
  const ready = async won => { const next = won.make(stage); await renderer.compileAsync(next.scene, camera); return next; };
  const play = (won, next) => {
    prize = won;
    last = won.id;
    show(next);
    keep(won.id);
    body.style.setProperty("--tier", TIERS[won.tier].colour);
    $("tier").textContent = TIERS[won.tier].name;
    $("name").textContent = won.name;
    $("line").textContent = won.line;
    canvas.setAttribute("aria-label", `${won.name}: ${won.seen ?? "made of the words “I love you” in many languages"}.`);
    $("veil").classList.remove("on");
    mode("act");
    drawAlbum();
    $("back").focus({ preventScroll: true });
  };
  /** Goes to a scene that is chosen, not drawn: from the album or a link. */
  const visit = async (won, push) => {
    const mine = ++turn, next = await ready(won);
    if (mine !== turn) return next.dispose();
    if (push) enter(won);
    play(won, next);
  };
  // A scene has its own address (…/#rose), so the phone's back button returns to the teddy instead of leaving the page.
  const enter = won => { try { history[pushed || prize ? "replaceState" : "pushState"](null, "", `#${won.id}`); pushed = true; } catch { /* not possible in this window */ } };
  const leave = () => {
    if (pushed) return history.back();
    try { history.replaceState(null, "", "#teddy"); } catch { /* same */ }
    home(true);
  };
  const linked = () => PRIZES.find(p => `#${p.id}` === location.hash);
  addEventListener("popstate", () => { pushed = false; const p = linked(); if (p) visit(p); else if (location.hash && location.hash !== "#through-my-eyes") home(true); });

  const pull = async () => {
    if (body.dataset.mode !== "home") return;
    const mine = ++turn, won = pick(found, last);
    mode("pull");
    body.style.setProperty("--tier", TIERS[won.tier].colour);
    try {
      const [next] = await Promise.all([ready(won), calm ? null : teddy.pull(won.tier, () => $("veil").classList.add("on"))]);
      if (mine !== turn) return next.dispose();
      enter(won);
      play(won, next);
    } catch (error) {
      console.error(error);
      home();
    }
  };

  // ---- the album ----
  const drawAlbum = () => {
    $("count").textContent = `${found.size}/${PRIZES.length}`;
    $("shelf").replaceChildren(...PRIZES.map(p => {
      const has = found.has(p.id), item = document.createElement("li"), card = document.createElement("button"), picture = document.createElement("span"), text = document.createElement("span"), tier = document.createElement("small");
      card.type = "button";
      card.className = "card";
      card.disabled = !has;
      card.style.setProperty("--tier", TIERS[p.tier].colour);
      picture.className = "picture";
      if (has) picture.style.backgroundImage = `url(${pictures[`./album/${p.id}.webp`]})`;
      else picture.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18" /></svg>';
      text.className = "text";
      tier.textContent = TIERS[p.tier].name;
      text.append(has ? p.name : "Not found yet", tier);
      card.append(picture, text);
      card.onclick = () => { $("album").close(); visit(p, true); };
      item.append(card);
      return item;
    }));
  };
  $("album").append(credits());
  $("open").onclick = () => $("album").showModal();
  $("close").onclick = () => $("album").close();
  $("album").onclick = e => { if (e.target === $("album")) $("album").close(); };

  // ---- buttons, keys and presses ----
  $("press").onclick = pull;
  $("back").onclick = leave;
  $("pause").onclick = () => setPaused(!paused);
  $("replay").onclick = replay;
  // Taking hold of a scene at any moment hands the camera over; the scene goes on.
  controls.addEventListener("start", () => { filming = false; });
  addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || $("album").open || !prize) return;
    if (e.key === "r" || e.key === "R") replay();
    if (e.key === "Escape") leave();
    if (e.key === " " && e.target === body) { e.preventDefault(); setPaused(!paused); }
  });
  const where = e => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
  let down = null;
  canvas.addEventListener("pointermove", e => { teddy.look(...where(e)); canvas.classList.toggle("over", act === teddy && teddy.hit(...where(e), camera)); });
  canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; teddy.look(...where(e)); teddy.touch(act === teddy && teddy.hit(...where(e), camera)); });
  for (const over of ["pointerup", "pointercancel", "pointerleave"]) canvas.addEventListener(over, () => teddy.touch(false));
  canvas.addEventListener("pointerup", e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 12) return;
    if (body.dataset.mode === "pull") teddy.hurry();
    else if (act === teddy && teddy.hit(...where(e), camera)) pull();
  });

  // ---- drawing ----
  let sharp = Math.min(devicePixelRatio, 2);
  const resize = () => {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(sharp);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(sharp);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    stage.uniforms.uAspect.value = w / h;
    stage.uniforms.uPixels.value = (h * sharp) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  };
  addEventListener("resize", resize);
  resize();

  const film = () => {
    const [, y, z, far, side, up, narrow, x = 0] = shotAt(act.shots, clock);
    const back = far * (1 + narrow * (1 / Math.min(1, camera.aspect * 1.05) - 1)), a = (side * Math.PI) / 180, e = (up * Math.PI) / 180;
    controls.target.set(x, y, z);
    camera.position.set(x + Math.sin(a) * Math.cos(e) * back, y + Math.sin(e) * back, z + Math.cos(a) * Math.cos(e) * back);
    camera.lookAt(controls.target);
  };
  let before = 0, slow = 0, frames = 0, limit = 1;
  patience().then(value => { limit = value; });
  const draw = now => {
    const passed = (now - before) / 1000, step = Math.min(passed, 0.05);
    before = now;
    if (act === teddy) {
      teddy.frame(calm ? 0 : step, camera, lens.focus);
      bloom.strength = teddy.bloom[0];
    } else {
      if (!paused) {
        clock = Math.min(act.end, clock + step);
        act.uniforms.uTime.value += calm ? 0 : step;
      }
      act.uniforms.uT.value = clock;
      if (filming) film();
      if (filming && clock >= act.end) filming = false;
      controls.autoRotate = !filming && !calm && !paused && clock >= act.end;
      if (!filming) controls.update(step);
      act.tick?.(clock, step, camera);
      body.classList.toggle("open", clock > act.end - 1.5);
      // Close by, letters are large and would drown in their own glow.
      bloom.strength = mix(...act.bloom, Math.min(1, camera.position.distanceTo(controls.target) / 11));
    }
    composer.render();
    // On a device that can't keep up, draw fewer pixels.
    if (passed < 0.5) { slow += passed; frames++; }
    if (frames === 50) {
      if (slow / frames > limit && sharp > 0.8) { sharp = Math.max(0.75, sharp * 0.78); teddy.lighter(); resize(); }
      slow = frames = 0;
    }
  };

  const first = linked();
  if (first) await visit(first);
  else { await renderer.compileAsync(teddy.scene, camera); home(); }
  renderer.setAnimationLoop(draw);
  if (import.meta.env.DEV) {
    const freeze = () => renderer.setAnimationLoop(null);
    window.stage = {
      async at(id, t) { // one still picture: second t of a scene
        freeze();
        if (prize?.id !== id) await visit(PRIZES.find(p => p.id === id));
        clock = t; act.uniforms.uTime.value = t; paused = filming = true;
        draw(before); draw(before);
      },
      teddy(p, tier = "epic", habit) { freeze(); if (act !== teddy) home(); teddy.still(p, tier, habit); draw(before + 1e-3); },
      controls, camera, renderer, draw: () => draw(before),
    };
  }
}
