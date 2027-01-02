import type { Files } from "../ahead";
import type { Lives } from "../characters/host";
import type { Paint } from "../characters/paint";
import type { Part } from "../later";
import { sheet } from "../ways/pictures";
import { spots } from "../ways/spots";
import { lyingMap } from "./finished";
import type { Grows } from "./hints";
import above from "./maps.json" with { type: "json" };

/** A place of the world that one can walk in. Its shapes and what stands where are made by model/town.mjs. */
export interface Arrives {
  stands: [x: number, z: number, turn: number];
  /** How far up one looks: less than 0 is up. */
  tilt: number;
}
/** And what is said about it. */
export interface Greets extends Arrives {
  /** The signs of the elements that are lit in the house that is their table. */
  lights: readonly string[];
  name: string;
  text: string;
}
export interface TownPlace {
  id: string;
  title: string;
  /** The languages of the app that it is made for, such as a street where one learns another one. Without it, all. */
  languages?: readonly string[];
  /** What one finds there, in a few words. */
  summary: string;
  file: string;
  /** The part that brings it, when it isn't in the install of the Android app (later.ts). It may use what is in "places". */
  part?: Part;
  /** The paintings by their name. */
  pictures: Record<string, string>;
  /** What lies on its ground in front of a gate that has no ring (lying.ts), and how it is once it was finished. */
  lying?: { to: string; map: string; done: string; wide: number; deep: number };
  /** How many bytes all of it is, about. */
  size: number;
  /** It has things of its own, whose code comes with it (lab/index.ts). */
  lab?: true;
  /** A language is learned there. Its code comes with it (words/index.ts). */
  words?: true;
  /** The body is learned there. The shapes of that street, and its code comes with it (body/index.ts). */
  body?: string;
  /** Where the cloud leads that gathers over its pool (lab/wakes.ts). It is a hint, and no gate. */
  cloud?: string;
  /**
   * Something else that grows there and shows where one can go on (hints/). `stands`: where one comes back to, and which
   * way one looks. Without it a gate of this street leads there, and one comes out of that.
   */
  hint?: { to: string; grows: Grows; stands?: [x: number, z: number, turn: number] };
  /** What somebody who comes from a certain place is shown first: where they stand and which way they look, what is lit, and what is said about it. */
  greets?: Readonly<Record<string, Arrives | Greets>>;
  /** Something in it breaks and falls when one comes near, and the code of that comes with it (breaking.ts). */
  breaks?: true;
  /** What stands in the way of the eye where one plays, and steps aside: the tree at x and z, and where to. */
  aside?: readonly (readonly [x: number, z: number, toX: number, toZ: number])[];
  /** It has the globe that turns, which comes by itself after the place is open (globe/index.ts). */
  globe?: true;
  /** Parts that stand there larger than they were made, by their names. */
  larger?: Readonly<Record<string, number>>;
  /** The app opens there, so what is learned in it comes only after one can walk, and nothing waits for it. */
  first?: true;
  /** How far behind the player the camera stands, and how far down it looks, when one also has to read what lies at one's feet. */
  back?: { wide: number; tall: number };
  tilt?: { wide: number; tall: number };
  /**
   * How much of the way to its sides the camera stays behind, from 0 to 1, up to so far from its front edge: what one
   * chooses from lies side by side there, and all of it has to stay in the picture.
   */
  holds?: { much: number; near: number };
  /** The colours of the hour on whoever walks there. */
  people: Pick<Paint, "sun" | "shade" | "edge" | "bright"> & { shadow?: number } & {
    from: [number, number, number];
  };
  /** It is the yard of chalk. Its code comes with it (math/index.ts). */
  chalk?: true;
  /** Who lives there and guides, if anyone does. He comes once the place can be played. */
  lives?: Lives;
}

