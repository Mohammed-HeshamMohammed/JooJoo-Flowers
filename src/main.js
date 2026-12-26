// The first page asks one question. Whoever is here for the first time sees the story, and the teddy after it; everyone else goes straight to him.
import "@fontsource/cormorant-garamond/latin-500-italic.css";
import "./style.css";
import "./welcome.css";

const body = document.body, page = document.getElementById("welcome"), note = document.getElementById("note"), STORY = "#through-my-eyes";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const teddy = () => import("./capsules.js"), story = () => import("./story/index.js");
const address = (how, hash) => { try { history[how](null, "", hash); } catch { /* not possible in this window */ } };
const shade = colour => { document.querySelector('meta[name="theme-color"]').content = colour; };
/** A dark page fades, and what is behind it appears. */
const lift = dark => { dark.classList.add("lifted"); setTimeout(() => dark.remove(), 2000); };

async function toTeddy(dark) {
  body.dataset.mode = "start";
  shade("#2c2340");
  await (await teddy()).start();
  if (dark) lift(dark);
}

async function fromTheBeginning() {
  // A browser lets a page make sound only if it asks while a button is being pressed.
  let audio = null;
  // An iPhone that is set to silent plays films with sound, but only if it is told that this is one.
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; audio = new AudioContext(); audio.resume(); } catch { /* then without sound */ }
  page.classList.add("chosen");
  body.dataset.mode = "story";
  address(location.hash ? "replaceState" : "pushState", STORY);
  const wait = setTimeout(() => page.classList.add("waiting"), 5000);
  const last = await (await story()).tell({ audio, calm, ready: () => { clearTimeout(wait); lift(page); }, loaded: x => page.style.setProperty("--loaded", x) });
  address("replaceState", "#teddy");
  await toTeddy(last);
}

/** Runs what was chosen. If it can't be loaded, the question comes back. */
const choose = what => async () => {
  try { await what(); } catch (error) {
    console.error(error);
    if (!page.isConnected) return location.reload();
    page.classList.remove("chosen", "waiting", "lifted");
    body.dataset.mode = "welcome";
    note.textContent = "That didn’t load. Please check your connection and try once more.";
  }
};

if (body.dataset.mode === "start") { page.remove(); toTeddy(); } // a link to the teddy, or to one of his capsules
else {
  document.getElementById("first").onclick = choose(fromTheBeginning);
  document.getElementById("again").onclick = choose(async () => { address(location.hash ? "replaceState" : "pushState", "#teddy"); await teddy(); lift(page); await toTeddy(); });
  // While someone reads the question, what they will probably need next is fetched.
  const been = () => { try { return localStorage.getItem("found") !== null; } catch { return false; } };
  (window.requestIdleCallback ?? (f => setTimeout(f, 800)))(async () => {
    if (navigator.connection?.saveData) return;
    try { if (been()) await teddy(); else (await story()).fetchAhead(); } catch { /* then when it is needed */ }
  });
}
// The phone's back button leads back to the question.
addEventListener("popstate", () => { if (!location.hash || location.hash === STORY) location.reload(); });
