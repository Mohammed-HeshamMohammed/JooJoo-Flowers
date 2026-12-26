// Everything that is heard is made here, while it plays: a soft piano, long held chords, wind and water. There are no recordings to load.
// The music belongs to the film's seconds: `frame(T)` plays what falls between the last picture and this one, so it waits and moves on with the film.
import { clamp, mix, random } from "../kit.js";
import { OPENS } from "./light.js";
import { END, SCENES, when } from "./words.js";

const hz = note => 440 * 2 ** ((note - 69) / 12);

/** The held chords, as note numbers (69 is the A of a tuning fork): the bass first. */
const CHORDS = {
  D: [38, 50, 57, 64, 66], "D/F#": [42, 50, 57, 62, 66], G: [43, 50, 59, 62, 66], A: [45, 52, 59, 61, 64], "A/C#": [37, 52, 57, 61, 64],
  Asus: [45, 52, 57, 62, 64], Bm: [47, 54, 57, 62, 66], Em: [40, 55, 59, 62, 66], "F#m": [42, 52, 57, 61, 64], open: [38, 45, 50, 57],
};
// One row is one bar of four beats: its chord, then the right hand as beat, note, beat, note. A scene's bars share its length, whatever that is.
// `left`: how the left hand plays; `held`: how loud and how bright the held chord is.
const SCORE = {
  mirrors: { left: "still", held: [0.75, 700], bars: [
    ["Bm", 1, 78, 3, 74], ["G", 1.5, 71], ["D/F#", 1, 69, 2.5, 76], ["A", 1, 73], ["Em", 1, 74, 2.5, 71],
    ["G", 1, 69, 3, 71], ["Bm", 1, 74, 2.5, 78], ["A", 0.5, 76, 2.5, 73], ["G", 1, 74, 2, 78, 3, 81], ["D", 0.5, 78, 2, 76, 3, 74],
  ] },
  moments: { left: "box", held: [0.55, 1100], bars: [
    ["G", 0, 71, 0.5, 74, 1, 78, 2, 76, 3, 74], ["A", 0, 76, 1, 73, 1.5, 76, 2.5, 81], ["F#m", 0, 81, 1, 78, 2, 76, 3, 73], ["Bm", 0, 74, 1.5, 78, 2.5, 71],
    ["G", 0, 71, 0.5, 74, 1, 78, 2, 81, 3, 78], ["A", 0, 76, 1.5, 81, 2.5, 83], ["D", 0, 81, 1, 78, 2, 76, 3, 74], ["D", 1, 69, 2, 74],
    ["Em", 0, 79, 1, 78, 2, 76, 3, 71], ["D/F#", 0, 78, 1, 76, 2, 74, 3, 69], ["G", 0, 71, 1, 74, 2.5, 78], ["A", 0, 76, 2, 73],
  ] },
  jar: { left: "still", held: [0.65, 800], bars: [
    ["Bm", 1, 78], ["F#m", 1, 76, 2.5, 73], ["G", 1, 74, 3, 71], ["D", 1, 69, 2.5, 74], ["Em", 1, 79, 2.5, 78],
    ["Bm", 0.5, 78, 2, 74], ["G", 1, 71, 2, 74, 3, 78], ["D/F#", 1, 81, 3, 78], ["Em", 1, 76, 2, 79, 3, 83], ["Asus", 0, 81, 2, 76],
  ] },
  tree: { left: "roll", held: [1, 1300], bars: [
    ["D", 1, 78, 3, 76], ["A/C#", 0.5, 76, 1.5, 73, 2.5, 69], ["Bm", 0, 74, 1.5, 78, 2.5, 81], ["F#m", 0, 78, 2, 76],
    ["G", 0, 74, 1.5, 71, 2.5, 74], ["D/F#", 0, 69, 1.5, 74, 2.5, 78], ["Em", 0, 79, 1.5, 78, 2.5, 76], ["A", 0, 76, 2, 71, 3, 73],
    ["D", 0, 74, 1.5, 78, 2.5, 81], ["G", 0, 83, 1.5, 81, 2.5, 78], ["Em", 0, 79, 1, 78, 2, 76, 3, 74], ["A", 0, 76, 2, 73],
  ] },
  chairs: { left: "slow", held: [0.5, 650], bars: [
    ["G", 1, 74], ["D/F#", 1, 69], ["Em", 1, 71, 3, 67], ["D", 1, 66], ["G", 1, 71, 2.5, 74], ["D/F#", 1, 78], ["Em", 1, 76, 3, 71], ["Asus", 1, 69], ["A", 0, 73],
    // The long pause: hardly anything.
    ["D", 0, 74], ["D", 2, 69], ["D", 2, 76], ["D"],
  ] },
  sunrise: { left: "roll", held: [1, 1700], bars: [
    ["G", 2, 74], ["A", 1, 76, 3, 73], ["Bm", 1, 74, 2.5, 78], ["D/F#", 0, 81, 2, 78], ["G", 0, 83, 1.5, 81, 2.5, 78], ["D/F#", 0, 81, 1.5, 78, 2.5, 74],
    ["Em", 0, 79, 1.5, 78, 2.5, 76], ["A", 0, 76, 2, 73, 3, 76], ["G", 0, 74, 1, 78, 2, 83], ["A", 0, 81, 2, 76], ["D", 0, 78, 2, 74, 3, 81], ["D", 0, 86],
  ] },
};
/** The left hand: beat, which note of the chord, how loud. */
const LEFT = {
  still: [[0, 0, 0.34], [2, 2, 0.15]], slow: [[0, 0, 0.26], [2, 3, 0.10]],
  roll: [[0, 0, 0.36], [0.5, 1, 0.17], [1, 2, 0.17], [1.5, 3, 0.18], [2, 4, 0.18], [3, 3, 0.14]],
  box: [[0, 0, 0.28], [0, 1, 0.08], [0.5, 3, 0.07], [1, 2, 0.07], [1.5, 4, 0.08], [2, 3, 0.07], [2.5, 2, 0.06], [3, 4, 0.08], [3.5, 3, 0.06]],
};

