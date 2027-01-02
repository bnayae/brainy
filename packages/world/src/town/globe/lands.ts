/**
 * The countries that the globe asks about, one entry each. A new one needs its entry here and its pictures in
 * packages/world/assets/town/globe-NAME, and no code. Its shape is there already, with that of every other country
 * (lands.bin), and so is its name.
 */
export interface Land {
  /** Its two letters, as in ISO 3166. */
  id: string;
  /** How one finds it: its continent, and then its neighbours or its sea. */
  find: readonly [where: string, near: string];
  /** One thing about it, in one sentence, and where that was checked. */
  fact: string;
  source: string;
  /** What it wears when it has risen, instead of its colour on the map: from which longitude and latitude, and how many degrees. */
  face?: { picture: string; west: number; south: number; side: number };
  /** It comes this much nearer than others: what belongs to it far away would keep it small. */
  nearer?: number;
  /** An owner hasn't seen it yet, so players don't either. */
  waits?: true;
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
  /** Between these two heights the wind goes over the grass. */
  wind?: [low: number, high: number];
  /** A waterfall: from the left bottom corner to the right top one, in parts of the painting. */
  falls?: [left: number, low: number, right: number, high: number];
  /** Northern lights in the sky above this height. */
  lights?: number;
  /** Its edge is soft: the picture knows its colours also where nothing is (`soft` in model/globe-plants.mjs). */
  soft?: true;
  /** It goes to and fro, such as a boat or a bird: how far to each side and up, as in `Spot`, and how long it takes. */
  goes?: { far: number; high: number; seconds: number; looks: "left" | "right" };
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
  /** What ends it, such as a low wall or tall grass: how far behind the globe, how high, and how many metres one of it is. */
  wall?: { picture: string; behind: number; high: number; tile: number };
  /** What grows at the foot of the wall and over it, so that the street belongs to the place: how high, and how many metres one of it is. */
  plants?: { picture: string; high: number; tile: number };
  kites?: Both<Kite[]>;
  /** What the wind brings, such as petals: how many, and how large, in metres. */
  falling?: { colours: string[]; many: number; size: number };
  /** For what is told about the country (tour/): its flag when that has a picture on it, and the sheets of its history. */
  told?: { flag?: string; sheets?: string };
}

