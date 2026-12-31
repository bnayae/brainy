import type { Spot, View } from "../town/live";
import type { TownPlace } from "../town/places";
import { ANVIL, ahead, GIANT, onBench, POSTS, SMITH, STRIKES } from "./site";

/** The place itself. It belongs to a game, so it isn't one of the places of the world that one walks through. */
export const forge: TownPlace = {
  id: "forge",
  title: "הנפחייה של הפייסטוס",
  summary: "סדנה בתוך הר געש, וענק מברונזה שצריך להשלים",
  file: new URL("../../assets/town/forge/place.bin", import.meta.url).href,
  pictures: {
    boards: new URL("../../assets/town/forge/boards.webp", import.meta.url).href,
    cave: new URL("../../assets/town/forge/cave.webp", import.meta.url).href,
    frames: new URL("../../assets/town/forge/frames.webp", import.meta.url).href,
    gate: new URL("../../assets/town/forge/gate.webp", import.meta.url).href,
    ground: new URL("../../assets/town/forge/ground.webp", import.meta.url).href,
    hearth: new URL("../../assets/town/forge/hearth.webp", import.meta.url).href,
    paving: new URL("../../assets/town/forge/paving.webp", import.meta.url).href,
    shop: new URL("../../assets/town/forge/shop.webp", import.meta.url).href,
    sky: new URL("../../assets/town/forge/sky.webp", import.meta.url).href,
    talos: new URL("../../assets/town/forge/talos.webp", import.meta.url).href,
  },
  size: 1_300_000,
  people: { sun: "#ffe6cc", shade: "#c79a96", edge: "#ffb066", bright: 1.16, from: [-0.5, 0.45, 0.75] },
  lives: {
    file: new URL("../../assets/town/forge/smith.glb", import.meta.url).href,
    tall: 1.2,
    at: POSTS.home,
  },
};

/** Where one can do something: at the bench one casts bronze, and at the others there is a story. */
export const spots: readonly (Spot & { id: "bench" | "hephaestus" | "talos" | "cyclopes" | "prometheus" })[] =
  [
    { id: "bench", x: 0.9, z: 12.6 },
    { id: "hephaestus", x: ahead(4.6, 0, -2.6)[0], z: ahead(4.6, 0, -2.6)[2] },
    { id: "talos", x: GIANT[0], z: GIANT[2] + 8.6 },
    { id: "cyclopes", x: -5.2, z: 6.6 },
    { id: "prometheus", x: 5, z: -5.8 },
  ];

const [bx, , bz] = onBench(0, 0);
const { x: ax, z: az } = ANVIL;
const stand: [number, number, number] = [
  STRIKES[0] - SMITH.far * Math.sin(SMITH.faces),
  STRIKES[2] - SMITH.far * Math.cos(SMITH.faces),
  SMITH.faces,
];
const pour: View = {
  wide: { from: [bx + 0.9, 3.5, bz + 2.6], to: [0.4, 0.6, 2.4], fov: 50 },
  tall: { from: [1.9, 5.4, bz + 3.2], to: [0.15, 0.5, 2.6], fov: 62 },
};
/** What the camera looks at while one doesn't walk. */
export const shots: Record<"bench" | "pour" | "runs" | "strike" | "giant", View> = {
  bench: {
    wide: { from: [bx + 0.3, 3.05, bz + 4.4], to: [bx + 0.3, 1.55, bz - 1.6], fov: 50 },
    tall: { from: [bx + 0.1, 4.3, bz + 5.5], to: [bx + 0.1, 0.9, bz - 0.8], fov: 62 },
    // Behind the bench, so that one sees who works there, and it doesn't hide the furnace.
    stand: { wide: [bx + 2.3, bz - 1.85, 0.05], tall: [bx + 1.1, bz - 1.75, 0.05] },
  },
  /** From the furnace to the mould, while the metal runs. Meanwhile whoever plays goes to the anvil. */
  pour,
  runs: { ...pour, stand: { wide: stand, tall: stand } },
  /** Whoever plays tries the plate on the anvil. From the side, so that one sees the hammer come down, and the fire behind. */
  strike: {
    wide: { from: [ax + 2.5, 1.7, az + 2.95], to: [ax + 0.05, 1.05, az - 0.35], fov: 37 },
    tall: { from: [ax + 2.97, 1.98, az + 3.72], to: [ax + 0.09, 0.98, az - 0.25], fov: 51 },
    stand: { wide: stand, tall: stand },
  },
  giant: {
    wide: { from: [1.4, 3.4, 1.8], to: [2.1, 6.6, -17], fov: 46 },
    tall: { from: [1.6, 3.2, 2.2], to: [2.1, 6.4, -17], fov: 66 },
  },
};
