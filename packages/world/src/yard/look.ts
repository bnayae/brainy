import type { Files } from "../ahead";
import type { Paint } from "../characters";
import { lookOf } from "../street/looks";
import type { StreetLook } from "../street/looks/look";
import type { TilePaint } from "./tiles";

const file = {
  model: new URL("../../assets/stage/stage.bin", import.meta.url).href,
  city: {
    people: new URL("../../assets/stage/city-people.avif", import.meta.url).href,
    near: new URL("../../assets/stage/city-near.webp", import.meta.url).href,
    ground: new URL("../../assets/stage/city-ground.webp", import.meta.url).href,
    nearGlow: new URL("../../assets/stage/glow-near.avif", import.meta.url).href,
    groundGlow: new URL("../../assets/stage/glow-ground.avif", import.meta.url).href,
    around: new URL("../../assets/stage/city-around.avif", import.meta.url).href,
  },
  sketch: {
    people: new URL("../../assets/stage/sketch-people.avif", import.meta.url).href,
    near: new URL("../../assets/stage/sketch-near.webp", import.meta.url).href,
    ground: new URL("../../assets/stage/sketch-ground.avif", import.meta.url).href,
    around: new URL("../../assets/stage/sketch-around.avif", import.meta.url).href,
  },
};

/** How the stage is painted. The circles and the marks come from the look of the street. */
export interface YardLook {
  street: StreetLook;
  tiles: TilePaint;
  model: string;
  maps: {
    people: string;
    near: string;
    ground: string;
    nearGlow: string | null;
    groundGlow: string | null;
    around: string;
  };
  /** The colours of the lamps, one after another. */
  lamps: readonly string[];
  haze: string;
  people: Paint;
  /** The lines of the drawings in the circles. */
  pad: { line: string; fill: string };
}
export function yardLook(id: string): YardLook {
  const street = lookOf(id);
  if (street.circles.inked)
    return {
      street,
      tiles: { inked: true, dark: "#ffffff", line: "#111111", spill: "#111111" },
      model: file.model,
      maps: { ...file.sketch, nearGlow: null, groundGlow: null },
      lamps: ["#111111", "#111111", "#111111"],
      haze: "#ffffff",
      people: street.people,
      pad: { line: "#111111", fill: "#ffffff" },
    };
  return {
    street,
    // After sunset, so that one sees what the light does.
    tiles: { inked: false, dark: "#14131f", line: "#efe8ff", spill: "#ff7a1a" },
    model: file.model,
    maps: file.city,
    lamps: ["#ff4f9a", "#8a5cff", "#ffb545", "#2fd6e0"],
    haze: "#2a2450",
    people: { inked: false, sun: "#fff0f6", shade: "#8f86c8", edge: "#e2b0ff", shadow: 0.5 },
    pad: { line: "#fff3d6", fill: "#5b2a9e" },
  };
}

/** What the stage is made of. The band comes later by itself. */
export function stageFiles(id: string): Files {
  const { model, maps } = yardLook(id);
  return [model, ...Object.values(maps).filter((url) => url !== null)];
}
