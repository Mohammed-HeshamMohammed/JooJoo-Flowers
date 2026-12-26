// The film's clock, and what someone can do with it: let it wait, glide on to the next line or back to the last, or leave.
import { clamp } from "../kit.js";
import { Script } from "./script.js";
import { END, when } from "./words.js";

/** Plays the film from second `T` on: `view` draws, `sound` plays. Resolves when it is over, or was skipped. */
export function play({ view, sound, calm, T = 0 }) {
  return new Promise(over => {
    let paused = false, goal = null, last = null, request = 0;
    const script = new Script({ calm, next: () => glide(1), pause: () => wait(!paused), mute: () => mute(!sound.muted), skip: () => finish(true) });
    const wait = value => { paused = value; script.paused(paused); sound.wait(paused || document.hidden); watch(); };
    // Nobody touches a film: the phone has to be asked not to go to sleep while it plays.
    let awake = null, ended = false;
    const watch = async () => {
      const wanted = () => !paused && !document.hidden && !ended;
      if (!wanted()) { awake?.release().catch(() => {}); awake = null; return; }
      if (awake && !awake.released) return;
      try { const lock = await navigator.wakeLock?.request("screen"); if (wanted()) awake = lock; else lock?.release(); } catch { /* then it may */ }
    };
    const mute = value => { sound.mute(value); script.muted(value); };
    const glide = way => {
      const to = script.beside(T, way);
      if (to === null) return;
      wait(false);
      goal = way > 0 ? to : null;
      if (way < 0) T = to;
    };
    const frame = now => {
      request = requestAnimationFrame(frame);
      const step = paused ? 0 : Math.min((now - (last ?? now)) / 1000, 0.05), rate = goal === null ? 1 : clamp((goal - T) * 1.9, 1, 11);
      last = now;
      T = Math.min(END, T + step * rate);
      if (goal !== null && T >= goal - 0.05) goal = null;
      if (!paused) sound.frame(T, rate);
      script.show(T);
      view.draw(T, step);
      if (T >= END) finish(false);
    };
    const keys = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowRight") glide(1);
      else if (e.key === "ArrowLeft") glide(-1);
      else if (e.key === "m" || e.key === "M") mute(!sound.muted);
      else if (e.key === "Escape") finish(true);
      else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); wait(!paused); }
    };
    // Out of sight the picture stands still by itself; the sound has to be told.
    const away = () => { sound.wait(paused || document.hidden); watch(); };
    const finish = skipped => {
      ended = true;
      watch();
      cancelAnimationFrame(request);
      removeEventListener("keydown", keys);
      document.removeEventListener("visibilitychange", away);
      script.remove();
      over({ skipped });
    };
    addEventListener("keydown", keys);
    document.addEventListener("visibilitychange", away);
    script.enter();
    watch();
    request = requestAnimationFrame(frame);
    if (import.meta.env.DEV) window.film = { END, when, at(t, x, y) { cancelAnimationFrame(request); script.show(t); view.still(t, x, y); }, go(t) { T = t; }, get T() { return T; } };
  });
}
