import type { On } from "./plan";

/**
 * The real thing behind its sign, sprayed on the concrete, so that one sees what a sign stands for: the bulb behind the
 * circle with the X, the battery behind the two lines, the switch behind its lever. They are painted for a dark street, and only the
 * bulb changes: it is warm as long as its sign shines.
 */
export interface Thing {
  kind: "battery" | "lamp" | "switch" | "meter" | "resistor" | "fuse";
  at: On;
  turn: number;
  mirror: boolean;
  /** A battery that looks the other way. */
  turned?: boolean;
  /** How strong it shines, and whether its thread is torn. */
  much?: number;
  burnt?: boolean;
  /** Nothing flows in it, whatever shines beside it. */
  dark?: boolean;
}

const INK = "#0f0c18";
/** Always the same chance, so that what is painted again stays as it was. */
function chance(seed: number) {
  let s = seed;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}
/** A shape in units of the plan, its paint, and how strong the cloud of the spray around it is. */
type Coat = readonly [path: string, paint: string, cloud?: number];

const GLASS = "M-.24 .60C-.27 .40 -.62 .20 -.62 -.14A.62 .62 0 0 1 .62 -.14C.62 .20 .27 .40 .24 .60Z";
const CAP = "M-.25 .60H.25V.88Q.25 .93 .20 .94L.10 1.02H-.10L-.20 .94Q-.25 .93 -.25 .88Z";
const BODY =
  "M-.50 -.37H.30Q.36 -.37 .36 -.31V.31Q.36 .37 .30 .37H-.50Q-.56 .37 -.56 .31V-.31Q-.56 -.37 -.50 -.37Z";
const TOP = "M.02 -.37H.30Q.36 -.37 .36 -.31V.31Q.36 .37 .30 .37H.02Z";
const PLATE =
  "M-.64 -.20H.64Q.72 -.20 .72 -.12V.16Q.72 .24 .64 .24H-.64Q-.72 .24 -.72 .16V-.12Q-.72 -.20 -.64 -.20Z";

/** The case of a meter, with its two ears, and the screws in them. */
const CASE =
  "M-.50 -.56H.50Q.58 -.56 .58 -.48V.56Q.58 .64 .50 .64H-.50Q-.58 .64 -.58 .56V-.48Q-.58 -.56 -.50 -.56Z";

/** A resistor is thick at its two ends, with rings of paint around it, and a fuse is a tube of glass between two caps. */
const CLAY =
  "M-.76 -.30Q-.56 -.48 -.38 -.36H.38Q.56 -.48 .76 -.30V.30Q.56 .48 .38 .36H-.38Q-.56 .48 -.76 .30Z";
const ring = (x: number) => `M${x - 0.07} -.36H${x + 0.07}V.36H${x - 0.07}Z`;
const PIPE =
  "M-.66 -.34H.66Q.74 -.34 .74 -.26V.26Q.74 .34 .66 .34H-.66Q-.74 .34 -.74 .26V-.26Q-.74 -.34 -.66 -.34Z";

const coats: Readonly<Record<Thing["kind"], (lit: boolean, burnt?: boolean) => readonly Coat[]>> = {
  battery: () => [
    [BODY, "#4b4468", 1],
    [TOP, "#b4603f"],
    ["M.40 -.15H.48Q.52 -.15 .52 -.11V.11Q.52 .15 .48 .15H.40Z", "#9aa0b0"],
  ],
  lamp: (lit, burnt) => [
    [GLASS, burnt ? "#3a3440" : lit ? "#ffc766" : "#7f88a3", 1],
    [CAP, lit ? "#c98f42" : "#8a6a3c"],
  ],
  switch: () => [
    [PLATE, "#566083", 1],
    ["M-.58 -.13H-.32V.17H-.58Z", "#9a6a44"],
    ["M.32 -.13H.58V.17H.32Z", "#9a6a44"],
  ],
  meter: () => [[CASE, "#566083", 1]],
  resistor: () => [
    [CLAY, "#b79c6c", 1],
    [ring(-0.24), "#a83a1c"],
    [ring(0), "#4b3a86"],
    [ring(0.26), "#c08a30"],
  ],
  fuse: (_, burnt) => [
    [PIPE, burnt ? "#3a3440" : "#6f93a0", 1],
    ["M-.74 -.26Q-.74 -.34 -.66 -.34H-.44V.34H-.66Q-.74 .34 -.74 .26Z", "#a7adba"],
    ["M.74 -.26Q.74 -.34 .66 -.34H.44V.34H.66Q.74 .34 .74 .26Z", "#a7adba"],
  ],
};
/** The light edge and the lines of the pen that are inside it. */
const inside: Readonly<Record<Thing["kind"], readonly [light: string, lines: string]>> = {
  battery: ["M-.41 -.28H.31", "M0 -.38V.38M-.44 .26H-.07"],
  lamp: [
    "M-.45 -.30A.50 .50 0 0 1 -.16 -.57",
    "M-.25 .71H.25M-.25 .82H.25M-.10 .58L-.16 .30M.10 .58L.16 .30",
  ],
  switch: ["M-.61 -.19H.61", "M-.45 .07V.09M.45 .07V.09M-.25 .17H.25"],
  resistor: ["M-.62 -.27H.62", "M-.38 -.34V.34M.38 -.34V.34"],
  fuse: ["M-.38 -.25H.38", "M-.60 -.34V.34M.60 -.34V.34"],
  meter: ["M-.46 -.49H.46", "M-.47 .54L-.41 .54M.41 .54L.47 .54M-.47 -.43L-.44 -.43M.44 -.43L.47 -.43"],
};
/** How far its paint goes, for the grains that fell beside it. */
const spread: Readonly<Record<Thing["kind"], readonly [x: number, y: number, mid: number]>> = {
  battery: [0.5, 0.42, 0],
  lamp: [0.62, 0.72, 0.1],
  switch: [0.72, 0.24, 0],
  meter: [0.58, 0.6, 0.04],
  resistor: [0.74, 0.34, 0],
  fuse: [0.72, 0.32, 0],
};

