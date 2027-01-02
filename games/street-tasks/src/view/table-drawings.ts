import { inCircleOf } from "@brainy/world/town/plays";
import type { Option, Why } from "../logic";

type Draw = (c: CanvasRenderingContext2D, w: number) => void;
const LINE = "#fffaf0";

/** Drawn with one line in a square of 100, in the near half of a circle, where whoever stands there doesn't hide it. */
const line =
  (path: string, wide = 5): Draw =>
  (c, w) => {
    c.save();
    c.translate(w * 0.5, w * 0.6);
    c.scale(w / 190, w / 190);
    c.translate(-50, -50);
    c.strokeStyle = LINE;
    c.lineWidth = wide;
    c.lineCap = c.lineJoin = "round";
    c.stroke(new Path2D(path));
    c.restore();
  };
const AIR = line("M12 34h50c14 0 14-20 1-20-7 0-10 5-9 10M12 52h66c16 0 15 22 1 22-7 0-11-5-10-10M12 70h34");
const ROD = line("M38 14h24v66a12 12 0 0 1-24 0zM38 30h24");
const GLASS = line("M30 12h40M36 12v62a14 14 0 0 0 28 0V12M36 44c9 6 19-5 28 0");
const HEAP = line("M10 80h80M20 80c8-34 22-42 30-42s22 8 30 42M40 58h.1M56 64h.1M50 48h.1");
const GONE = line("M10 80h80M34 62 66 30M34 30l32 32");
const BUBBLES = line("M34 74a11 11 0 1 0 .1 0M66 56a8 8 0 1 0 .1 0M44 32a6 6 0 1 0 .1 0");
const WAYS: Readonly<Record<string, Draw>> = {
  warm: line(
    "M50 88c-20 0-28-13-28-27 0-18 18-24 20-49 16 8 20 22 19 31 5-2 8-6 9-11 9 10 11 20 11 29 0 15-10 27-31 27z",
  ),
  cold: line("M50 10v80M15 30l70 40M85 30 15 70M40 18l10 9 10-9M40 82l10-9 10 9"),
  powder: HEAP,
  lump: line("M10 80h80M30 78l-8-24 20-24 26 4 12 24-10 20zM42 30l8 24 30 4M50 54 40 78"),
  with: HEAP,
  without: GONE,
};
/** The three answers of each question, in the order of table-words.ts. */
const ANSWERS: Readonly<Record<Why, readonly [Draw, Draw, Draw]>> = {
  left: [inCircleOf("H2O"), inCircleOf("HCl"), inCircleOf("NaOH")],
  gas: [GLASS, ROD, AIR],
  foam: [GLASS, HEAP, AIR],
  helper: [HEAP, GONE, BUBBLES],
  silver: [GLASS, ROD, AIR],
  blue: [inCircleOf("Cu"), inCircleOf("Ag"), AIR],
};
const ACID = inCircleOf("HCl");
const BASE = inCircleOf("NaOH");
const metals = new Map<string, Draw>();

/** What is drawn in the circle of a choice. It is the same drawing every time, so it is drawn once. */
export function pictureOf(o: Option): Draw | undefined {
  if (o.kind === "add") return o.add === "acid" ? ACID : BASE;
  if (o.kind === "way") return WAYS[o.way];
  if (o.kind === "why") return ANSWERS[o.of][o.answer];
  if (o.kind !== "metal") return undefined;
  const it = metals.get(o.metal) ?? inCircleOf(o.metal);
  metals.set(o.metal, it);
  return it;
}
