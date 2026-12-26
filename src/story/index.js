// "Through My Eyes": a short film about five and a half minutes long, and its last screen.
import "@fontsource/amiri/arabic-400.css";
import "./film.css";
import { smooth } from "../kit.js";
import { film } from "./film.js";
import { play } from "./player.js";
import { ending } from "./script.js";
import { Sound } from "./sound.js";
export { fetchAhead } from "./stock.js";
import { END, TITLE, when } from "./words.js";

/** The sky behind the picture. Where nothing can be drawn in 3D it is all there is, and the words go on in front of it. */
function plainSky() {
  const sky = document.createElement("div");
  sky.id = "film-sky";
  return { sky, draw(T) { sky.style.setProperty("--day", smooth(when("sunrise"), when("sunrise", 4), T).toFixed(3)); sky.style.opacity = smooth(0, 4, T) * (1 - smooth(END - 7, END - 1.2, T)); }, still(T) { this.draw(T); }, close() {} };
}
const SILENCE = { muted: true, frame() {}, wait() {}, mute() {}, touch() {}, close() {} };

/** Tells the story. `audio`: an AudioContext made while someone pressed a button, or null; `ready` is called when the film begins.
 *  `loaded` hears how much of it is here, from 0 to 1. Resolves with the last screen, still black, when its light was touched. */
export async function tell({ audio, calm, ready, loaded }) {
  document.title = TITLE;
  const sound = audio ? new Sound(audio) : SILENCE, plain = plainSky(), canvas = document.createElement("canvas");
  canvas.id = "film-canvas";
  document.body.append(plain.sky, canvas);
  // A browser may keep the sound back until the page is touched.
  const wake = () => sound.wait(false);
  addEventListener("pointerdown", wake, { once: true });
  let view = plain;
  try { view = await film({ canvas, calm, touched: x => sound.touch(x), loaded }); } catch (error) { console.warn(error); canvas.hidden = true; }
  ready();
  // The light is already there, on the page before: the film begins where it appears.
  const how = await play({ view: { ...view, draw(T, step) { if (canvas.hidden) plain.draw(T); view.draw(T, step); } }, sound, calm, T: 2.2 }), last = ending(how);
  removeEventListener("pointerdown", wake);
  sound.close();
  view.close();
  plain.sky.remove();
  canvas.remove();
  return last;
}
