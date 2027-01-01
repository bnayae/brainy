/** Where each thing stands that one learns from in the street of the fractions, and which way it looks. */
export const GROUNDS = {
  barrels: [6.9, -8.2, 0],
  boards: [11.6, -23.5, -Math.PI / 2],
  boats: [0, -13.1, Math.PI],
  butterfly: [-17.2, 12.2, 0],
  mosaic: [-12.6, -21.6, Math.PI / 2],
  pies: [-10.2, 4.6, 0],
  towers: [16.4, -8.9, 0],
  wall: [-22.9, -21, Math.PI / 2],
} as const;
export type Ground = readonly [x: number, z: number, turn: number];
/** A point of the street, as one of these places sees it: to its right, and towards whoever looks at it. */
export function fromGround([a, b, turn]: Ground, x: number, z: number): [right: number, near: number] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [dx, dz] = [x - a, z - b];
  return [dx * c - dz * s, dx * s + dz * c];
}
