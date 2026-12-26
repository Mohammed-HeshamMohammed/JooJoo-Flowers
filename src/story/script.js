// The words on the screen, the three quiet buttons, and the last screen.
import { OPENS } from "./light.js";
import { LAST, LINES, TITLE, when } from "./words.js";

const make = (tag, attributes = {}, ...children) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attributes)) k === "class" ? (e.className = v) : e.setAttribute(k, v); e.append(...children); return e; };
const icon = (...paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths.join("")}</svg>`;

export class Script {
  constructor({ calm, next, pause, mute, skip }) {
    this.root = make("div", { id: "film", ...(calm && { class: "calm" }) });
    this.words = make("div", { id: "words", "aria-live": "polite" });
    this.title = make("h1", { id: "film-title" }, TITLE);
    this.buttons = make("div", { id: "film-buttons" });
    const button = (label, html, press) => { const b = make("button", { type: "button", "aria-label": label }); b.innerHTML = html; b.onclick = press; this.buttons.append(b); return b; };
    this.pause = button("Pause", icon('<path class="when-playing" d="M8.5 6v12M15.5 6v12" />', '<path class="when-paused" d="M9 6l9 6-9 6z" />'), pause);
    this.mute = button("Sound", icon('<path d="M4 9.5v5h3.5l5 4v-13l-5 4z" />', '<path class="when-heard" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />', '<path class="when-muted" d="M16 9.5l5 5M21 9.5l-5 5" />'), mute);
    this.mute.setAttribute("aria-pressed", "true");
    button("Skip the film", "Skip", skip);
    this.words.onclick = next;
    this.root.append(this.words, this.title, this.buttons);
    this.line = null;
    // The buttons keep out of the picture until someone moves.
    this.wake = () => { this.root.classList.add("awake"); clearTimeout(this.sleep); this.sleep = setTimeout(() => this.root.classList.remove("awake"), 3500); };
    for (const name of ["pointermove", "pointerdown", "keydown"]) addEventListener(name, this.wake);
  }
  enter() { document.body.append(this.root); this.wake(); }
  paused(value) { this.root.classList.toggle("paused", value); this.pause.setAttribute("aria-label", value ? "Play" : "Pause"); }
  muted(value) { this.root.classList.toggle("muted", value); this.mute.setAttribute("aria-pressed", String(!value)); }
  /** The second at which the line after (or before) this moment begins. */
  beside(T, way) {
    const starts = [...LINES.map(l => l.from), OPENS + 5.6, when("chairs", "end", -6), when("sunrise", "end", -3)].sort((a, b) => a - b);
    if (way > 0) return starts.find(s => s > T + 0.3) ?? null;
    return starts.filter(s => s < T - 1.8).at(-1) ?? 0;
  }
  show(T) {
    this.title.classList.toggle("on", T > OPENS + 5.2 && T < OPENS + 11);
    const line = LINES.find(l => T >= l.from && T < l.to) ?? null;
    this.root.classList.toggle("high", T >= when("chairs") + 1);
    if (line === this.line) return;
    this.line = line;
    this.root.classList.toggle("speaking", !!line);
    for (const old of this.words.children) { old.classList.remove("on"); setTimeout(() => old.remove(), 1400); }
    if (!line) return;
    const p = make("p", line.arabic ? { lang: "ar", dir: "rtl" } : {});
    line.text.split(" ").forEach((word, i) => { const s = make("span", { style: `--i:${i}` }, word); p.append(i ? " " : "", s); });
    this.words.append(p);
    p.offsetWidth; // so the change is seen
    p.classList.add("on");
  }
  remove() { clearTimeout(this.sleep); for (const name of ["pointermove", "pointerdown", "keydown"]) removeEventListener(name, this.wake); this.root.remove(); }
}

/** The last screen: only its three lines. After a while a small light below them shows that there is a way on; resolves when it is taken. */
export function ending({ skipped }) {
  return new Promise(go => {
    const light = make("button", { type: "button", class: "ember", "aria-label": "Continue" }), root = make("main", { id: "ending" }, ...LAST.map((line, i) => make("p", { style: `--i:${i}` }, line)), light);
    let open = false;
    const wait = setTimeout(() => show(), skipped ? 2600 : 13000);
    const show = () => { clearTimeout(wait); open = true; root.classList.add("open"); light.focus({ preventScroll: true }); };
    // Whoever is in a hurry sees everything with the first touch, and goes on with the second.
    root.onclick = () => { if (!open) return show(); root.onclick = null; root.classList.add("leaving"); go(root); };
    document.body.append(root);
    root.offsetWidth; // so the change is seen
    root.classList.add("on", ...(skipped ? ["quick"] : []));
  });
}
