/** The room as it was painted (model/potions): with its lamps, with the light of the cauldron alone, and what is where in it. */
export const pictures = {
  base: new URL("../../assets/town/potions/base.avif", import.meta.url).href,
  glow: new URL("../../assets/town/potions/glow.avif", import.meta.url).href,
  mask: new URL("../../assets/town/potions/mask.avif", import.meta.url).href,
} as const;
/** What the room is made of, for whoever brings it before one gets here. */
export const potionFiles = (): string[] => Object.values(pictures);