// The bundler has to see every address as it is. The geometry has most of its paintings from the street with the roofs.
export const places: readonly [TownPlace, ...TownPlace[]] = [
  {
    id: "square",
    title: "כיכר המזרקה",
    summary: "מכאן יוצאים לכל המקומות",
    file: new URL("../../assets/town/square/place.bin", import.meta.url).href,
    pictures: {
      boards: new URL("../../assets/town/square/boards.avif", import.meta.url).href,
      bricks: new URL("../../assets/town/square/bricks.avif", import.meta.url).href,
      corner: new URL("../../assets/town/square/corner.avif", import.meta.url).href,
      far: new URL("../../assets/town/square/far.avif", import.meta.url).href,
      fountain: new URL("../../assets/town/square/fountain.avif", import.meta.url).href,
      gate: new URL("../../assets/town/square/gate.avif", import.meta.url).href,
      left: new URL("../../assets/town/square/left.avif", import.meta.url).href,
      neon: new URL("../../assets/town/square/neon.avif", import.meta.url).href,
      numbers: new URL("../../assets/town/square/numbers.webp", import.meta.url).href,
      props: new URL("../../assets/town/square/props.avif", import.meta.url).href,
      ride: new URL("../../assets/town/square/ride.avif", import.meta.url).href,
      right: new URL("../../assets/town/square/right.avif", import.meta.url).href,
      ring: new URL("../../assets/town/square/ring.avif", import.meta.url).href,
      signs: new URL("../../assets/town/square/signs.avif", import.meta.url).href,
      sky: new URL("../../assets/town/square/sky.avif", import.meta.url).href,
      things: new URL("../../assets/town/square/things.avif", import.meta.url).href,
      tower: new URL("../../assets/town/square/tower.avif", import.meta.url).href,
    },
    size: 1_490_000,
    larger: { "puzzle-board": 3.2 },
    first: true,
    hint: { to: "forge", grows: "embers" },
    people: { sun: "#fff0f4", shade: "#a98fc0", edge: "#ffb27a", bright: 1.02, from: [0.5, 0.62, 0.6] },
  },
  {
    id: "times",
    title: "רחוב לוח הכפל",
    summary: "הבית שהוא לוח הכפל",
    file: new URL("../../assets/town/times/place.bin", import.meta.url).href,
    part: "places",
    pictures: {
      boards: new URL("../../assets/town/times/boards.avif", import.meta.url).href,
      far: new URL("../../assets/town/times/far.avif", import.meta.url).href,
      floor: new URL("../../assets/town/times/floor.webp", import.meta.url).href,
      gate: new URL("../../assets/town/times/gate.avif", import.meta.url).href,
      left: new URL("../../assets/town/times/left.avif", import.meta.url).href,
      numbers: new URL("../../assets/town/times/numbers.avif", import.meta.url).href,
      paving: new URL("../../assets/town/times/paving.webp", import.meta.url).href,
      props: new URL("../../assets/town/times/props.avif", import.meta.url).href,
      right: new URL("../../assets/town/times/right.avif", import.meta.url).href,
      sky: new URL("../../assets/town/times/sky.avif", import.meta.url).href,
      table: new URL("../../assets/town/times/table.avif", import.meta.url).href,
      things: new URL("../../assets/town/times/things.avif", import.meta.url).href,
    },
    size: 1_880_000,
    people: { sun: "#f2e8ff", shade: "#8f8cc4", edge: "#ffab66", bright: 0.96, from: [-0.5, 0.62, 0.6] },
  },
  {
    id: "fractions",
    title: "אזור השברים",
    summary: "תעלה, גשרים ובתים שווי חלקים",
    file: new URL("../../assets/town/fractions/place.bin", import.meta.url).href,
    part: "places",
    pictures: {
      bank: new URL("../../assets/town/fractions/bank.avif", import.meta.url).href,
      boards: new URL("../../assets/town/fractions/boards.avif", import.meta.url).href,
      broken: new URL("../../assets/town/fractions/broken.avif", import.meta.url).href,
      gate: new URL("../../assets/town/fractions/gate.avif", import.meta.url).href,
      props: new URL("../../assets/town/fractions/props.avif", import.meta.url).href,
      quarters: new URL("../../assets/town/fractions/quarters.avif", import.meta.url).href,
      shore: new URL("../../assets/town/fractions/shore.avif", import.meta.url).href,
      "shore-low": new URL("../../assets/town/fractions/shore-low.avif", import.meta.url).href,
      sky: new URL("../../assets/town/fractions/sky.avif", import.meta.url).href,
      slices: new URL("../../assets/town/fractions/slices.avif", import.meta.url).href,
      stones: new URL("../../assets/town/fractions/stones.avif", import.meta.url).href,
      things: new URL("../../assets/town/fractions/things.avif", import.meta.url).href,
      tower: new URL("../../assets/town/fractions/tower.avif", import.meta.url).href,
      walls: new URL("../../assets/town/fractions/walls.avif", import.meta.url).href,
    },
    size: 1_270_000,
    breaks: true,
    aside: [
      [12.4, 12.6, 20.4, 14.6],
      [-8.4, -20.6, -7.2, -28.4],
      [8.4, -24.4, 6.6, -28.6],
    ],
    people: { sun: "#fff6ea", shade: "#b9acd0", edge: "#fff0cf", bright: 1.16, from: [0.62, 0.6, 0.6] },
  },
  {
    id: "harbour",
    title: "נמל החילוק",
    summary: "נהר אחד שנופל לשלושה מפלים שווים",
    file: new URL("../../assets/town/harbour/place.bin", import.meta.url).href,
    part: "places",
    pictures: {
      boards: new URL("../../assets/town/harbour/boards.avif", import.meta.url).href,
      dam: new URL("../../assets/town/harbour/dam.avif", import.meta.url).href,
      dock: new URL("../../assets/town/harbour/dock.avif", import.meta.url).href,
      gate: new URL("../../assets/town/harbour/gate.avif", import.meta.url).href,
      props: new URL("../../assets/town/harbour/props.avif", import.meta.url).href,
      setts: new URL("../../assets/town/harbour/setts.avif", import.meta.url).href,
      sky: new URL("../../assets/town/harbour/sky.avif", import.meta.url).href,
      stores: new URL("../../assets/town/harbour/stores.avif", import.meta.url).href,
      "stores-tall": new URL("../../assets/town/harbour/stores-tall.avif", import.meta.url).href,
      things: new URL("../../assets/town/harbour/things.avif", import.meta.url).href,
      tower: new URL("../../assets/town/harbour/tower.avif", import.meta.url).href,
    },
    size: 1_000_000,
    hint: { to: "times", grows: "crates", stands: [10.6, 19.6, 2.4] },
    people: { sun: "#fff4e4", shade: "#9aa2bc", edge: "#ffe2b8", bright: 1.06, from: [0.6, 0.6, 0.6] },
  },
  {
    id: "geometry",
    title: "שכונת הגאומטריה",
    summary: "מכאן נכנסים אל הגגות, אל הבמה ואל השדות",
    file: new URL("../../assets/town/geometry/place.bin", import.meta.url).href,
    pictures: {
      boards: new URL("../../assets/town/geometry/boards.avif", import.meta.url).href,
      far: new URL("../../assets/geometry/far.avif", import.meta.url).href,
      gate: new URL("../../assets/town/geometry/gate.avif", import.meta.url).href,
      ground: new URL("../../assets/geometry/ground.avif", import.meta.url).href,
      homes: new URL("../../assets/geometry/homes.avif", import.meta.url).href,
      left: new URL("../../assets/geometry/left.avif", import.meta.url).href,
      marks: new URL("../../assets/geometry/marks.avif", import.meta.url).href,
      play: new URL("../../assets/geometry/play.avif", import.meta.url).href,
      props: new URL("../../assets/geometry/props.avif", import.meta.url).href,
      right: new URL("../../assets/geometry/right.avif", import.meta.url).href,
      sky: new URL("../../assets/geometry/sky.avif", import.meta.url).href,
      tall: new URL("../../assets/geometry/tall.avif", import.meta.url).href,
      tents: new URL("../../assets/town/geometry/tents.avif", import.meta.url).href,
      things: new URL("../../assets/geometry/things.avif", import.meta.url).href,
      tower: new URL("../../assets/geometry/tower.avif", import.meta.url).href,
    },
    lying: {
      to: "mosaic",
      map: new URL("../../assets/mosaic/lying.webp", import.meta.url).href,
      done: new URL("../../assets/mosaic/lying-done.webp", import.meta.url).href,
      wide: 14.8,
      deep: 8.4,
    },
    size: 1_690_000,
    hint: { to: "mosaic", grows: "stones" },
    people: { sun: "#fff8ec", shade: "#b4abd0", edge: "#fff0cf", bright: 1.16, from: [0.62, 0.6, 0.6] },
  },
  {
    id: "biology",
    title: "הגן החי",
    summary: "גן בלילה, ובו כל מה שחי",
    file: new URL("../../assets/town/biology/place.bin", import.meta.url).href,
    part: "places",
    pictures: {
      boards: new URL("../../assets/town/biology/boards.avif", import.meta.url).href,
      bones: new URL("../../assets/town/biology/bones.avif", import.meta.url).href,
      caps: new URL("../../assets/town/biology/caps.avif", import.meta.url).href,
      cells: new URL("../../assets/town/biology/cells.avif", import.meta.url).href,
      garden: new URL("../../assets/town/biology/garden.avif", import.meta.url).href,
      gate: new URL("../../assets/town/biology/gate.avif", import.meta.url).href,
      helix: new URL("../../assets/town/biology/helix.avif", import.meta.url).href,
      planks: new URL("../../assets/town/body/boards.avif", import.meta.url).href,
      props: new URL("../../assets/town/biology/props.avif", import.meta.url).href,
      sky: new URL("../../assets/town/biology/sky.avif", import.meta.url).href,
      things: new URL("../../assets/town/biology/things.webp", import.meta.url).href,
      tower: new URL("../../assets/town/biology/tower.avif", import.meta.url).href,
      turf: new URL("../../assets/town/biology/turf.avif", import.meta.url).href,
    },
    larger: { microscope: 1.85 },
    size: 1_440_000,
    hint: { to: "rain", grows: "drop", stands: [18.5, 17, 2.72] },
    people: { sun: "#d9e6ff", shade: "#6f7fb8", edge: "#7fe6c4", bright: 0.86, from: [-0.4, 0.7, 0.6] },
  },
  {
    id: "languages",
    title: "רחוב המילים",
    summary: "בוחרים שפה, ולומדים מילים בדוכן",
    // Words of English, explained in Hebrew.
    languages: ["he"],
    words: true,
    file: new URL("../../assets/town/languages/place.bin", import.meta.url).href,
    part: "languages",
    pictures: {
      boards: new URL("../../assets/town/languages/boards.avif", import.meta.url).href,
      gate: new URL("../../assets/town/languages/gate.avif", import.meta.url).href,
      goods: new URL("../../assets/town/languages/goods.avif", import.meta.url).href,
      ladder: new URL("../../assets/town/languages/ladder.avif", import.meta.url).href,
      lanes: new URL("../../assets/town/languages/lanes.avif", import.meta.url).href,
      library: new URL("../../assets/town/languages/library.avif", import.meta.url).href,
      old: new URL("../../assets/town/languages/old.avif", import.meta.url).href,
      print: new URL("../../assets/town/languages/print.avif", import.meta.url).href,
      props: new URL("../../assets/town/languages/props.avif", import.meta.url).href,
      sky: new URL("../../assets/town/languages/sky.avif", import.meta.url).href,
      things: new URL("../../assets/town/languages/things.webp", import.meta.url).href,
      tower: new URL("../../assets/town/languages/tower.avif", import.meta.url).href,
      words: new URL("../../assets/town/languages/words.avif", import.meta.url).href,
    },
    size: 938_000,
    people: {
      sun: "#fff0dc",
      shade: "#ab96b4",
      edge: "#ffcf8a",
      bright: 1.08,
      shadow: 0.34,
      from: [-0.6, 0.55, 0.6],
    },
  },
  {
    id: "countries",
    title: "רחוב הארצות",
    summary: "מקו המשווה ועד הקוטב",
    file: new URL("../../assets/town/countries/place.bin", import.meta.url).href,
    part: "places",
    pictures: {
      back: new URL("../../assets/town/countries/back.webp", import.meta.url).href,
      backs: new URL("../../assets/town/countries/backs.avif", import.meta.url).href,
      boards: new URL("../../assets/town/countries/boards.avif", import.meta.url).href,
      climes: new URL("../../assets/town/countries/climes.avif", import.meta.url).href,
      cold: new URL("../../assets/town/countries/cold.avif", import.meta.url).href,
      gate: new URL("../../assets/town/countries/gate.avif", import.meta.url).href,
      props: new URL("../../assets/town/countries/props.avif", import.meta.url).href,
      sky: new URL("../../assets/town/countries/sky.avif", import.meta.url).href,
      tower: new URL("../../assets/town/countries/tower.avif", import.meta.url).href,
      travel: new URL("../../assets/town/countries/travel.avif", import.meta.url).href,
      warm: new URL("../../assets/town/countries/warm.avif", import.meta.url).href,
    },
    size: 1_000_000,
    globe: true,
    hint: { to: "chemistry", grows: "flake", stands: [-3.2, -9, 5.03] },
    people: { sun: "#fffaf0", shade: "#a9b4d6", edge: "#fff0cf", bright: 1.16, from: [0.5, 0.7, 0.5] },
    aside: [
      [9.8, 14.9, 12.7, 9.2],
      [-6.6, 20.4, -6.2, 22.9],
      [9.4, -15, -10.7, -17.8],
      [-9.8, -1.2, -10.5, -3.3],
    ],
  },
  {
    id: "chemistry",
    title: "רחוב הכימיה",
    summary: "מולקולות שמתעוררות, וקיר של כל היסודות",
    file: new URL("../../assets/town/chemistry/place.bin", import.meta.url).href,
    part: "places",
    pictures: {
      bench: new URL("../../assets/town/chemistry/bench.avif", import.meta.url).href,
      boards: new URL("../../assets/town/chemistry/boards.avif", import.meta.url).href,
      elements: new URL("../../assets/town/chemistry/elements.avif", import.meta.url).href,
      gate: new URL("../../assets/town/chemistry/gate.avif", import.meta.url).href,
      hexes: new URL("../../assets/town/chemistry/hexes.avif", import.meta.url).href,
      journey: new URL("../../assets/town/chemistry/journey.avif", import.meta.url).href,
      "labs-1": new URL("../../assets/town/chemistry/labs-1.avif", import.meta.url).href,
      "labs-2": new URL("../../assets/town/chemistry/labs-2.avif", import.meta.url).href,
      "labs-3": new URL("../../assets/town/chemistry/labs-3.avif", import.meta.url).href,
      names: new URL("../../assets/town/chemistry/names.avif", import.meta.url).href,
      props: new URL("../../assets/town/chemistry/props.avif", import.meta.url).href,
      sky: new URL("../../assets/town/chemistry/sky.avif", import.meta.url).href,
      things: new URL("../../assets/town/chemistry/things.webp", import.meta.url).href,
      tower: new URL("../../assets/town/chemistry/tower.avif", import.meta.url).href,
    },
    size: 790_000,
    lab: true,
    cloud: "rain",
    greets: {
      forge: {
        stands: [4.6, -18.8, Math.PI + 0.2],
        tilt: -0.28,
        lights: ["Cu", "Sn"],
        name: "הטבלה המחזורית",
        text: "כאן גרים כל היסודות. הנחושת (Cu) והבדיל (Sn) מהנפחייה מאירים, כל אחד במקום שלו.",
      },
    },
    people: { sun: "#ebe0ff", shade: "#8075bd", edge: "#ff9dba", bright: 0.98, from: [-0.6, 0.5, 0.6] },
  },
  {
    id: "body",
    title: "היכל השלדים",
    summary: "שלדים, לב שפועם ומוח, באולם אבן באור ערב",
    file: new URL("../../assets/town/body/place.bin", import.meta.url).href,
    body: new URL("../../assets/town/body/things.bin", import.meta.url).href,
    part: "body",
    // The ring is that of the geometry, and the paving and the sky are those of the forge.
    pictures: {
      blocks: new URL("../../assets/town/body/blocks.avif", import.meta.url).href,
      gate: new URL("../../assets/town/geometry/gate.avif", import.meta.url).href,
      paving: new URL("../../assets/town/forge/paving.avif", import.meta.url).href,
      planks: new URL("../../assets/town/body/boards.avif", import.meta.url).href,
      plate: new URL("../../assets/town/body/plate.avif", import.meta.url).href,
      sky: new URL("../../assets/town/forge/sky.avif", import.meta.url).href,
      slab: new URL("../../assets/town/body/slab.avif", import.meta.url).href,
    },
    size: 1_200_000,
    hint: { to: "biology", grows: "strand" },
    people: { sun: "#ffd9ae", shade: "#8a6f8c", edge: "#ffcf9a", bright: 1.0, from: [0.62, 0.64, -0.3] },
  },
];
/**
 * What nobody is told of: it isn't on the map and not in the search, and no sign leads there. One finds it by oneself, and
 * the way in is only open for whoever works it out.
 */