/** Every note of the film { t, note, power, voice }, and every held chord { t, chord, power, bright }, in order. */
function write() {
  const rnd = random(12), notes = [], held = [{ t: 2.5, chord: "open", power: 0.55, bright: 420 }, { t: OPENS - 0.2, chord: "D", power: 1, bright: 900 }];
  const play = (t, note, power, voice = "piano") => notes.push({ t: t + (rnd() - 0.5) * 0.024, note, power: power * (0.92 + 0.16 * rnd()), voice });
  // The first dark: single notes. Then the light opens, with a chord that rolls upwards, and the title has the first line of the tune.
  for (const [t, note] of [[5, 69], [9.6, 74], [14.2, 76], [18.6, 69], [22.8, 78]]) play(t, note, 0.26);
  [38, 45, 50, 57, 62, 66, 69, 74, 78].forEach((note, i) => play(OPENS + i * 0.075, note, 0.30 - i * 0.012));
  for (const [t, note] of [[4.6, 78], [6.8, 76], [8.6, 74], [10.6, 69]]) play(OPENS + t, note, 0.32);
  for (const [id, { left, held: [power, bright], bars }] of Object.entries(SCORE)) {
    const s = SCENES.find(scene => scene.id === id), bar = (s.to - s.from) / bars.length, beat = bar / 4;
    bars.forEach(([chord, ...tune], i) => {
      const t = s.from + i * bar, c = CHORDS[chord], quiet = tune.length ? 1 : 0;
      held.push({ t, chord, power, bright });
      for (const [b, k, p] of LEFT[left]) if (quiet || !b) play(t + b * beat, c[k] + (left === "box" && k ? 12 : 0), p * (id === "chairs" && i > 8 ? 0.6 : 1), left === "box" && k ? "box" : "piano");
      for (let k = 0; k < tune.length; k += 2) play(t + tune[k] * beat, tune[k + 1], (id === "chairs" ? 0.26 : 0.36) * (k ? 0.9 : 1));
    });
  }
  // Now and then a clear, high sound, as if glass were touched: among the mirrors, and in the tree.
  for (const id of ["mirrors", "tree"]) for (let t = when(id) + 3; t < when(id, "end") - 3; t += 2.2 + 3.4 * rnd()) play(t, [86, 88, 90, 93, 95][Math.floor(rnd() * 5)], 0.045, "glass");
  return { notes: notes.sort((a, b) => a.t - b.t), held: held.sort((a, b) => a.t - b.t) };
}

