import type { Strike } from "../characters/play/drummer";
import type { Part } from "../characters/play/keyed";
import type { Riff } from "../characters/play/strung";
import type { Hit } from "../instruments";

/** Beats a minute. Twelve beats are exactly five seconds. */
export const BPM = 144;
/** The last chord falls here, in beats, and rings until the end. */
export const LAST = 10;
export const BEATS = 12;
export const SECONDS = (BEATS * 60) / BPM;

/** What the hands do, note by note, so a sound can be made to fit. It is our own, and nothing is taken from a song. */
const drums: Strike[] = [];
const hit = (beat: number, what: Hit, by: Strike["by"], much = 1) => drums.push({ beat, what, by, much });
for (const b of [0, 2, 2.5, 4, 6, 6.5, 8, 9, LAST]) hit(b, "kick", "foot");
hit(0, "crash", "Right");
for (let b = 0; b < 8; b += 0.5) hit(b, "ride", "Left", b % 1 ? 0.6 : 0.9);
for (const b of [1, 3, 5, 7]) hit(b, "snare", "Right");
// The run over all the drums, one hand after the other.
(["snare", "snare", "tomR", "tomR", "tomL", "tomL", "floor", "floor"] as const).forEach((what, i) => {
  hit(8 + i / 4, what, i % 2 ? "Left" : "Right", 0.7 + i * 0.04);
});
hit(LAST, "crash", "Right");
hit(LAST, "ride", "Left");
drums.sort((a, b) => a.beat - b.beat);

/** The chords, by their lowest note, two beats each: E, G, A, G, E and the last one. */
export const CHORDS = ["E", "G", "A", "G", "E", "E"] as const;

const guitar: Riff = { frets: [7, 10, 12, 10, 7, 7], bar: 2, way: "strum", salute: true, jump: true };
const rhythm: Riff = { frets: [5, 8, 10, 8, 5, 5], bar: 2, way: "strum", jump: true };
const bass: Riff = { frets: [5, 8, 10, 8, 5, 5], bar: 2, way: "pluck" };
const low: Part = {
  keys: [11, 13, 14, 13, 11, 11],
  bar: 2,
  taps: [["Index", "Pinky"], [], ["Index", "Pinky"], ["Middle"]],
};
const high: Part = {
  keys: [23, 25, 26, 25, 23, 23],
  bar: 2,
  taps: [["Index", "Ring"], ["Middle"], ["Pinky"], ["Ring"]],
};

export const song = { drums, guitar, rhythm, bass, keys: { Left: low, Right: high } } as const;