const brazil = {
  face: new URL("../../../assets/town/globe-brazil/face.webp", import.meta.url).href,
  bay: new URL("../../../assets/town/globe-brazil/bay.avif", import.meta.url).href,
  bayUp: new URL("../../../assets/town/globe-brazil/bay-up.avif", import.meta.url).href,
  hills: new URL("../../../assets/town/globe-brazil/hills.avif", import.meta.url).href,
  pave: new URL("../../../assets/town/globe-brazil/pave.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-brazil/shadow.avif", import.meta.url).href,
  wall: new URL("../../../assets/town/globe-brazil/wall.webp", import.meta.url).href,
  flag: new URL("../../../assets/town/flags/brazil.avif", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-brazil/sheets.avif", import.meta.url).href,
};
const japan = {
  face: new URL("../../../assets/town/globe-japan/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-japan/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-japan/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-japan/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-japan/ground.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-japan/shadow.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-japan/edge.webp", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-japan/sheets.avif", import.meta.url).href,
};
const egypt = {
  face: new URL("../../../assets/town/globe-egypt/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-egypt/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-egypt/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-egypt/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-egypt/ground.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-egypt/shadow.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-egypt/edge.avif", import.meta.url).href,
  boat: new URL("../../../assets/town/globe-egypt/boat.avif", import.meta.url).href,
  flag: new URL("../../../assets/town/flags/egypt.avif", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-egypt/sheets.avif", import.meta.url).href,
};
const tanzania = {
  face: new URL("../../../assets/town/globe-tanzania/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-tanzania/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-tanzania/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-tanzania/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-tanzania/ground.webp", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-tanzania/shadow.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-tanzania/edge.avif", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-tanzania/sheets.avif", import.meta.url).href,
};
const peru = {
  face: new URL("../../../assets/town/globe-peru/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-peru/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-peru/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-peru/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-peru/ground.webp", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-peru/shadow.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-peru/edge.avif", import.meta.url).href,
  bird: new URL("../../../assets/town/globe-peru/bird.avif", import.meta.url).href,
};
const israel = {
  face: new URL("../../../assets/town/globe-israel/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-israel/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-israel/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-israel/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-israel/ground.webp", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-israel/shadow.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-israel/edge.webp", import.meta.url).href,
};
const greece = {
  face: new URL("../../../assets/town/globe-greece/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-greece/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-greece/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-greece/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-greece/ground.webp", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-greece/shadow.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-greece/edge.webp", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-greece/sheets.avif", import.meta.url).href,
};
const norway = {
  face: new URL("../../../assets/town/globe-norway/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-norway/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-norway/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-norway/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-norway/ground.webp", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-norway/shadow.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-norway/edge.webp", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-norway/sheets.avif", import.meta.url).href,
};
const iceland = {
  face: new URL("../../../assets/town/globe-iceland/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-iceland/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-iceland/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-iceland/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-iceland/ground.avif", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-iceland/edge.webp", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-iceland/sheets.avif", import.meta.url).href,
};
const canada = {
  face: new URL("../../../assets/town/globe-canada/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-canada/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-canada/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-canada/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-canada/ground.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-canada/shadow.webp", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-canada/edge.webp", import.meta.url).href,
  plants: new URL("../../../assets/town/globe-canada/plants.avif", import.meta.url).href,
  flag: new URL("../../../assets/town/flags/canada.avif", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-canada/sheets.avif", import.meta.url).href,
};
const mexico = {
  face: new URL("../../../assets/town/globe-mexico/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-mexico/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-mexico/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-mexico/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-mexico/ground.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-mexico/shadow.webp", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-mexico/edge.webp", import.meta.url).href,
  plants: new URL("../../../assets/town/globe-mexico/plants.avif", import.meta.url).href,
  flag: new URL("../../../assets/town/flags/mexico.avif", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-mexico/sheets.avif", import.meta.url).href,
};
const netherlands = {
  face: new URL("../../../assets/town/globe-netherlands/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-netherlands/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-netherlands/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-netherlands/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-netherlands/ground.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-netherlands/shadow.webp", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-netherlands/edge.webp", import.meta.url).href,
  plants: new URL("../../../assets/town/globe-netherlands/plants.avif", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-netherlands/sheets.avif", import.meta.url).href,
};
const usa = {
  face: new URL("../../../assets/town/globe-usa/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-usa/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-usa/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-usa/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-usa/ground.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-usa/shadow.webp", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-usa/edge.webp", import.meta.url).href,
  bird: new URL("../../../assets/town/globe-usa/bird.avif", import.meta.url).href,
  plants: new URL("../../../assets/town/globe-usa/plants.avif", import.meta.url).href,
  flag: new URL("../../../assets/town/flags/usa.avif", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-usa/sheets.avif", import.meta.url).href,
};
const madagascar = {
  face: new URL("../../../assets/town/globe-madagascar/face.webp", import.meta.url).href,
  far: new URL("../../../assets/town/globe-madagascar/far.avif", import.meta.url).href,
  farUp: new URL("../../../assets/town/globe-madagascar/far-up.avif", import.meta.url).href,
  near: new URL("../../../assets/town/globe-madagascar/near.avif", import.meta.url).href,
  ground: new URL("../../../assets/town/globe-madagascar/ground.avif", import.meta.url).href,
  shadow: new URL("../../../assets/town/globe-madagascar/shadow.webp", import.meta.url).href,
  edge: new URL("../../../assets/town/globe-madagascar/edge.webp", import.meta.url).href,
  sheets: new URL("../../../assets/town/globe-madagascar/sheets.avif", import.meta.url).href,
};

/** The far painting, and before it the two sides of what is near: an upright picture, and one on its side. */
const paintings = (
  { far, farUp, near }: { far: string; farUp: string; near: string },
  /** How wide one side of what is near is, as a part of its height. */
  a: number,
  up: { far: Partial<Board>; high: number; left: Spot; right: Spot },
  wide: { far: Partial<Board>; high: number; left: Spot; right: Spot },
): Both<Board[]> => {
  // The newer paintings were saved with a soft edge, as AVIF.
  const soft = near.includes(".avif") ? { soft: true as const } : {};
  const sides = ({ high, left, right }: typeof up): Board[] => [
    { picture: near, part: [0.5, 1], behind: 17, at: right, size: [high * a, high], ...soft },
    { picture: near, part: [0, 0.5], behind: 13, at: left, size: [high * a, high], ...soft },
  ];
  return {
    up: [
      { picture: farUp, behind: 46, at: [-232, -26], size: [499, 888], fills: true, ...up.far },
      ...sides(up),
    ],
    wide: [
      { picture: far, behind: 46, at: [-436, -74], size: [962, 540], fills: true, ...wide.far },
      ...sides(wide),
    ],
  };
};

/** How a boat sails, and how a large bird glides. */
const SAILING = { far: 74, high: 0, seconds: 64, looks: "left" } as const;
const GLIDING = { far: 120, high: 16, seconds: 40, looks: "left" } as const;
const CIRCLING = { far: 52, high: 10, seconds: 26, looks: "left" } as const;
/** Between the far painting and what is near. */
const withMore = (
  { up: [u, ...us], wide: [w, ...ws] }: Both<Board[]>,
  more: Both<Board[]>,
): Both<Board[]> => ({
  up: [...(u ? [u] : []), ...more.up, ...us],
  wide: [...(w ? [w] : []), ...more.wide, ...ws],
});

export const lands: readonly Land[] = [
  {
    id: "BR",
    find: ["היא בדרום אמריקה, ותופסת כמעט חצי ממנה", "שכנה של ארגנטינה ושל ונצואלה, לחוף האוקיינוס האטלנטי"],
    fact: "גובלת בכל מדינות דרום אמריקה, חוץ מצ'ילה ומאקוודור.",
    source: "https://kids.nationalgeographic.com/geography/countries/article/brazil",
    face: { picture: brazil.face, west: -75, south: -35, side: 42 },
    // The bay of Rio de Janeiro from a terrace, between two hills with houses.
    landscape: {
      boards: {
        up: [
          {
            picture: brazil.bayUp,
            behind: 46,
            at: [-232, -26],
            size: [500, 888],
            fills: true,
            water: [0.15, 0.465],
          },
          { picture: brazil.hills, part: [0.5, 1], behind: 17, at: [28, 268], size: [290, 348] },
          { picture: brazil.hills, part: [0, 0.5], behind: 13, at: [-326, 262], size: [290, 348] },
        ],
        wide: [
          {
            picture: brazil.bay,
            behind: 46,
            at: [-436, -74],
            size: [960, 540],
            fills: true,
            water: [0.13, 0.457],
          },
          { picture: brazil.hills, part: [0.5, 1], behind: 17, at: [176, 62], size: [300, 360] },
          { picture: brazil.hills, part: [0, 0.5], behind: 13, at: [-468, 54], size: [300, 360] },
        ],
      },
      ground: { picture: brazil.pave, tile: [7.85, 7.2] },
      shadow: { picture: brazil.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: brazil.wall, behind: 6.4, high: 0.62, tile: 5 },
      told: { flag: brazil.flag, sheets: brazil.sheets },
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
  {
    id: "JP",
    find: ["היא באסיה, בקצה המזרחי שלה", "שרשרת של איים, ממזרח לקוריאה"],
    fact: "בנויה מארבעה איים גדולים ומאלפי איים קטנים.",
    source: "https://kids.nationalgeographic.com/explore/countries/japan/",
    face: { picture: japan.face, west: 123, south: 24, side: 23.5 },
    // Mount Fuji over a lake when the cherry trees bloom.
    landscape: {
      boards: paintings(
        japan,
        0.799,
        {
          far: { at: [-212, -60], size: [430, 765], water: [0.02, 0.35] },
          high: 270,
          left: [-206, 262],
          right: [-10, 262],
        },
        {
          far: { at: [-440, -70], size: [880, 494], water: [0.02, 0.35] },
          high: 300,
          left: [-416, 40],
          right: [176, 42],
        },
      ),
      ground: { picture: japan.ground, tile: [5.4, 6] },
      shadow: { picture: japan.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: japan.edge, behind: 6.4, high: 0.62, tile: 5 },
      told: { sheets: japan.sheets },
      falling: { colours: ["#ffd3e0", "#f7a8c4", "#fff0f4"], many: 70, size: 0.11 },
    },
  },
  {
    id: "EG",
    find: ["היא באפריקה, בפינה הצפון־מזרחית שלה", "ממזרח ללוב, לחוף הים התיכון"],
    fact: "רוב האנשים בה גרים ברצועה צרה לאורך נהר הנילוס.",
    source: "https://kids.nationalgeographic.com/geography/countries/article/egypt",
    face: { picture: egypt.face, west: 24, south: 21, side: 13.5 },
    // The Nile, its green fields, and the pyramids where the desert begins.
    landscape: {
      boards: withMore(
        paintings(
          egypt,
          0.894,
          {
            far: { at: [-202, -65], size: [430, 765], water: [0.02, 0.33] },
            high: 280,
            left: [-226, 244],
            right: [-44, 248],
          },
          {
            far: { at: [-440, -115], size: [880, 494], water: [0.02, 0.27] },
            high: 300,
            left: [-416, 34],
            right: [148, 36],
          },
        ),
        {
          up: [{ picture: egypt.boat, behind: 34, at: [10, 396], size: [36, 54.5], goes: SAILING }],
          wide: [{ picture: egypt.boat, behind: 34, at: [20, 192], size: [40, 60.5], goes: SAILING }],
        },
      ),
      ground: { picture: egypt.ground, tile: [5.4, 6.6] },
      shadow: { picture: egypt.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: egypt.edge, behind: 6.4, high: 0.62, tile: 5 },
      told: { flag: egypt.flag, sheets: egypt.sheets },
    },
  },
  {
    id: "TZ",
    find: ["היא באפריקה, בצד המזרחי שלה", "מדרום לקניה, לחוף האוקיינוס ההודי"],
    fact: "ההר הגבוה ביותר באפריקה, קילימנג'רו, נמצא בה.",
    source: "https://kids.nationalgeographic.com/geography/countries/article/tanzania",
    face: { picture: tanzania.face, west: 29, south: -12.2, side: 12.2 },
    // Kilimanjaro over the savanna.
    landscape: {
      boards: paintings(
        tanzania,
        0.999,
        {
          far: { at: [-203, -60], size: [430, 765], wind: [0, 0.34] },
          high: 270,
          left: [-250, 262],
          right: [-64, 262],
        },
        {
          far: { at: [-440, -72], size: [880, 494], wind: [0, 0.34] },
          high: 290,
          left: [-416, 38],
          right: [126, 42],
        },
      ),
      ground: { picture: tanzania.ground, tile: [6.4, 7.4] },
      shadow: { picture: tanzania.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: tanzania.edge, behind: 6.4, high: 0.8, tile: 4 },
      told: { sheets: tanzania.sheets },
      falling: { colours: ["#f6e3a6", "#fff6da"], many: 26, size: 0.06 },
    },
  },
  {
    id: "PE",
    find: ["היא בדרום אמריקה, בצד המערבי שלה", "מדרום לאקוודור, לחוף האוקיינוס השקט"],
    fact: "באזור אגם טיטיקקה התחילו לגדל תפוחי אדמה לפני כ־8,000 שנה.",
    source: "https://cipotato.org/potato/native-potato-varieties/",
    face: { picture: peru.face, west: -82, south: -19, side: 19.4 },
    // Terraces with potatoes in flower, high in the Andes, and a condor.
    landscape: {
      boards: withMore(
        paintings(
          peru,
          0.97,
          {
            far: { at: [-212, -50], size: [430, 765], water: [0.02, 0.29] },
            high: 260,
            left: [-222, 268],
            right: [-46, 268],
          },
          {
            far: { at: [-440, -56], size: [880, 494], water: [0.02, 0.19] },
            high: 270,
            left: [-416, 52],
            right: [154, 58],
          },
        ),
        {
          up: [{ picture: peru.bird, behind: 30, at: [-70, 160], size: [62, 30], goes: GLIDING }],
          wide: [{ picture: peru.bird, behind: 30, at: [-150, 44], size: [66, 32], goes: GLIDING }],
        },
      ),
      ground: { picture: peru.ground, tile: [4.6, 5.4] },
      shadow: { picture: peru.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: peru.edge, behind: 6.4, high: 0.62, tile: 5 },
    },
  },
  {
    id: "IS",
    find: ["היא באירופה, רחוק בצפון", "אי באוקיינוס האטלנטי, ממזרח לגרינלנד"],
    fact: "רוב הבתים בה מתחממים מחום שמגיע מתוך האדמה.",
    source: "https://government.is/topics/business-and-industry/energy",
    face: { picture: iceland.face, west: -24.8, south: 62.6, side: 11.6 },
    // A waterfall between columns of basalt, a house with grass on its roof, and northern lights.
    landscape: {
      boards: paintings(
        iceland,
        0.967,
        {
          far: { at: [-203, -150], water: [0.02, 0.32], falls: [0.59, 0.36, 0.75, 0.55], lights: 0.62 },
          high: 250,
          left: [-212, 262],
          right: [-36, 290],
        },
        {
          far: {
            at: [-440, -50],
            size: [880, 494],
            water: [0.02, 0.2],
            falls: [0.57, 0.24, 0.71, 0.6],
            lights: 0.7,
          },
          high: 270,
          left: [-416, 34],
          right: [155, 60],
        },
      ),
      ground: { picture: iceland.ground, tile: [4.6, 5.6] },
      wall: { picture: iceland.edge, behind: 6.4, high: 0.62, tile: 5 },
      told: { sheets: iceland.sheets },
    },
  },
  {
    id: "GR",
    find: ["היא באירופה, בדרום־מזרח שלה", "ממערב לטורקיה, לחוף הים התיכון"],
    fact: "יש בה כ־6,000 איים, ואנשים גרים רק ב־227 מהם.",
    source: "https://www.visitgreece.gr/en/did-you-know",
    face: { picture: greece.face, west: 19.2, south: 34.4, side: 9.8 },
    // A harbour on an island in the morning, an old olive tree, and a house with a blue door.
    landscape: {
      boards: paintings(
        greece,
        0.934,
        {
          far: { at: [-222, -152], size: [444, 790], water: [0.02, 0.47] },
          high: 270,
          left: [-214, 262],
          right: [-44, 268],
        },
        {
          far: { at: [-655, -148], size: [1100, 618], water: [0.02, 0.47] },
          high: 270,
          left: [-416, 54],
          right: [166, 60],
        },
      ),
      ground: { picture: greece.ground, tile: [5.4, 4] },
      shadow: { picture: greece.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: greece.edge, behind: 6.4, high: 0.62, tile: 5 },
      told: { sheets: greece.sheets },
    },
  },
  {
    id: "NO",
    find: ["היא באירופה, רחוק בצפון", "ממערב לשוודיה, לאורך הים"],
    fact: "בקצה הצפוני שלה השמש לא שוקעת מאמצע מאי ועד סוף יולי.",
    source: "https://www.visitnorway.com/things-to-do/nature-attractions/midnight-sun/",
    face: { picture: norway.face, west: 3.5, south: 57, side: 31 },
    nearer: 1.35,
    // A fjord at midnight in the summer, and the sun over it.
    landscape: {
      boards: paintings(
        norway,
        0.825,
        {
          far: { at: [-222, -172], size: [444, 790], water: [0.02, 0.4] },
          high: 300,
          left: [-214, 234],
          right: [-38, 236],
        },
        {
          far: { at: [-410, -140], size: [1100, 618], water: [0.02, 0.38] },
          high: 300,
          left: [-416, 26],
          right: [166, 32],
        },
      ),
      ground: { picture: norway.ground, tile: [5.6, 3.8] },
      shadow: { picture: norway.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: norway.edge, behind: 6.4, high: 0.62, tile: 5 },
      told: { sheets: norway.sheets },
    },
  },
  {
    id: "IL",
    find: ["היא באסיה, בקצה המערבי שלה", "מדרום ללבנון, לחוף הים התיכון"],
    fact: "במכתש רמון מים ורוח חפרו עמק ענק, באורך של כ־40 קילומטר.",
    source: "https://science.nasa.gov/earth/earth-observatory/israels-heart-shaped-crater-146528/",
    face: { picture: israel.face, west: 33.6, south: 29.3, side: 4.3 },
    // The Ramon crater from its rim, late in the day.
    landscape: {
      boards: paintings(
        israel,
        0.972,
        {
          far: { at: [-205, -109], size: [452, 804] },
          high: 200,
          left: [-212, 332],
          right: [34, 372],
        },
        {
          far: { at: [-490, -72], size: [900, 505] },
          high: 196,
          left: [-412, 136],
          right: [228, 136],
        },
      ),
      ground: { picture: israel.ground, tile: [6.4, 5.2] },
      shadow: { picture: israel.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: israel.edge, behind: 6.4, high: 0.8, tile: 4 },
      falling: { colours: ["#f3ddb0", "#fff1d0"], many: 22, size: 0.05 },
    },
  },
  {
    id: "CA",
    find: ["היא בצפון אמריקה, ומשתרעת מאוקיינוס עד אוקיינוס", "שכנה של ארצות הברית, וממזרח לה גרינלנד"],
    fact: "השטח של כל האגמים שלה יחד גדול יותר מאשר בכל ארץ אחרת.",
    source: "https://www.canada.ca/en/environment-climate-change/services/water-overview/sources/lakes.html",
    face: { picture: canada.face, west: -141.5, south: 41, side: 90 },
    waits: true,
    // An inlet of the Pacific in the morning: spruces, a beaver, and a cabin with a canoe.
    landscape: {
      boards: paintings(
        canada,
        0.808,
        {
          far: { at: [-222, -152], size: [444, 790], water: [0.02, 0.41] },
          high: 262,
          left: [-204, 234],
          right: [-2, 234],
        },
        {
          far: { at: [-470, -92], size: [940, 529], water: [0.02, 0.41] },
          high: 236,
          left: [-412, 34],
          right: [226, 34],
        },
      ),
      ground: { picture: canada.ground, tile: [5.6, 3.8] },
      shadow: { picture: canada.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: canada.edge, behind: 6.4, high: 0.62, tile: 5 },
      plants: { picture: canada.plants, high: 1.86, tile: 10 },
      told: { flag: canada.flag, sheets: canada.sheets },
    },
  },
  {
    id: "MX",
    // The butterflies: https://whc.unesco.org/ES/list/1290
    find: ["היא בצפון אמריקה, בדרום שלה", "מדרום לארצות הברית. בכל סתיו באים אליה מיליוני פרפרים"],
    fact: "באחד העמקים שלה צומח היער הצפוף בעולם של קקטוסים גבוהים.",
    source: "https://whc.unesco.org/en/list/1534",
    face: { picture: mexico.face, west: -118, south: 13, side: 32 },
    waits: true,
    // The cactus forest of Tehuacán in the morning, and a table for the Day of the Dead.
    landscape: {
      boards: paintings(
        mexico,
        0.783,
        { far: { at: [-222, -130], size: [444, 790] }, high: 262, left: [-204, 234], right: [3, 234] },
        { far: { at: [-470, -92], size: [940, 529] }, high: 236, left: [-412, 34], right: [230, 34] },
      ),
      ground: { picture: mexico.ground, tile: [5.4, 4.1] },
      shadow: { picture: mexico.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: mexico.edge, behind: 6.4, high: 0.62, tile: 5 },
      plants: { picture: mexico.plants, high: 1.86, tile: 10 },
      told: { flag: mexico.flag, sheets: mexico.sheets },
    },
  },
  {
    id: "NL",
    find: ["היא בצפון מערב אירופה, לחוף הים הצפוני", "שכנה של גרמניה ושל בלגיה"],
    fact: "בערך רבע מהשטח שלה נמוך מפני הים.",
    source: "https://www.pbl.nl/en/correction-wording-flood-risks-for-the-netherlands-in-ipcc-report",
    face: { picture: netherlands.face, west: 3.2, south: 50.6, side: 4.2 },
    waits: true,
    // Windmills along a canal, and a brick house with a bicycle at its door.
    landscape: {
      boards: paintings(
        netherlands,
        0.769,
        {
          far: { at: [-410, -307], size: [600, 1068], water: [0, 0.33] },
          high: 262,
          left: [-204, 234],
          right: [9, 234],
        },
        {
          far: { at: [-470, -92], size: [940, 529], water: [0, 0.32] },
          high: 236,
          left: [-412, 34],
          right: [232, 34],
        },
      ),
      ground: { picture: netherlands.ground, tile: [5.4, 4.2] },
      shadow: { picture: netherlands.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: netherlands.edge, behind: 6.4, high: 0.62, tile: 5 },
      plants: { picture: netherlands.plants, high: 1.86, tile: 10 },
      told: { sheets: netherlands.sheets },
    },
  },
  {
    id: "US",
    find: ["היא בצפון אמריקה, בין שני אוקיינוסים", "שכנה של קנדה ושל מקסיקו"],
    fact: "נהר הקולורדו חפר בה קניון בעומק של כקילומטר וחצי.",
    source: "https://www.nps.gov/grca/learn/management/statistics.htm",
    face: { picture: usa.face, west: -171, south: 17, side: 105 },
    waits: true,
    // The Grand Canyon towards evening, with a condor over it and a cabin on its edge.
    landscape: {
      boards: withMore(
        paintings(
          usa,
          0.834,
          {
            far: { at: [-222, -60], size: [444, 790], water: [0, 0.37] },
            high: 262,
            left: [-204, 234],
            right: [-9, 234],
          },
          {
            far: { at: [-470, -60], size: [940, 529], water: [0, 0.28] },
            high: 276,
            left: [-412, -6],
            right: [183, -6],
          },
        ),
        {
          up: [{ picture: usa.bird, behind: 30, at: [26, 206], size: [74, 60], goes: CIRCLING, soft: true }],
          wide: [
            { picture: usa.bird, behind: 30, at: [150, 104], size: [72, 58], goes: CIRCLING, soft: true },
          ],
        },
      ),
      ground: { picture: usa.ground, tile: [5.8, 3.7] },
      shadow: { picture: usa.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: usa.edge, behind: 6.4, high: 0.62, tile: 5 },
      plants: { picture: usa.plants, high: 1.86, tile: 10 },
      told: { flag: usa.flag, sheets: usa.sheets },
    },
  },
  {
    id: "MG",
    find: ["אי גדול ליד אפריקה", "ממזרח למוזמביק, באוקיינוס ההודי"],
    fact: "יותר מ־100 מינים של למורים חיים בה, כמעט כל הלמורים שבטבע.",
    source: "https://lemur.duke.edu/discover/meet-the-lemurs/mongoose-lemur/",
    face: { picture: madagascar.face, west: 42.6, south: -26.2, side: 15 },
    waits: true,
    // The road between the baobabs, a white lemur, and a house by the rice fields.
    landscape: {
      boards: paintings(
        madagascar,
        0.82,
        { far: { at: [-222, -130], size: [444, 790] }, high: 262, left: [-246, 234], right: [-5, 234] },
        { far: { at: [-470, -92], size: [940, 529] }, high: 276, left: [-412, -6], right: [187, -6] },
      ),
      ground: { picture: madagascar.ground, tile: [5.8, 3.5] },
      shadow: { picture: madagascar.shadow, up: [-2.6, -7.6], wide: [6.2, -3.4] },
      wall: { picture: madagascar.edge, behind: 6.4, high: 0.62, tile: 5 },
      told: { sheets: madagascar.sheets },
    },
  },
];