/** How loud wind and water are, by the second of the film. */
const WIND = [[0, 0], [6, 0.25], [OPENS, 0.35], [OPENS + 2, 0.7], [when("mirrors", 2), 0.75], [when("moments"), 0.35], [when("jar", 2), 0.3], [when("tree", 1), 0.45], [when("chairs", 1), 0.55], [when("chairs", "end"), 0.6], [when("sunrise", 3), 0.3], [END, 0.25]];
const WATER = [[0, 0], [OPENS, 0], [OPENS + 3, 0.6], [when("mirrors", 1), 0.35], [when("jar", "end"), 0.3], [when("tree", 3), 0.6], [when("chairs", 1), 0.9], [END, 0.9]];
const level = (rows, T) => { let i = 0; while (i < rows.length - 2 && T > rows[i + 1][0]) i++; return mix(rows[i][1], rows[i + 1][1], clamp((T - rows[i][0]) / (rows[i + 1][0] - rows[i][0]))); };

export class Sound {
  /** `now` is the moment new sounds are placed at; only a test needs to give it. */
  constructor(ctx, now = () => ctx.currentTime) {
    const rnd = random(7), rate = ctx.sampleRate;
    Object.assign(this, { ctx, now, ...write(), next: 0, last: null, muted: false, waiting: false, chord: null, voices: null, tuned: -1, rung: -1 });
    // Everything goes through one volume. It is low enough that many notes at once stay clear of the limit.
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(ctx.destination);
    // The room: noise that dies away over four seconds, its high part first.
    const room = ctx.createConvolver(), long = Math.round(rate * 4.2), hall = ctx.createBuffer(2, long, rate);
    for (let c = 0; c < 2; c++) { const d = hall.getChannelData(c); let low = 0; for (let i = 0; i < long; i++) { const u = i / long, dull = mix(0.55, 0.06, Math.sqrt(u)); low += ((rnd() * 2 - 1) - low) * dull; d[i] = low * Math.exp(-6.2 * u) * Math.min(1, i / (rate * 0.02)) / Math.sqrt(dull); } }
    room.buffer = hall;
    this.room = ctx.createGain();
    this.room.gain.value = 0.9;
    this.room.connect(room).connect(this.out);
    // Partials of a string: how strong each is.
    const parts = [0, 1, 0.46, 0.26, 0.13, 0.08, 0.04, 0.025, 0.012];
    this.string = ctx.createPeriodicWave(new Float32Array(parts.length), new Float32Array(parts));
    // Noise, from which wind, water and the felt of the hammers are cut. Its end runs into its beginning.
    const n = rate * 8, over = rate, air = (this.air = ctx.createBuffer(2, n, rate));
    for (let c = 0; c < 2; c++) { const d = air.getChannelData(c), raw = new Float32Array(n + over); let low = 0; for (let i = 0; i < raw.length; i++) { low = low * 0.965 + (rnd() * 2 - 1) * 0.16; raw[i] = low; } for (let i = 0; i < n; i++) { const k = Math.min(1, i / over); d[i] = i < over ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i]; } }
    const stream = (type, frequency, q) => {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = air; source.loop = true;
      filter.type = type; filter.frequency.value = frequency; filter.Q.value = q;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.out);
      source.start(0, rnd() * 5);
      return { filter, gain, source };
    };
    this.wind = stream("bandpass", 420, 0.7);
    this.water = stream("bandpass", 950, 0.9);
    this.setVolume();
  }

  setVolume() {
    const on = !this.muted && !this.waiting;
    this.out.gain.setTargetAtTime(on ? 0.42 : 0, this.now(), on ? 0.5 : 0.18);
    clearTimeout(this.rest);
    // Once it is quiet, let the phone rest.
    if (!on) this.rest = setTimeout(() => this.ctx.suspend?.(), 1200);
    else if (this.ctx.state !== "running") this.ctx.resume?.().catch(() => {});
  }
  mute(value) { this.muted = value; this.setVolume(); }
  /** While the film waits, so does the sound. */
  wait(value) { if (this.over) return; this.waiting = value; this.setVolume(); }

  // ---- instruments ----
  /** Sends a sound to the ear and into the room. */
  send(node, pan, wet) {
    const side = this.ctx.createStereoPanner(), far = this.ctx.createGain();
    side.pan.value = clamp(pan, -0.8, 0.8);
    far.gain.value = wet;
    node.connect(side);
    side.connect(this.out);
    side.connect(far).connect(this.room);
  }
  /** One tone that fades: a frequency, how loud, how long. */
  tone(at, frequency, power, long, into) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = frequency;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(power, at + 0.004);
    g.gain.setTargetAtTime(0, at + 0.004, long / 5);
    o.connect(g).connect(into);
    o.start(at);
    o.stop(at + long * 1.4);
  }
  piano(at, note, power) {
    const { ctx } = this, f = hz(note), long = clamp(8 - (note - 38) * 0.085, 2.6, 8), out = ctx.createGain(), dull = ctx.createBiquadFilter();
    // One channel throughout: a note that changed from two to one when the felt has gone quiet would jump.
    out.channelCount = 1;
    out.channelCountMode = "explicit";
    dull.type = "lowpass";
    dull.Q.value = 0.1;
    dull.frequency.setValueAtTime(Math.min(7000, f * (2.4 + 7 * power)), at);
    dull.frequency.setTargetAtTime(f * 1.4, at + 0.02, long * 0.16);
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(power, at + 0.009);
    out.gain.setTargetAtTime(power * 0.42, at + 0.012, 0.17);
    out.gain.setTargetAtTime(0, at + 0.6, long / 5);
    for (const cents of [-1.5, 1.8]) {
      const o = ctx.createOscillator();
      o.setPeriodicWave(this.string);
      o.frequency.value = f;
      o.detune.value = cents;
      o.connect(dull);
      o.start(at);
      o.stop(at + 0.6 + long * 1.3);
    }
    dull.connect(out);
    if (power > 0.2) { // the felt touching the string
      const felt = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain();
      felt.buffer = this.air;
      low.type = "lowpass"; low.frequency.value = 620;
      g.gain.setValueAtTime(power * 0.22, at);
      g.gain.setTargetAtTime(0, at + 0.004, 0.022);
      felt.connect(low).connect(g).connect(out);
      felt.start(at, 1 + (note % 7) * 0.5, 0.2);
    }
    this.send(out, (note - 62) / 60, 0.42);
  }
  box(at, note, power) { const g = this.ctx.createGain(), f = hz(note); this.tone(at, f, power, 1.9, g); this.tone(at, f * 3.98, power * 0.22, 0.5, g); this.send(g, (note - 74) / 30, 0.6); }
  glass(at, note, power) { const g = this.ctx.createGain(), f = hz(note); this.tone(at, f, power, 3.2, g); this.tone(at, f * 2.76, power * 0.34, 1.4, g); this.tone(at, f * 5.4, power * 0.10, 0.5, g); this.send(g, Math.sin(note * 7.3) * 0.7, 1); }
  /** A breath of air that rises and falls: when the light opens, and on the way into the gold. */
  swell(at, up, down, power) {
    const { ctx } = this, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.air; s.loop = true;
    f.type = "bandpass"; f.Q.value = 0.8;
    f.frequency.setValueAtTime(300, at);
    f.frequency.exponentialRampToValueAtTime(2400, at + up);
    f.frequency.exponentialRampToValueAtTime(500, at + up + down);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(power, at + up);
    g.gain.exponentialRampToValueAtTime(0.0001, at + up + down);
    s.connect(f).connect(g);
    this.send(g, 0, 0.5);
    s.start(at, 2);
    s.stop(at + up + down + 0.1);
  }
  /** Lets the held chord go and takes the next one. */
  hold(next) {
    const at = this.now();
    if (this.voices) { const { g, all } = this.voices; g.gain.setTargetAtTime(0, at, 1.15); all.forEach(o => o.stop(at + 8)); }
    this.voices = null;
    this.chord = next;
    if (!next) return;
    const { ctx } = this, g = ctx.createGain(), dull = ctx.createBiquadFilter(), all = [];
    g.gain.value = 0;
    g.gain.setTargetAtTime(next.power * 0.048, at, 1.25);
    dull.type = "lowpass"; dull.Q.value = 0.2; dull.frequency.value = next.bright;
    CHORDS[next.chord].forEach((note, i) => {
      for (const [type, cents, power] of [["triangle", -5, 1], ["sawtooth", 6, 0.26]]) {
        const o = ctx.createOscillator(), p = ctx.createGain();
        o.type = type;
        o.frequency.value = hz(note);
        o.detune.value = cents + (i % 2 ? 2 : -2);
        p.gain.value = power * (i ? 1 : 1.25);
        o.connect(p).connect(dull);
        o.start(at);
        all.push(o);
      }
    });
    dull.connect(g);
    this.send(g, 0, 0.55);
    this.voices = { g, all };
  }

  /** Plays up to second `T` of the film. `rate`: how many film seconds pass in one. */
  frame(T, rate = 1) {
    const at = this.now(), { notes, held } = this, fast = rate > 1.6;
    if (this.last === null || T < this.last || T - this.last > 1.5) { this.next = notes.findIndex(n => n.t >= T); if (this.next < 0) this.next = notes.length; }
    this.last = T;
    // Notes are handed over a little early, so that they sound on time even if a picture is late.
    while (this.next < notes.length && notes[this.next].t < T + 0.14) { const n = notes[this.next++]; if (!fast) this[n.voice](at + Math.max(0, n.t - T), n.note, n.power); }
    const now = held.findLast(h => h.t <= T) ?? null;
    if (fast ? this.chord : now !== this.chord) this.hold(fast ? null : now);
    for (const [t, up, down, power] of [[OPENS - 1.4, 2.2, 5, 0.34], [when("jar", "end", -3.2), 3.1, 4, 0.30]]) if (!fast && T >= t && T - t < 0.6 && this.rung !== t) { this.rung = t; this.swell(at, up, down, power); }
    if (Math.abs(T - this.tuned) > 0.3) {
      this.tuned = T;
      const gust = 0.5 + 0.5 * Math.sin(T * 0.37) * Math.sin(T * 0.23 + 1), wave = (0.5 + 0.5 * Math.sin(T * 1.05 + 0.8 * Math.sin(T * 0.31))) ** 2;
      this.wind.gain.gain.setTargetAtTime(level(WIND, T) * (0.10 + 0.13 * gust), at, 0.5);
      this.wind.filter.frequency.setTargetAtTime(330 + 260 * gust, at, 0.6);
      this.water.gain.gain.setTargetAtTime(level(WATER, T) * (0.045 + 0.085 * wave), at, 0.35);
      this.water.filter.frequency.setTargetAtTime(700 + 500 * wave, at, 0.4);
    }
  }
  /** Someone touches the picture, `x` from 0 (left) to 1: a small clear sound that fits every chord. */
  touch(x) { const at = this.now(); if (at < (this.touched ?? 0) || this.muted || this.waiting) return; this.touched = at + 0.16; this.glass(at, [81, 83, 86, 88, 90, 93][clamp(Math.floor(x * 6), 0, 5)], 0.06); }
  /** Fades out for good. */
  close() { this.over = this.muted = true; this.hold(null); this.out.gain.setTargetAtTime(0, this.now(), 0.7); clearTimeout(this.rest); setTimeout(() => this.ctx.close?.().catch(() => {}), 4500); }
}
