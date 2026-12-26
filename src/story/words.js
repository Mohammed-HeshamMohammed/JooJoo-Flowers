// Everything the film says, in order. Change a line here and the film's timing follows it.
// `lead`: seconds of quiet before a scene's first line; `tail`: after its last one.
const SCRIPT = [
  { id: "light", lead: 8, tail: 14, lines: [
    "There are things I wanted to tell you.",
    "Things I couldn’t find the words for during our call.",
    "So, for a moment, let me show you something through my eyes.",
  ] },
  { id: "mirrors", lead: 4.5, tail: 5.5, lines: [
    "You keep telling me that you’re a bad person.",
    "That you know yourself better than I do.",
    "That there are things about you I know nothing about.",
    "And you’re right. I don’t know everything about you.",
    "But that doesn’t make the good I’ve seen in you any less real.",
  ] },
  { id: "moments", lead: 5, tail: 6, lines: [
    "Maybe they seemed like ordinary moments to you.",
    "The random calls, the stupid jokes, the endless teasing.",
    "But somewhere along the way, those little things became things I genuinely looked forward to.",
    "With you, I didn’t feel like I needed to think about every word or pretend to be someone else.",
    "I could simply be myself.",
  ] },
  { id: "jar", lead: 4.5, tail: 5, lines: [
    "I never needed you to be perfect.",
    "Not on your good days. Not on your bad days.",
    "Not when you’re laughing, exhausted, stubborn or simply tired of everything.",
    "You don’t have to convince me that you have flaws.",
    "We all do.",
    "Appreciating someone doesn’t mean ignoring their imperfections.",
  ] },
  { id: "tree", lead: 7.5, tail: 3, lines: [
    "I don’t want to lose you.",
    "You matter to me more than you probably realize.",
    "Not because of what you do for me.",
    "Not because I expect anything from you.",
    "But because I’ve genuinely grown to appreciate having you in my life.",
    "And I wanted you to know that.",
  ] },
  { id: "chairs", lead: 5.5, tail: 15, lines: [
    "And I’m sorry I didn’t say everything over the phone.",
    "It’s not because I didn’t have anything to say.",
    "Some words mean too much to me to be said through a screen.",
    "I’d rather stand in front of you, look you in the eyes and say them myself.",
    "If you ever feel comfortable giving me that opportunity, I would love to.",
  ] },
  { id: "sunrise", lead: 8, tail: 9, lines: [
    "I don’t know what tomorrow holds.",
    "And I won’t pretend that I do.",
    "But whatever happens, I hope you find happiness, peace and everything good that life has to offer.",
    "I hope one day you’re able to see the good in yourself, too.",
    "And whatever you decide, I’ll respect it.",
    "ربنا يكتبلك الخير دايمًا.",
  ] },
];
export const TITLE = "Through My Eyes";
export const LAST = ["Some things are worth saying in person.", "For Joojoo.", "— Mohammed"];

const GAP = 0.9, reading = text => 2.6 + 0.34 * text.split(" ").length;
let t = 0;
export const SCENES = SCRIPT.map(({ id, lead, tail, lines }) => {
  const from = t;
  t += lead;
  const timed = lines.map(text => { const line = { text, from: t, to: t + reading(text), arabic: /[\u0600-\u06ff]/.test(text) }; t = line.to + GAP; return line; });
  t += tail - GAP;
  return { id, from, to: t, lines: timed };
});
export const END = t;
export const LINES = SCENES.flatMap(s => s.lines);
/** Second of the film: when(scene) is where it begins, when(scene, 2) its second line, when(scene, "end") its end; `plus` seconds later. */
export const when = (id, line = 0, plus = 0) => {
  const s = SCENES.find(scene => scene.id === id);
  return (line === "end" ? s.to : line ? s.lines[line - 1].from : s.from) + plus;
};
