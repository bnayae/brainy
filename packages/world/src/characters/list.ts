import type { powers } from "./powers";

/** One character that can be played. */
export interface Character {
  id: string;
  name: { he: string; en: string };
  /** A glTF file with the shared skeleton, made light by packages/world/model/character.mjs. */
  file: string;
  /** Its face for the menu: a small square picture. */
  face?: string;
  /** Its own move: a kind from powers/, and its colour. */
  power: { kind: keyof typeof powers; color: string };
}

/** Everyone who can run in the world. The first is the default. Only the one that plays is loaded. */
export const characters: readonly [Character, ...Character[]] = [
  {
    id: "decoder",
    name: { he: "המפענחת", en: "The Decoder" },
    file: new URL("../../assets/characters/decoder.glb", import.meta.url).href,
    power: { kind: "draw", color: "#8b2cff" },
  },
];
/** The one with this id, or the default when there is none. */
export const characterById = (id?: string | null) => characters.find((c) => c.id === id) ?? characters[0];