export const secrets: readonly (TownPlace & { from: string })[] = [
  {
    id: "math",
    from: "square",
    title: "חצר המתמטיקה",
    summary: "ארבע דלתות שמצוירות בגיר",
    file: new URL("../../assets/town/math/place.bin", import.meta.url).href,
    pictures: {
      chalk: new URL("../../assets/town/math/chalk.avif", import.meta.url).href,
      sky: new URL("../../assets/town/math/sky.avif", import.meta.url).href,
    },
    size: 18_000,
    chalk: true,
    people: { sun: "#f2f8f6", shade: "#7f93a6", edge: "#bfe6ee", bright: 1.02, from: [-0.45, 0.66, 0.6] },
  },
];
/** The place that one is in on the map, while one is in a secret one. */
export const outside = (id: string) => secrets.find((p) => p.id === id)?.from;
export const placeById = (id?: string | null): TownPlace | undefined =>
  places.find((p) => p.id === id) ?? secrets.find((p) => p.id === id);

/** Some gates lead into a game. Which one it is, the app knows. */
export const intoGames = {
  roofs: "רחוב הגגות",
  stage: "רחבות האור",
  fields: "השדות",
  mosaic: "הפסיפס",
  forge: "הנפחייה",
  rain: "מעגל הגשם",
  physics: "רחוב הפיזיקה",
  sea: "ים המפלצות",
  winds: "השיט ברוח",
  vessel: "המסע בכלי הדם",
  mirrors: "הטעות קמה לחיים",
  potions: "חדר השיקויים",
  race: "מרוץ לפי האוזן",
  states: "מסע בהר",
} as const;
/** The place whose gate leads into each of them. */
export const inside: Record<string, string> = {
  roofs: "geometry",
  stage: "geometry",
  fields: "geometry",
  mosaic: "geometry",
  forge: "square",
  rain: "countries",
  physics: "square",
  sea: "square",
  winds: "sea",
  vessel: "body",
  mirrors: "languages",
  potions: "chemistry",
  race: "languages",
  states: "chemistry",
};
/**
 * What one gets to only from inside a game, once one has found out that it is there. So it isn't on the map, which would
 * tell it, and whoever is in it is marked at that game.
 */
