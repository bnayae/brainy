/**
 * The countries that the globe asks about, one entry each. A new one needs its entry here and its pictures in
 * packages/world/assets/town/globe-NAME, and no code. Its shape is there already, with that of every other country
 * (lands.bin), and so is its name.
 */
export interface Land {
  /** Its two letters, as in ISO 3166. */
  id: string;
  /** One thing about it, in one sentence, and where that was checked. */
  fact: string;
  source: string;
  /** What it wears when it has risen, instead of its colour on the map: from which longitude and latitude, and how many degrees. */
  face?: { picture: string; west: number; south: number; side: number };
  /** What the place around the globe becomes. It is fetched only when the country is chosen. */
  landscape?: Landscape;
}
/** Where something is in the picture: x from its middle, y from its top. An upright picture is 780 high, and one on its side 360. */
type Spot = [x: number, y: number];
/** Two ways to arrange a landscape: for a picture that stands upright, and for one that lies on its side. */
interface Both<A> {
  up: A;
  wide: A;
}
/** A painting that stands somewhere behind the globe. */
export interface Board {
  picture: string;
  /** Which part of the painting, from left to right, from 0 to 1. */
  part?: [from: number, to: number];
  /** How far behind the globe it stands, in metres. */
  behind: number;
  /** Its left top corner, and its size, both as in `Spot`. */
  at: Spot;
  size: [wide: number, high: number];
  /** It fills the picture up to its edges, so it grows with a wider one. Otherwise it keeps to the side it is on. */
  fills?: true;
  /** Between these two heights of the painting, from 0 at its foot to 1, what is blue is water, and moves. */
  water?: [low: number, high: number];
}
export interface Kite {
  at: Spot;
  size: number;
  behind: number;
  colours: [string, string];
}
export interface Landscape {
  boards: Both<Board[]>;
  /** What the globe stands on: a paving that goes on over its own edges, and how many metres one of it is. */
  ground: { picture: string; tile: [wide: number, deep: number] };
  /** The shadow of a tree on it: where its middle is, from the globe to the right and away from us, in metres. */
  shadow?: { picture: string } & Both<Spot>;
  /** A low wall at its end: how far behind the globe, how high, and how many metres one of the painting is. */
  wall?: { picture: string; behind: number; high: number; tile: number };
  kites?: Both<Kite[]>;
}

const pictures = {
  face: new URL("../../../assets/town/globe-brazil/face.webp", import.meta.url).href,
  bay: new URL("../../../assets/town/globe-brazil/bay.webp", import.meta.url).href,
  bayUp: new URL("../../../assets/town/globe-brazil/bay-up.webp", import.meta.url).href,
  hills: new URL("../../../assets/town/globe-brazil/hills.webp", import.meta.url).href,
  pave: new URL("../../../assets/town/globe-brazil/pave.webp", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-brazil/shadow.webp", import.meta.url).href,
  wall: new URL("../../../assets/town/globe-brazil/wall.webp", import.meta.url).href,
};

export const lands: readonly Land[] = [
  {
    id: "BR",
    fact: "גובלת בכל מדינות דרום אמריקה, חוץ מצ'ילה ומאקוודור.",
    source: "https://kids.nationalgeographic.com/geography/countries/article/brazil",
    face: { picture: pictures.face, west: -75, south: -35, side: 42 },
    // The bay of Rio de Janeiro from a terrace, between two hills with houses.
    landscape: {
      boards: {
        up: [
          {
            picture: pictures.bayUp,
            behind: 46,
            at: [-232, -26],
            size: [500, 888],
            fills: true,
            water: [0.15, 0.465],
          },
          { picture: pictures.hills, part: [0.5, 1], behind: 17, at: [28, 268], size: [290, 348] },
          { picture: pictures.hills, part: [0, 0.5], behind: 13, at: [-326, 262], size: [290, 348] },
        ],
        wide: [
          {
            picture: pictures.bay,
            behind: 46,
            at: [-436, -74],
            size: [960, 540],
            fills: true,
            water: [0.13, 0.457],
          },
          { picture: pictures.hills, part: [0.5, 1], behind: 17, at: [176, 62], size: [300, 360] },
          { picture: pictures.hills, part: [0, 0.5], behind: 13, at: [-468, 54], size: [300, 360] },
        ],
      },
      ground: { picture: pictures.pave, tile: [7.85, 7.2] },
      shadow: { picture: pictures.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: pictures.wall, behind: 6.4, high: 0.62, tile: 5 },
      kites: {
        up: [
          { at: [82, 236], size: 9, behind: 24, colours: ["#e4573d", "#ffd35a"] },
          { at: [150, 304], size: 6.5, behind: 26, colours: ["#3f8fd0", "#fff3d6"] },
        ],
        wide: [
          { at: [-270, 40], size: 9, behind: 24, colours: ["#e4573d", "#ffd35a"] },
          { at: [282, 92], size: 7.5, behind: 26, colours: ["#3f8fd0", "#fff3d6"] },
        ],
      },
    },
  },
];
