import { paintOf } from "@brainy/world/electric";
import { type Choice, type Exercise, say } from "../logic";

type Pen = CanvasRenderingContext2D;
/** What stands in a circle: a letter, or a word of one or two syllables. */
function word(c: Pen, wide: number, text: string) {
  c.textAlign = "center";
  c.textBaseline = "middle";
  // A number with a fraction, and one with its unit, are read from the left.
  c.direction = /[א-ת]/.test(text) ? "rtl" : "ltr";
  c.lineJoin = "round";
  const font = (px: number) => {
    c.font = `700 ${px}px "Rubik Variable", sans-serif`;
  };
  const most = wide * 0.62;
  font(most);
  const px = Math.min(most, (most * wide * 0.92) / c.measureText(text).width);
  font(px);
  c.lineWidth = px * 0.18;
  c.strokeStyle = "#14101f";
  c.strokeText(text, wide / 2, wide * 0.53);
  c.fillStyle = "#fff8ea";
  c.fillText(text, wide / 2, wide * 0.53);
}
/** The sign of the lamp, shining. */
function shines(c: Pen, wide: number) {
  const [m, r] = [wide / 2, wide * 0.2];
  c.lineCap = "round";
  for (const [colour, line] of [
    ["#14101f", 0.085],
    ["#ffc861", 0.045],
  ] as const) {
    c.strokeStyle = colour;
    c.lineWidth = wide * line;
    c.beginPath();
    c.arc(m, m, r, 0, 7);
    const d = r * 0.7;
    c.moveTo(m - d, m - d);
    c.lineTo(m + d, m + d);
    c.moveTo(m - d, m + d);
    c.lineTo(m + d, m - d);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * 2 * Math.PI;
      c.moveTo(m + Math.cos(a) * r * 1.45, m + Math.sin(a) * r * 1.45);
      c.lineTo(m + Math.cos(a) * r * 1.95, m + Math.sin(a) * r * 1.95);
    }
    c.stroke();
  }
}
/** A piece of the material, with its name. */
function material(c: Pen, wide: number, name: string) {
  c.beginPath();
  c.roundRect(wide * 0.01, wide * 0.27, wide * 0.98, wide * 0.46, wide * 0.05);
  c.fillStyle = paintOf(name);
  c.fill();
  c.lineWidth = wide * 0.03;
  c.strokeStyle = "#14101f";
  c.stroke();
  c.save();
  c.translate(wide * 0.02, wide * 0.02);
  word(c, wide * 0.96, name);
  c.restore();
}

/** Short enough for a circle. The whole of it is read above once one stands there. */
const SHORT: Readonly<Record<string, string>> = {
  both: "א+ב",
  one: "אחד",
  a: "א",
  b: "ב",
  even: "=",
  // A change that one makes to a circuit.
  place: "להזיז",
  longer: "ארוך",
  shorter: "לקצר",
  thicker: "+חוט",
  cell: "+סוללה",
  against: "להפוך",
  lamp: "+נורה",
  // What a lamp adds to.
  volts: "V",
  amps: "A",
  watts: "W",
};
export const drawingOf =
  (e: Exercise, { id, name }: Choice) =>
  (c: Pen, wide: number) =>
    id === "lights"
      ? shines(c, wide)
      : e.kind === "material"
        ? material(c, wide, name)
        : word(c, wide, SHORT[id] ?? say(Number(id)) ?? id);
