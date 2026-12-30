/**
 * Who can run in the street, and the file of each one. They all have the same skeleton, so a new one is a line here.
 * Only the one that plays is loaded.
 */
export const characters: Record<string, string> = {
  decoder: new URL("../../../assets/decoder.glb", import.meta.url).href,
};
export const DEFAULT_CHARACTER = "decoder";
export { type Body, readBody } from "./body";
export { Character } from "./character";
export type { Paint } from "./paint";
