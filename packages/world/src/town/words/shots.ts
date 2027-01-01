import type { Shot } from "./stage";

/**
 * Where a talk is: on the sunny side of the street, beside the tree, so that the evening light is on his face. A place in
 * it is counted from him, in metres: `side`, to the right of the picture, and `out`, from him into the street.
 */
export const FRIEND = [8.35, 14.3] as const;
export type Place = readonly [side: number, out: number];
export const onGround = ([side, out]: Place): [x: number, z: number] => [FRIEND[0] - out, FRIEND[1] + side];
/** The way from the street to him. */
export const TURN = -Math.PI / 2;
/** His hat is in the tree. */
export const HAT = [8.6, 3.6, 11.3] as const;
/** How much bigger than life they are, for where their hands meet. */
export const TALL = 1.18;
/** Where one stands between two things, and where one is given something. */
export const HOME: Place = [-0.5, 0.95];
export const GIVES: Place = [-0.55, 0.98];
/** The circles, when the picture is upright and when it is wide: the ones with an answer, and the ones with a word. */
export const places = (up: boolean, words: boolean): readonly Place[] => {
  if (words)
    return up
      ? [
          [-1.34, 1.0],
          [-0.34, 1.78],
          [0.68, 1.2],
        ]
      : [
          [-2.05, 1.0],
          [-0.7, 1.55],
          [0.95, 1.1],
        ];
  return up
    ? [
        [-1.32, 1.1],
        [-0.42, 2.3],
        [0.7, 1.5],
      ]
    : [
        [-2.05, 1.15],
        [-0.75, 2.1],
        [0.95, 1.4],
      ];
};
/** The line in front of them where the words of a sentence come together. */
export const lineOut = (up: boolean) => (up ? 2.95 : 2.46);

/** What the camera shows now. */
export interface Moment {
  /** Whoever plays. */
  her: { x: number; z: number };
  /** One chooses between circles. */
  chooses: boolean;
  /** His face alone, before he speaks. */
  face: boolean;
  gives: boolean;
  /** He points at the tree. */
  hat: boolean;
}
/** Close, over the shoulder of whoever plays, or a little back while one chooses. */
export function shotOf(up: boolean, { her, chooses, face, gives, hat }: Moment): Shot {
  if (chooses) {
    const from = ([side, out]: Place, high: number): [number, number, number] => {
      const [x, z] = onGround([side, out]);
      return [x, high, z];
    };
    return up
      ? { at: from([-0.32, 8.6], 4), to: from([-0.32, 0.95], 0.78), fov: 45 }
      : { at: from([-0.35, 8.2], 3.1), to: from([-0.35, 0.6], 0.95), fov: 30 };
  }
  const side = her.z - FRIEND[1];
  const out = FRIEND[0] - her.x;
  const far = Math.max(0.9, Math.hypot(side, out));
  // To which side of whoever plays it goes, and how far, high and wide it is.
  let s = side > 0.5 ? 1 : -1;
  let angle = Math.atan2(side, out) - s * Math.asin(Math.min(0.8, (up ? 0.6 : 1.15) / far));
  let away = far + (up ? 3.6 : 3.9);
  let high = 1.72;
  let tall = up ? 3.55 : 3.5;
  let aside = up ? 0.22 : 0.3;
  let middle = up ? 1 : 1.22;
  if (gives) {
    [angle, away, high, tall, aside, s] = up
      ? [0.35, 5.6, 1.75, 3.9, 0.28, 0]
      : [0.4, 5.6, 1.75, 3.1, 0.3, 0];
    middle -= 0.05;
  }
  if (hat) {
    [angle, away, high, tall, aside, s] = up
      ? [0.95, 5.8, 1.45, 4.9, 0.62, -1]
      : [0.1, 5.8, 1.45, 4.5, 0.7, -1];
    middle += up ? 0.85 : 0.95;
  }
  if (face) {
    [angle, away, high, tall, s] = [0.3, 3, 1.6, up ? 1.75 : 1.3, 0];
    middle = 1.56;
  }
  const beside = s * aside - (gives ? 0.42 : 0);
  const to = [-Math.cos(angle), Math.sin(angle)] as const;
  const right = [Math.sin(angle), Math.cos(angle)] as const;
  return {
    at: [FRIEND[0] + to[0] * away + right[0] * beside, high, FRIEND[1] + to[1] * away + right[1] * beside],
    to: [FRIEND[0] + right[0] * beside, middle, FRIEND[1] + right[1] * beside],
    fov: (2 * Math.atan(tall / 2 / away) * 180) / Math.PI,
  };
}
