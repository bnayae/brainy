import type { Stance } from "./motion";
import type { powers } from "./powers";
import type { TrickName } from "./tricks";

/** One character that can be played. */
export interface Character {
  id: string;
  name: { he: string; en: string };
  /** Whose voice it has when it speaks (tools/words/talk.py), and how it is spoken of in Hebrew. */
  voice: "her" | "him";
  /** A glTF file with the shared skeleton, made light by packages/world/model/character.mjs. */
  file: string;
  /** A small square picture of the face, for where one chooses. */
  face?: string;
  /** Its own move: a kind from powers/, its colour, and the file of who helps it, such as a robot. */
  power: { kind: keyof typeof powers; color: string; helper?: string };
  /** The other powers it has, from tricks/. Whoever plays chooses between them and its own (choice.ts). Up to four find room in the arc. */
  more?: readonly TrickName[];
  /** How it stands, checked beside its drawing. */
  stance?: Stance;
}

/** Everyone who can run in the world. The first is the default. Only the one that plays is loaded. */
export const characters: readonly [Character, ...Character[]] = [
  {
    id: "decoder",
    name: { he: "המפענחת", en: "The Decoder" },
    voice: "her",
    file: new URL("../../assets/characters/decoder.glb", import.meta.url).href,
    face: new URL("../../assets/faces/decoder.webp", import.meta.url).href,
    power: { kind: "draw", color: "#8b2cff" },
    more: ["sign", "doors", "lock", "crane"],
    stance: {
      neck: 0.034,
      chin: 0,
      chest: 2,
      down: 5,
      arms: 1.5,
      back: [9, 2],
      straight: [4, 2],
      smile: 0.7,
      leg: -0.7,
      // As she was drawn: her weight is on the right leg, the left knee is bent, and her head is down and to a side.
      stand: {
        Hips: [0, 0, -4.5],
        Spine: [-1, 1, 2.6],
        Spine1: [-1, 1, 2.6],
        Spine2: [0, 1, 1],
        Neck: [4, 0, 1.5],
        Head: [5, 0, 5.5],
        RightUpLeg: [1, -3, 4.5],
        LeftUpLeg: [1, 10, 6],
        LeftLeg: [19, 0, 0],
        LeftFoot: [-19, 0, -2],
      },
      line: 0.012,
    },
  },
  {
    id: "runner",
    name: { he: "הרצה בשלולית", en: "The Puddle Runner" },
    voice: "her",
    file: new URL("../../assets/characters/runner.glb", import.meta.url).href,
    face: new URL("../../assets/faces/runner.webp", import.meta.url).href,
    power: { kind: "kick", color: "#ff2f9e" },
    more: ["birds", "bow", "marble"],
    stance: { neck: 0.014, chin: 3, chest: 2, smile: 0.35, leg: 0.5 },
  },
  {
    id: "builder",
    name: { he: "הבונה", en: "The Builder" },
    voice: "him",
    file: new URL("../../assets/characters/builder.glb", import.meta.url).href,
    face: new URL("../../assets/faces/builder.webp", import.meta.url).href,
    power: {
      kind: "robot",
      color: "#ff7a1a",
      helper: new URL("../../assets/helpers/bot.glb", import.meta.url).href,
    },
    more: ["stones", "plane", "truck"],
    stance: { neck: 0.004, chin: 3, chest: 2, arms: 1, smile: 0.7, leg: 0.3 },
  },
  {
    id: "android",
    name: { he: "האנדרואיד", en: "The Android" },
    voice: "him",
    file: new URL("../../assets/characters/android.glb", import.meta.url).href,
    face: new URL("../../assets/faces/android.webp", import.meta.url).href,
    power: { kind: "pulse", color: "#ffb020" },
    more: ["rings", "pull"],
    stance: { neck: 0.022, chin: 3, chest: 2, smile: 0.4, leg: -0.4 },
  },
  {
    id: "surfer",
    name: { he: "גולשת הגגות", en: "The Roof Surfer" },
    voice: "her",
    file: new URL("../../assets/characters/surfer.glb", import.meta.url).href,
    face: new URL("../../assets/faces/surfer.webp", import.meta.url).href,
    power: { kind: "surf", color: "#12c8c0" },
    more: ["wave", "whirl", "cloud"],
    stance: { neck: 0.014, chin: 3, chest: 2, smile: -1, leg: 0.7 },
  },
];
/** The one with this id, or the default when there is none. */
export const characterById = (id?: string | null) => characters.find((c) => c.id === id) ?? characters[0];
