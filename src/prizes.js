// What is in the capsules. To change a name or the line under a scene, change it here. `seen` tells a blind visitor what the scene shows.
import aurora from "./scenes/aurora.js";
import bear from "./scenes/bear.js";
import bouquet from "./scenes/bouquet.js";
import butterflies from "./scenes/butterflies.js";
import cherry from "./scenes/cherry.js";
import dandelion from "./scenes/dandelion.js";
import fireworks from "./scenes/fireworks.js";
import galaxy from "./scenes/galaxy.js";
import garden from "./scenes/garden.js";
import heart from "./scenes/heart.js";
import jellyfish from "./scenes/jellyfish.js";
import lanterns from "./scenes/lanterns.js";
import rose from "./scenes/rose.js";
import { LANGUAGES } from "./kit.js";

/** `odds`: how likely one prize of this kind is, compared with the others still in the machine. */
export const TIERS = {
  common: { name: "Common", colour: "#7cc8ff", odds: 10 },
  rare: { name: "Rare", colour: "#c39bff", odds: 6 },
  epic: { name: "Epic", colour: "#ff6f9f", odds: 3 },
  legendary: { name: "Legendary", colour: "#ffc94d", odds: 1 },
};

export const PRIZES = [
  { id: "lanterns", tier: "common", name: "Sky lanterns", line: "An “I love you” on every lantern", make: lanterns },
  { id: "garden", tier: "common", name: "Flower field", line: "The roses came together for you", seen: "a path through a field of roses, lilies and dandelions, up to a heart of roses", make: garden },
  { id: "butterflies", tier: "common", name: "Butterflies", line: "You give me these", make: butterflies },
  { id: "dandelion", tier: "common", name: "Dandelion", line: "Every seed carries an “I love you”", make: dandelion },
  { id: "cherry", tier: "common", name: "Cherry blossom", line: "In bloom all year, for you", make: cherry },
  { id: "fireworks", tier: "rare", name: "Fireworks", line: "Every time I see you", make: fireworks },
  { id: "jellyfish", tier: "rare", name: "Jellyfish", line: "Even at the bottom of the sea", make: jellyfish },
  { id: "heart", tier: "rare", name: "Beating heart", line: `It beats in ${LANGUAGES} languages`, make: heart },
  { id: "aurora", tier: "rare", name: "Northern lights", line: "Even the sky says it", make: aurora },
  { id: "galaxy", tier: "epic", name: "Galaxy", line: "To the end of the galaxy and back", make: galaxy },
  { id: "bouquet", tier: "epic", name: "Bouquet of roses", line: "These roses never wilt", seen: "red roses in paper with “I love you” all over it, tied with a ribbon", make: bouquet },
  { id: "rose", tier: "epic", name: "Red rose", line: `“I love you” in ${LANGUAGES} languages`, make: rose },
  { id: "bear", tier: "legendary", name: "Stardust teddy", line: "A hug made of stars", make: bear },
];

/** Draws a prize. Nothing comes twice before everything has come once; after that, only never the same one twice in a row. */
export function pick(found, last) {
  const left = PRIZES.filter(p => !found.has(p.id));
  const pool = left.length ? left : PRIZES.filter(p => p.id !== last);
  let x = Math.random() * pool.reduce((sum, p) => sum + TIERS[p.tier].odds, 0);
  return pool.find(p => (x -= TIERS[p.tier].odds) < 0) ?? pool.at(-1);
}
