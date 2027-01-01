import type { CardSet } from "@brainy/game-sdk";
import set from "../packs/cards.json";

const PICTURES: Record<string, string> = {
  "greece/hephaestus": new URL("../assets/hephaestus.webp", import.meta.url).href,
  "greece/talos": new URL("../assets/talos.webp", import.meta.url).href,
  "greece/cyclopes": new URL("../assets/cyclopes.webp", import.meta.url).href,
  "greece/prometheus": new URL("../assets/prometheus.webp", import.meta.url).href,
};
/** The cards of Greek mythology, each with its picture. */
export default {
  ...set,
  cards: set.cards.map((c) => ({ ...c, picture: PICTURES[c.id] ?? "" })),
} as CardSet;