export const under: Record<string, string> = { mine: "forge" };
/** The street on whose map a place or a game stands. A game can be entered from another one, such as the sailing from the sea. */
export const streetOf = (id: string): string =>
  !inside[id] || pictures[id] ? id : streetOf(inside[id] as string);
/** A street that one reaches only through another one, and not from the square. */
export const beyond: Record<string, string> = { body: "biology" };
/** Where one is when one has gone out of a place or a game. Nothing is outside of the square. */
export const homeOf = (id: string): string | undefined =>
  id === "square" ? undefined : (outside(id) ?? inside[id] ?? under[id] ?? beyond[id] ?? "square");
export const titles: Record<string, string> = {
  ...Object.fromEntries([...places, ...secrets].map((p) => [p.id, p.title])),
  ...intoGames,
  mine: "המכרה",
};
/** Where one can go from a place, for a device that can't show it. The same gates as in its file, but for the secret ones. */
export const waysFrom = (id: string): string[] => {
  const from = outside(id);
  if (from) return [from, "times", "harbour", "fractions", "geometry"];
  const games = Object.keys(inside).filter((to) => inside[to] === id);
  if (id === "square")
    return [
      "times",
      "fractions",
      "geometry",
      "harbour",
      "languages",
      "biology",
      "countries",
      "chemistry",
      ...games,
    ];
  const further = Object.keys(beyond).filter((to) => beyond[to] === id);
  return [beyond[id] ?? "square", ...games, ...further];
};

