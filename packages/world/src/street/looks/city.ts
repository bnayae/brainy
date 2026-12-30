import { Color } from "three";
import type { Mark, Model, StreetLook } from "./look";
import { around, Faces, grow, ROOF, STATUE, slopes } from "./parts";

const paints = ["#2f6be0", "#f0502c", "#7a3fe0"];
const paint = (index: number) => new Color(paints[index % paints.length]);
const pane = (mark: Mark) => new Color(mark === "right" ? "#ffe38a" : "#5d7484");

const roof: Model = (p, index, mark) => {
  const f = new Faces();
  const { inset, outer } = around(p);
  const color = paint(index);
  f.prism(p, -0.5, 0, new Color("#f6f1e6"));
  f.prism(inset, -0.4, 0.02, pane(mark), true);
  f.frame(p, outer, -0.3, 0.16, color);
  f.frame(p, grow(p, 0.045), 0, 0.175, new Color(mark === "right" ? "#ffe11f" : "#fff1cf"), true);
  for (const { a, b, long, at, seams } of slopes(outer)) {
    f.quad([...a, ROOF], [...b, ROOF], [...b, 0.16], [...a, 0.16], color);
    const w = 0.028 / long;
    for (const t of seams) {
      f.prism([at(t - w, 0), at(t + w, 0), at(t + w, 0.07), at(t - w, 0.07)], ROOF, 0.16, color);
      f.quad(
        [...at(t - w, 0.07), 0.16],
        [...at(t - w, 0), 0.16],
        [...at(t + w, 0), 0.16],
        [...at(t + w, 0.07), 0.16],
        color,
      );
    }
  }
  return f.group();
};

const statue: Model = (p, index, mark) => {
  const f = new Faces();
  const { inset, outer } = around(p);
  const color = paint(index);
  f.prism(outer, STATUE, 0, color);
  f.prism(p, STATUE, 0.03, color.clone().lerp(new Color("#ffffff"), 0.16));
  f.prism(inset, STATUE, 0.05, pane(mark), true);
  f.frame(p, grow(p, 0.05), 0, 0.06, new Color(mark === "right" ? "#ffe11f" : "#35f0ff"), true);
  return f.group();
};

/** The city in full colour, in the evening sun. */
export const city: StreetLook = {
  street: new URL("../../../assets/street.bin", import.meta.url).href,
  maps: {
    near: new URL("../../../assets/city-near.webp", import.meta.url).href,
    ground: new URL("../../../assets/city-ground.webp", import.meta.url).href,
    far: new URL("../../../assets/city-far.webp", import.meta.url).href,
    gate: new URL("../../../assets/city-gate.webp", import.meta.url).href,
    decal: new URL("../../../assets/city-decal.webp", import.meta.url).href,
    sky: new URL("../../../assets/city-sky-only.webp", import.meta.url).href,
    skyFar: new URL("../../../assets/city-sky-far.webp", import.meta.url).href,
  },
  haze: "#c3c1cc",
  sight: 620,
  trees: "painted",
  people: {
    inked: false,
    sun: "#fff0dc",
    shade: "#8d86b4",
    edge: "#ffd9a8",
    shadow: 0.42,
  },
  court: { inked: false, line: "#f1ece6" },
  gate: { inked: false, lights: ["#ff4fd8", "#35f0ff", "#ffe11f", "#8a5bff"] },
  circles: { inked: false, line: "#fff3d6", fill: paints },
  marks: {
    corner: { fill: "#2fbd80", line: "#a5ffd6", edge: "#0c2a20" },
    square: { fill: "#ffe11f", line: "#ffe11f", clear: 0.74 },
    outline: "#ffffff",
    sign: { back: "#0d0e16", text: "#ffffff", line: null, font: '"Rubik Variable", sans-serif' },
  },
  models: { roof, statue },
  front: { roof: 0.18, statue: 0.065 },
};
