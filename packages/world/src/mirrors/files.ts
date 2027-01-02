import { mouthFiles } from "../mouth";

/** The evening hall with its two mirrors, as it was painted. */
export const hall = new URL("../../assets/mirrors/hall/hall.avif", import.meta.url).href;

/** What is painted over the hall: each on its place, in the units of the hall's own picture, which is 1000 by 780. */
export const layers = {
  left: {
    file: new URL("../../assets/mirrors/hall/left.avif", import.meta.url).href,
    at: [320, 525, 223.5, 236],
  },
  right: {
    file: new URL("../../assets/mirrors/hall/right.avif", import.meta.url).href,
    at: [457, 522, 223, 238.5],
  },
  tree: {
    file: new URL("../../assets/mirrors/hall/tree.avif", import.meta.url).href,
    at: [454.5, 383, 177, 212],
  },
  pan: {
    file: new URL("../../assets/mirrors/things/pan.avif", import.meta.url).href,
    at: [472, 423, 156.5, 163.5],
  },
  goat: {
    file: new URL("../../assets/mirrors/things/goat.avif", import.meta.url).href,
    at: [460.5, 450, 176, 134],
  },
  sheep: {
    file: new URL("../../assets/mirrors/things/sheep.avif", import.meta.url).href,
    at: [452.5, 461.5, 227.5, 172],
  },
  sink: {
    file: new URL("../../assets/mirrors/hall/sink.avif", import.meta.url).href,
    at: [326.5, 487.5, 328.5, 150],
  },
  letters: {
    file: new URL("../../assets/mirrors/hall/letters.avif", import.meta.url).href,
    at: [376, 541.5, 246.5, 77.5],
  },
} as const;
export type Layer = keyof typeof layers;
/** What can come alive here. */
export const wakes = ["tree", "pan", "goat", "sheep", "sink"] as const;
export type Wakes = (typeof wakes)[number];

/** She who wants a word, in her four moods. */
export const her = {
  idle: new URL("../../assets/mirrors/hall/her-idle.avif", import.meta.url).href,
  oh: new URL("../../assets/mirrors/hall/her-oh.avif", import.meta.url).href,
  glad: new URL("../../assets/mirrors/hall/her-glad.avif", import.meta.url).href,
  point: new URL("../../assets/mirrors/hall/her-point.avif", import.meta.url).href,
};
export type Mood = keyof typeof her;

/** Every word twice: as one says it, and slowly. */
export const words: Record<string, { said: string; slow: string }> = {
  three: {
    said: new URL("../../assets/mirrors/words/three.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-three.mp3", import.meta.url).href,
  },
  tree: {
    said: new URL("../../assets/mirrors/words/tree.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-tree.mp3", import.meta.url).href,
  },
  pen: {
    said: new URL("../../assets/mirrors/words/pen.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-pen.mp3", import.meta.url).href,
  },
  pan: {
    said: new URL("../../assets/mirrors/words/pan.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-pan.mp3", import.meta.url).href,
  },
  coat: {
    said: new URL("../../assets/mirrors/words/coat.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-coat.mp3", import.meta.url).href,
  },
  goat: {
    said: new URL("../../assets/mirrors/words/goat.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-goat.mp3", import.meta.url).href,
  },
  ship: {
    said: new URL("../../assets/mirrors/words/ship.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-ship.mp3", import.meta.url).href,
  },
  sheep: {
    said: new URL("../../assets/mirrors/words/sheep.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-sheep.mp3", import.meta.url).href,
  },
  think: {
    said: new URL("../../assets/mirrors/words/think.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-think.mp3", import.meta.url).href,
  },
  sink: {
    said: new URL("../../assets/mirrors/words/sink.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-sink.mp3", import.meta.url).href,
  },
};
/** More words, that nobody hears before they are asked for: of the page where one tongue lies on another. */
export const more: typeof words = {
  beg: {
    said: new URL("../../assets/mirrors/words/beg.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-beg.mp3", import.meta.url).href,
  },
  bag: {
    said: new URL("../../assets/mirrors/words/bag.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-bag.mp3", import.meta.url).href,
  },
  bug: {
    said: new URL("../../assets/mirrors/words/bug.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-bug.mp3", import.meta.url).href,
  },
  cat: {
    said: new URL("../../assets/mirrors/words/cat.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-cat.mp3", import.meta.url).href,
  },
  vet: {
    said: new URL("../../assets/mirrors/words/vet.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-vet.mp3", import.meta.url).href,
  },
  wet: {
    said: new URL("../../assets/mirrors/words/wet.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-wet.mp3", import.meta.url).href,
  },
  pool: {
    said: new URL("../../assets/mirrors/words/pool.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-pool.mp3", import.meta.url).href,
  },
  pull: {
    said: new URL("../../assets/mirrors/words/pull.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-pull.mp3", import.meta.url).href,
  },
  this: {
    said: new URL("../../assets/mirrors/words/this.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-this.mp3", import.meta.url).href,
  },
  win: {
    said: new URL("../../assets/mirrors/words/win.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-win.mp3", import.meta.url).href,
  },
  wing: {
    said: new URL("../../assets/mirrors/words/wing.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-wing.mp3", import.meta.url).href,
  },
  light: {
    said: new URL("../../assets/mirrors/words/light.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-light.mp3", import.meta.url).href,
  },
  right: {
    said: new URL("../../assets/mirrors/words/right.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-right.mp3", import.meta.url).href,
  },
  fan: {
    said: new URL("../../assets/mirrors/words/fan.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-fan.mp3", import.meta.url).href,
  },
  van: {
    said: new URL("../../assets/mirrors/words/van.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-van.mp3", import.meta.url).href,
  },
  sip: {
    said: new URL("../../assets/mirrors/words/sip.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-sip.mp3", import.meta.url).href,
  },
  zip: {
    said: new URL("../../assets/mirrors/words/zip.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-zip.mp3", import.meta.url).href,
  },
  chip: {
    said: new URL("../../assets/mirrors/words/chip.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-chip.mp3", import.meta.url).href,
  },
  jet: {
    said: new URL("../../assets/mirrors/words/jet.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-jet.mp3", import.meta.url).href,
  },
  yet: {
    said: new URL("../../assets/mirrors/words/yet.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-yet.mp3", import.meta.url).href,
  },
  at: {
    said: new URL("../../assets/mirrors/words/at.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-at.mp3", import.meta.url).href,
  },
  hat: {
    said: new URL("../../assets/mirrors/words/hat.mp3", import.meta.url).href,
    slow: new URL("../../assets/mirrors/words/slow-hat.mp3", import.meta.url).href,
  },
};
/** All that the hall is made of, for whoever brings it ahead. */
export const mirrorFiles = () => [
  hall,
  ...mouthFiles(),
  ...Object.values(layers).map((l) => l.file),
  ...Object.values(her),
  ...Object.values(words).flatMap((w) => [w.said, w.slow]),
];