/**
 * Where every place lies on the map of the world: column and row. Each is on the side of the square that it is on from
 * close too (atlas.ts), so one learns where things are only once. What lies before the first row or column has -1.
 */
export const lies: Record<string, [column: number, row: number]> = {
  biology: [0, 0],
  countries: [1, 0],
  chemistry: [2, 0],
  geometry: [0, 1],
  square: [1, 1],
  languages: [2, 1],
  harbour: [0, 2],
  fractions: [1, 2],
  times: [2, 2],
  fields: [0, 3],
  forge: [2, 3],
  body: [0, -1],
};
/** The same on a screen that is wider than high, where a fourth row has no room: a fourth column stands beside them. */
export const aside: Record<string, [column: number, row: number]> = {
  ...lies,
  fields: [3, 0],
  forge: [3, 2],
  body: [-1, 0],
};
/** The places close to a place. The square is close to all of them, and the fields lie behind the geometry. */
const roads: Record<string, string[]> = {
  square: [
    "geometry",
    "harbour",
    "fractions",
    "times",
    "languages",
    "countries",
    "biology",
    "chemistry",
    "forge",
  ],
  geometry: ["square", "harbour", "biology", "fields"],
  harbour: ["square", "geometry", "fractions"],
  fractions: ["square", "harbour", "times"],
  times: ["square", "fractions", "languages"],
  languages: ["square", "times", "chemistry"],
  countries: ["square", "biology", "chemistry"],
  biology: ["square", "countries", "geometry", "body"],
  body: ["biology", "square"],
  chemistry: ["square", "countries", "languages"],
  fields: ["geometry", "harbour", "square"],
  forge: ["square"],
};
/** The place with a gate to this one, by what was seen from above. */
const gateTo = (id: string) => {
  const maps = above as unknown as Record<string, { gates: Record<string, unknown> }>;
  return Object.keys(maps).find((from) => roads[from] && maps[from]?.gates[id]);
};
/**
 * A game that has no place of its own on the map is inside the street of its gate. A new place that isn't in `roads` yet is
 * close to the one with the gate to it, and to what is close to that.
 */
