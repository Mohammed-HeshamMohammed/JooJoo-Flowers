// Where things are. The camera goes ahead, away from +z, over one lake.
import { when } from "./words.js";

export const FIRST = [0, 2.1, 6], JAR = [0, 2.2, -54], TREE = [0, 0, -100], SEATS = [0, 0, -77.4], LANTERN = [0.01, 0.95, -77.36];
const t = (line, plus) => when("moments", line, plus);
/** The six memories: where each one floats, and when the camera arrives at it and leaves. */
export const MEMORIES = [
  { p: [-1.30, 2.45, -12.0], in: t(1, 3.2), out: t(2, 2.6) },
  { p: [1.30, 2.55, -17.2], in: t(2, 4.6), out: t(3, 0.4) },
  { p: [-1.30, 2.45, -22.4], in: t(3, 2.4), out: t(3, 5.0) },
  { p: [1.30, 2.55, -27.6], in: t(3, 7.0), out: t(4, 1.2) },
  { p: [-1.30, 2.50, -32.8], in: t(4, 3.4), out: t(4, 8.2) },
  { p: [1.05, 2.40, -38.0], in: t(5, 0.4), out: when("moments", "end", -4.0) },
];
