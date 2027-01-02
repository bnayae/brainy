/**
 * How each painted person is built: what was cut out of the painting, around which joints it turns, and where the head, the
 * eyes and the chest are. All of it in the pixels of the whole painting, from its left and its top. The parts are cut by
 * `model/people/cut.py`, which prints where they lie.
 */
export type At = readonly [x: number, y: number];
type Box = readonly [left: number, top: number, right: number, bottom: number];
export interface Part {
  /** Where it was, and where it lies in the picture now. */
  from: Box;
  at: At;
  /** What it turns around, from the body outwards. Nothing: it stays on the body, and only covers a joint. */
  joints: readonly Joint[];
}
/**
 * A joint: where it is, which way the limb goes from there, and between which distances along it the limb begins to turn. So
 * a sleeve stays on its shoulder, and a wrist bends without a fold.
 */
export interface Joint {
  name: string;
  at: At;
  along: At;
  over: At;
}
export interface Rig {
  size: At;
  sheet: At;
  /** The middle of the head and how wide and high it is, and where the neck turns. From `chin` to `collar` the neck bends. */
  head: { at: At; half: At; neck: At; chin: number; collar: number };
  eyes: readonly { at: At; half: At }[];
  /**
   * Where the skin of the lids comes from, from the middle of an eye up, next to how high it is, and how much of its light is left
   * up there. */
  lids: { from: number; tone: number };
  chest: { at: At; half: At };
  hips: number;
  feet: number;
  /** From behind to the front. */
  parts: readonly Part[];
}
const shoulder: Joint = { name: "shoulder", at: [66, 232], along: [-0.14, 0.99], over: [-25, 95] };
const elbow: Joint = { name: "elbow", at: [44, 388], along: [0.16, 0.99], over: [-60, -40] };
const wrist: Joint = { name: "wrist", at: [66, 510], along: [0.16, 0.99], over: [-44, -6] };
/** The arm that holds the chisel, and the chisel in that hand. */
const left: Joint = { name: "left", at: [342, 384], along: [1, 0], over: [-2, 20] };
const chisel: Joint = { name: "chisel", at: [422, 386], along: [0, 1], over: [-300, -290] };
/** The man who cuts paper, in Mexico. */
const craftsman: Rig = {
  size: [487, 1021],
  sheet: [671, 1021],
  head: { at: [212, 92], half: [66, 92], neck: [212, 176], chin: 150, collar: 205 },
  eyes: [
    { at: [201, 84], half: [13.5, 7.5] },
    { at: [245.5, 88], half: [12, 7] },
  ],
  lids: { from: -2.5, tone: 0.86 },
  chest: { at: [215, 300], half: [150, 150] },
  hips: 560,
  feet: 1000,
  parts: [
    { from: [341, 344, 444, 423], at: [490, 235], joints: [left] },
    { from: [408, 288, 436, 496], at: [490, 615], joints: [left, chisel] },
    { from: [370, 330, 454, 430], at: [490, 827], joints: [left] },
    { from: [0, 385, 180, 678], at: [490, 318], joints: [shoulder, elbow, wrist] },
    { from: [0, 194, 114, 423], at: [490, 2], joints: [shoulder] },
  ],
};
/** The ranger of the canyon. */
const ranger: Rig = {
  size: [450, 1200],
  sheet: [730, 1200],
  head: { at: [208, 120], half: [62, 92], neck: [205, 208], chin: 192, collar: 245 },
  eyes: [
    { at: [193, 117], half: [13, 8.5] },
    { at: [244, 118], half: [11.5, 8.5] },
  ],
  lids: { from: -2.4, tone: 0.64 },
  chest: { at: [205, 340], half: [120, 130] },
  hips: 560,
  feet: 1180,
  parts: [
    {
      from: [5, 408, 281, 498],
      at: [453, 2],
      joints: [{ name: "elbow", at: [42, 456], along: [1, 0], over: [-60, -40] }],
    },
    {
      from: [299, 434, 450, 770],
      at: [453, 96],
      joints: [{ name: "other", at: [322, 458], along: [0.25, 0.97], over: [-60, -40] }],
    },
    { from: [0, 371, 97, 456], at: [453, 436], joints: [] },
    { from: [293, 395, 352, 474], at: [453, 525], joints: [] },
  ],
};
/** The woman on the coast of Canada who opens a canoe with steam. */
const builder: Rig = {
  size: [565, 1200],
  sheet: [789, 1200],
  head: { at: [240, 105], half: [80, 100], neck: [240, 208], chin: 192, collar: 244 },
  eyes: [
    { at: [231, 97], half: [14.5, 8] },
    { at: [285, 102], half: [12.5, 7.5] },
  ],
  lids: { from: -2.5, tone: 0.84 },
  chest: { at: [240, 340], half: [140, 130] },
  hips: 600,
  feet: 1180,
  parts: [
    {
      from: [0, 466, 220, 829],
      at: [568, 2],
      joints: [{ name: "elbow", at: [54, 474], along: [0.1, 0.99], over: [-60, -40] }],
    },
    {
      from: [388, 380, 565, 496],
      at: [568, 369],
      joints: [{ name: "other", at: [400, 448], along: [1, 0.05], over: [-60, -40] }],
    },
    { from: [0, 449, 107, 529], at: [568, 489], joints: [] },
    { from: [359, 386, 446, 497], at: [568, 573], joints: [] },
  ],
};
export const rigs = { craftsman, ranger, builder };
export type Who = keyof typeof rigs;