export const nearTo = (id: string) => {
  if (outside(id)) return waysFrom(id);
  const street = inside[id] ? streetOf(id) : (gateTo(id) ?? "geometry");
  const fresh = places.map((p) => p.id).filter((to) => to !== id && !roads[to] && gateTo(to) === id);
  return roads[id] ? [...roads[id], ...fresh] : [street, ...(roads[street] ?? [])];
};

/** What a place is made of, without whoever walks there. */
export const filesOf = (id: string): Files => {
  const place = placeById(id);
  if (!place) return [];
  const lies = place.lying && lyingMap(place.lying);
  return [
    place.file,
    ...(place.body ? [place.body] : []),
    ...Object.values(place.pictures),
    ...(spots[id] ? [sheet.url] : []),
    ...(lies ? [lies] : []),
  ];
};

/** What is seen through a gate, by the place it leads to. */
export const views: Record<string, string> = {
  square: new URL("../../assets/town/views/square.webp", import.meta.url).href,
  times: new URL("../../assets/town/views/times.webp", import.meta.url).href,
  fractions: new URL("../../assets/town/views/fractions.webp", import.meta.url).href,
  harbour: new URL("../../assets/town/views/harbour.webp", import.meta.url).href,
  geometry: new URL("../../assets/town/views/geometry.webp", import.meta.url).href,
  biology: new URL("../../assets/town/views/biology.webp", import.meta.url).href,
  languages: new URL("../../assets/town/views/languages.webp", import.meta.url).href,
  countries: new URL("../../assets/town/views/countries.webp", import.meta.url).href,
  chemistry: new URL("../../assets/town/views/chemistry.webp", import.meta.url).href,
  roofs: new URL("../../assets/town/views/roofs.webp", import.meta.url).href,
  stage: new URL("../../assets/town/views/stage.webp", import.meta.url).href,
  fields: new URL("../../assets/town/views/fields.webp", import.meta.url).href,
  forge: new URL("../../assets/town/views/forge.webp", import.meta.url).href,
  mosaic: new URL("../../assets/town/views/mosaic.webp", import.meta.url).href,
  rain: new URL("../../assets/town/views/rain.webp", import.meta.url).href,
  physics: new URL("../../assets/town/views/physics.webp", import.meta.url).href,
  sea: new URL("../../assets/town/views/sea.avif", import.meta.url).href,
  winds: new URL("../../assets/town/views/winds.avif", import.meta.url).href,
  vessel: new URL("../../assets/town/views/vessel.webp", import.meta.url).href,
  body: new URL("../../assets/town/views/body.webp", import.meta.url).href,
  math: new URL("../../assets/ways/to/math.avif", import.meta.url).href,
  mirrors: new URL("../../assets/town/views/mirrors.webp", import.meta.url).href,
  potions: new URL("../../assets/town/views/potions.avif", import.meta.url).href,
  race: new URL("../../assets/town/views/race.avif", import.meta.url).href,
  states: new URL("../../assets/town/views/states.avif", import.meta.url).href,
};

