/** What the vessels are made of. They belong to a game, so they aren't one of the places of the world that one walks through. */
export const vessel = {
  title: "המסע בכלי הדם",
  file: new URL("../../assets/town/vessel/cast.bin", import.meta.url).href,
  pictures: {
    wall: new URL("../../assets/town/vessel/wall.avif", import.meta.url).href,
    tissue: new URL("../../assets/town/vessel/tissue.avif", import.meta.url).href,
    neu: new URL("../../assets/town/vessel/neu.avif", import.meta.url).href,
    gang: new URL("../../assets/town/vessel/gang.avif", import.meta.url).href,
  },
  size: 590_000,
} as const;