/** `u`: how many dots a unit is. The pen already stands in its middle. */
export function spray(c: CanvasRenderingContext2D, t: Thing, u: number, lit: boolean) {
  c.save();
  // A bulb stands upright however its wire goes, and so does what has to be read. The others lie along it.
  if (t.kind !== "lamp" && t.kind !== "meter") {
    c.rotate(t.turn);
    c.scale(t.turned ? -1 : 1, t.mirror ? -1 : 1);
  }
  const shape = (d: string) => {
    const p = new Path2D();
    p.addPath(new Path2D(d), { a: u, d: u });
    return p;
  };
  c.lineCap = c.lineJoin = "round";
  const warm = lit && t.kind === "lamp";
  if (warm) {
    const much = Math.min(1.6, t.much ?? 1);
    c.globalAlpha = Math.min(1, much);
    const glow = c.createRadialGradient(0, -0.1 * u, 0.3 * u, 0, -0.1 * u, 1.35 * Math.max(1, much) * u);
    glow.addColorStop(0, "#ffb63ca8");
    glow.addColorStop(0.45, "#ffa42e4d");
    glow.addColorStop(1, "#ffa42e00");
    c.fillStyle = glow;
    c.fillRect(-2.3 * u, -2.4 * u, 4.6 * u, 4.6 * u);
    c.globalAlpha = 1;
  }
  const all = coats[t.kind](lit, t.burnt);
  for (const [d, paint, cloud] of all) {
    const p = shape(d);
    c.fillStyle = paint;
    if (cloud) {
      // The cloud of the can goes over the edge of the shape.
      c.save();
      c.shadowColor = paint;
      c.shadowBlur = 0.2 * u;
      c.globalAlpha = 0.75;
      c.fill(p);
      c.restore();
    } else c.fill(p);
  }
  // Darker below, as the light comes from above, and the concrete shows through where the paint is thin.
  const rand = chance(t.kind.length * 7919 + 13);
  c.save();
  for (const [d] of all) {
    c.save();
    c.clip(shape(d));
    const dark = c.createLinearGradient(0, -0.6 * u, 0, 0.9 * u);
    dark.addColorStop(0.35, "#0f0c1800");
    dark.addColorStop(1, warm ? "#8a3a1266" : "#0f0c1880");
    c.fillStyle = dark;
    c.fillRect(-u, -u, 2 * u, 2.2 * u);
    c.restore();
  }
  if (warm) {
    c.clip(shape(GLASS));
    c.globalAlpha = Math.min(1, (t.much ?? 1) ** 1.5);
    const core = c.createRadialGradient(0, -0.08 * u, 0, 0, -0.08 * u, 0.6 * u);
    core.addColorStop(0, "#fff3cf");
    core.addColorStop(0.55, "#ffdf95cc");
    core.addColorStop(1, "#ffc76600");
    c.fillStyle = core;
    c.fillRect(-u, -u, 2 * u, 2 * u);
  }
  c.restore();
  const [wide, high, mid] = spread[t.kind];
  const grain = (r: number, x: number, y: number) => {
    c.beginPath();
    c.arc(x * u, y * u, r * u, 0, 7);
    c.fill();
  };
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.globalAlpha = warm ? 0.12 : 0.4;
  for (let i = 0; i < 70; i++)
    grain(0.006 + 0.016 * rand() ** 2, (rand() * 2 - 1) * wide, mid + (rand() * 2 - 1) * high);
  c.restore();
  // The pen goes around it, and a little beside the paint, as a hand does it.
  c.strokeStyle = INK;
  for (const [d] of all) {
    c.lineWidth = 0.075 * u;
    c.stroke(shape(d));
  }
  const [light, lines] = inside[t.kind];
  c.lineWidth = 0.035 * u;
  c.stroke(shape(lines));
  c.strokeStyle = warm ? "#fff6dd" : "#dfe6f58c";
  c.lineWidth = 0.05 * u;
  c.stroke(shape(light));
  c.fillStyle = all[0]?.[1] ?? INK;
  c.globalAlpha = 0.8;
  for (let i = 0; i < 46; i++) {
    const a = rand() * 2 * Math.PI;
    const far = 1.12 + 0.5 * rand() ** 2;
    grain(0.006 + 0.014 * rand() ** 2, Math.cos(a) * wide * far, mid + Math.sin(a) * (high + 0.12) * far);
  }
  c.restore();
}

/** The same paints for what is shown from near, in the round glass over the wall. */
export const PAINTS = {
  "--es-wall": "#474a5c",
  "--es-crack": "#2a2b3a",
  "--es-ink": "#14101f",
  "--es-coat": "#3fd6f2",
  "--es-core": "#17475c",
  "--es-charge": "#ffc25a",
  "--es-edge": "#6b3a10",
  "--es-chalk": "#fff8ea",
  "--es-air": "#cfd6e6",
  "--es-lit": "#ffc766",
  "--es-hot": "#fff3cf",
  "--es-copper": "#b4603f",
  "--es-iron": "#8b929d",
  "--es-thin": "#b79bff",
  "--es-red": "#ff5436",
} as const;