/**
 * The same, larger, for whoever stands right before the gate. It is of the part that the place itself is of, and the gate
 * is closed until that part is here. The map and the menu take the small one.
 */
export const closeUp: Record<string, string> = {
  states: new URL("../../assets/town/states/gate.avif", import.meta.url).href,
};

/** A place as it is seen from high up, for the near map. Points on it go from 0 to 1, from the left and from the top. */
export interface PlaceMap {
  url: string;
  size: [w: number, h: number];
  gates: Record<string, [x: number, y: number]>;
  start: [x: number, y: number];
  /** Where a point of the ground is on it. */
  on(x: number, z: number): [x: number, y: number];
}
const pictures: Record<string, string> = {
  square: new URL("../../assets/town/maps/square.webp", import.meta.url).href,
  times: new URL("../../assets/town/maps/times.webp", import.meta.url).href,
  fractions: new URL("../../assets/town/maps/fractions.webp", import.meta.url).href,
  harbour: new URL("../../assets/town/maps/harbour.webp", import.meta.url).href,
  geometry: new URL("../../assets/town/maps/geometry.webp", import.meta.url).href,
  biology: new URL("../../assets/town/maps/biology.webp", import.meta.url).href,
  languages: new URL("../../assets/town/maps/languages.webp", import.meta.url).href,
  countries: new URL("../../assets/town/maps/countries.webp", import.meta.url).href,
  chemistry: new URL("../../assets/town/maps/chemistry.webp", import.meta.url).href,
  body: new URL("../../assets/town/maps/body.webp", import.meta.url).href,
};
/** So far to the side and down. */
const BESIDE = [0.03, 0.07] as const;
export function mapOf(id: string): PlaceMap | undefined {
  const it = (above as unknown as Record<string, Omit<PlaceMap, "url" | "on"> & { ground: number[][] }>)[id];
  const url = pictures[id];
  if (!it || !url) return undefined;
  const { ground, ...rest } = it;
  const gates = { ...rest.gates };
  // What is entered from a game of this street stands beside it.
  for (const [to, from] of Object.entries(inside)) {
    const at = gates[from];
    if (at && !gates[to] && streetOf(to) === id) gates[to] = [at[0] + BESIDE[0], at[1] + BESIDE[1]];
  }
  return {
    ...rest,
    gates,
    url,
    on(x, z) {
      const [a = 0, b = 0, w = 1] = ground.map(([p = 0, q = 0, r = 0]) => p * x + q * z + r);
      return [(a / w + 1) / 2, (1 - b / w) / 2];
    },
  };
}
