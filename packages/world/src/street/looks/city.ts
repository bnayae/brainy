import { Vector3 } from "three";
import { PaintedPlace } from "../place/painted";
import { places } from "../rooftops/places";
import { roof, statue } from "./cover";
import type { StreetLook } from "./look";

/** Towards the sun of the area: the same as in its file (assets/geometry/area.bin). */
export const DAY = new Vector3(-0.46, 0.74, 0.6).normalize();
/** How high the pavement is, where the statues stand. */
const PAVEMENT = 0.12;
const tins = ["#3f86d0", "#e2583f", "#7d4fc0"];
const frames = ["#e2583f", "#3fa3ad", "#e0a62f"];

/** The painted geometry area, on a sunny day. */
export const city: StreetLook = {
  place: (signal) =>
    new PaintedPlace(
      {
        area: new URL("../../../assets/geometry/area.bin", import.meta.url).href,
        // The bundler has to see every address as it is.
        pictures: {
          far: new URL("../../../assets/geometry/far.webp", import.meta.url).href,
          ground: new URL("../../../assets/geometry/ground.webp", import.meta.url).href,
          homes: new URL("../../../assets/geometry/homes.webp", import.meta.url).href,
          left: new URL("../../../assets/geometry/left.webp", import.meta.url).href,
          marks: new URL("../../../assets/geometry/marks.webp", import.meta.url).href,
          play: new URL("../../../assets/geometry/play.webp", import.meta.url).href,
          props: new URL("../../../assets/geometry/props.webp", import.meta.url).href,
          right: new URL("../../../assets/geometry/right.webp", import.meta.url).href,
          sky: new URL("../../../assets/geometry/sky.webp", import.meta.url).href,
          tall: new URL("../../../assets/geometry/tall.webp", import.meta.url).href,
          tents: new URL("../../../assets/geometry/tents.webp", import.meta.url).href,
          things: new URL("../../../assets/geometry/things.webp", import.meta.url).href,
          tower: new URL("../../../assets/geometry/tower.webp", import.meta.url).href,
        },
        cover: "homes",
        size: 2_030_000,
        far: "#ccd9eb",
      },
      signal,
    ),
  gateMap: new URL("../../../assets/city-gate.webp", import.meta.url).href,
  people: {
    inked: false,
    light: DAY,
    sun: "#ffffff",
    shade: "#b3abd2",
    edge: "#fff0cf",
    bright: 1.22,
    shadow: 0.36,
  },
  gate: { inked: false, lights: ["#ff4fd8", "#35f0ff", "#ffe11f", "#8a5bff"] },
  circles: { inked: false, line: "#fff3d6", fill: tins, parts: { statue: frames } },
  marks: {
    corner: { fill: "#2fbd80", line: "#a5ffd6", edge: "#0c2a20" },
    square: { fill: "#ffe11f", line: "#ffe11f", clear: 0.74 },
    outline: "#ffffff",
    sign: { back: "#0d0e16", text: "#ffffff", line: null, font: '"Rubik Variable", sans-serif' },
  },
  models: { roof, statue: statue(PAVEMENT - places.statue[0].y, DAY) },
  front: { roof: 0.18, statue: 0.065 },
};
