import { dir } from "@brainy/language";
import { bytes, kindOf } from "../../street/load";
import { type Form, line, photos, type Story } from "./news";
import table from "./news.json" with { type: "json" };
import type { Turn, Whose } from "./seen";

/** The pictures of each thing that happens, from `model/news.py`: a row for she, he and they, and in it before, midst and after. The table says where a row is, and from where to where there is something in each of its three. */
const files: Record<Turn, string> = {
  spill: new URL("../../../assets/words/news-spill.avif", import.meta.url).href,
  plant: new URL("../../../assets/words/news-plant.avif", import.meta.url).href,
  eat: new URL("../../../assets/words/news-eat.avif", import.meta.url).href,
  open: new URL("../../../assets/words/news-open.avif", import.meta.url).href,
  write: new URL("../../../assets/words/news-write.avif", import.meta.url).href,
  paint: new URL("../../../assets/words/news-paint.avif", import.meta.url).href,
  rain: new URL("../../../assets/words/news-rain.avif", import.meta.url).href,
};
const STATES = ["before", "midst", "after"] as const;
const rows = table as unknown as Record<
  Turn,
  Partial<Record<Whose, readonly [y: number, w: number, h: number, ...Box[]]>>
>;

const FONT = '"Rubik Variable", "Rubik", sans-serif';
const PAPER = "#fbf1d8";
const INK = "#2c2f36";
const RED = "#c0392f";
const TEAL = "#2f9d97";
type Ink = CanvasRenderingContext2D;
type Box = readonly [x: number, y: number, w: number, h: number];
export type Pictures = ReadonlyMap<Turn, ImageBitmap>;

/** Brings the pictures of some things. They stay until others are needed, because each of them is a few millions of dots. */
export class Plates {
  readonly #here = new Map<Turn, Promise<ImageBitmap | null>>();
  readonly #ready = new Map<Turn, ImageBitmap>();
  readonly #signal: AbortSignal;

  constructor(signal: AbortSignal) {
    this.#signal = signal;
  }
  get pictures(): Pictures {
    return this.#ready;
  }
  /** Answers once all of them are here, or with false when one of them can't come now. */
  async bring(turns: readonly Turn[]): Promise<boolean> {
    for (const [turn, picture] of [...this.#ready])
      if (!turns.includes(turn)) {
        picture.close();
        this.#ready.delete(turn);
        this.#here.delete(turn);
      }
    const all = await Promise.all(
      turns.map((turn) => {
        const here = this.#here.get(turn) ?? this.#load(turn);
        this.#here.set(turn, here);
        return here;
      }),
    );
    return all.every(Boolean);
  }
  async #load(turn: Turn) {
    try {
      const file = await bytes(files[turn], undefined, this.#signal);
      const picture = await createImageBitmap(new Blob([file], { type: kindOf(files[turn]) }));
      if (this.#signal.aborted) picture.close();
      else this.#ready.set(turn, picture);
      return picture;
    } catch {
      this.#here.delete(turn);
      return null;
    }
  }
  dispose() {
    for (const picture of this.#ready.values()) picture.close();
    this.#ready.clear();
    this.#here.clear();
  }
}

/** Fine dots of one ink on paper, as a pattern. They are only behind what one looks at. */
const dots = new Map<string, HTMLCanvasElement>();
function dotted(c: Ink, hue: string, much: number) {
  const side = 6;
  const key = `${hue}${much}`;
  const made = dots.get(key);
  const tile = made ?? Object.assign(document.createElement("canvas"), { width: side * 8, height: side * 8 });
  if (!made) {
    dots.set(key, tile);
    const d = tile.getContext("2d") as Ink;
    d.fillStyle = PAPER;
    d.fillRect(0, 0, side * 8, side * 8);
    d.fillStyle = hue;
    d.beginPath();
    for (let j = 0; j <= 16; j++)
      for (let i = 0; i <= 8; i++) {
        const [x, y] = [(i + (j % 2) / 2) * side, (j * side) / 2];
        d.moveTo(x + side, y);
        d.arc(x, y, side * much, 0, 7);
      }
    d.fill();
  }
  return c.createPattern(tile, "repeat") ?? hue;
}
/** What is behind them says when it was: fresh, or brown like an old photograph. */
const GROUNDS = {
  now: ["#8fd0c8", "#e0b878"],
  past: ["#d9b98a", "#b98f5e"],
  soon: ["#b9addb", "#d8bd8e"],
} as const;
const TELLS = { now: "עכשיו", past: "אתמול", soon: "עוד מעט" } as const;
/** So much of a thing may stand out of the frame below, where nothing of it is lost: then the faces are larger. */
const CLOSER: Record<Turn, number> = {
  spill: 1,
  plant: 1.06,
  eat: 1.16,
  open: 0.97,
  write: 1.1,
  paint: 1.06,
  rain: 1,
};

/** Somebody and the thing, standing in this box. `page`: a narrow page of a calendar, where something wide may go past the edge. */
function figures(
  c: Ink,
  pictures: Pictures,
  of: Omit<Story, "id">,
  [x, y, w, h]: Box,
  closer = CLOSER[of.turn],
  page = false,
) {
  const picture = pictures.get(of.turn);
  const row = rows[of.turn][of.who];
  if (!picture || !row) return;
  const at = STATES.indexOf(photos[of.form].state);
  const [top, cell] = row;
  const [left, up, right, low] = row[3 + at] as Box;
  const [wide, high] = [right - left, low - up];
  const k = Math.min((h * closer) / high, (w * (page && wide > high * 0.95 ? 1.06 : 1)) / wide);
  // Whoever is small in it stands on the floor, and whoever is large begins at the top.
  const down = high * k > h ? y : y + (h - high * k) * (page ? 0.6 : 1);
  c.drawImage(
    picture,
    at * cell + left,
    top + up,
    wide,
    high,
    x + (w - wide * k) / 2,
    down,
    wide * k,
    high * k,
  );
}
/** A bell that rings, in the inks of the press. */
function bell(c: Ink, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.lineCap = "round";
  for (const side of [-1, 1])
    for (const r of [56, 70]) {
      c.beginPath();
      c.arc(0, 0, r, side > 0 ? -0.5 : Math.PI - 0.5, side > 0 ? 0.5 : Math.PI + 0.5);
      c.stroke();
    }
  c.rotate(-0.22);
  c.lineWidth = 6;
  c.lineJoin = "round";
  c.beginPath();
  c.arc(0, -45, 9, 0, 7);
  c.stroke();
  c.fillStyle = "#a8702a";
  c.beginPath();
  c.arc(4, 38, 11, 0, 7);
  c.fill();
  c.stroke();
  const body = new Path2D(
    "M0-38C22-38 24-18 27 2C29 16 36 22 41 30L-41 30C-36 22-29 16-27 2C-24-18-22-38 0-38Z",
  );
  c.fillStyle = "#f0b83c";
  c.fill(body);
  c.save();
  c.clip(body);
  c.fillStyle = "#c98a26";
  c.fillRect(12, -40, 40, 80);
  c.fillStyle = "#fbe3a0";
  c.beginPath();
  c.ellipse(-12, -6, 5, 20, 0.16, 0, 7);
  c.fill();
  c.restore();
  c.stroke(body);
  c.restore();
}
/** The same yesterday, today and tomorrow: only what happens again and again is true of all three. */
function calendar(c: Ink, pictures: Pictures, of: Omit<Story, "id">, [x, y, w, h]: Box) {
  c.fillStyle = PAPER;
  c.fillRect(x, y, w, h);
  const gap = w * 0.022;
  const wide = (w - gap * 4) / 3;
  const head = h * 0.17;
  ["מחר", "היום", "אתמול"].forEach((day, i) => {
    const px = x + gap + i * (wide + gap);
    const [py, high] = [y + h * 0.07, h * 0.87];
    // White milk is still seen on it.
    c.fillStyle = "#dcebe5";
    c.fillRect(px, py, wide, high);
    c.save();
    c.beginPath();
    c.rect(px, py + head, wide, high - head);
    c.clip();
    figures(c, pictures, of, [px + 2, py + head + high * 0.05, wide - 4, (high - head) * 0.92], 1, true);
    c.restore();
    c.fillStyle = TEAL;
    c.fillRect(px, py, wide, head);
    c.fillStyle = "#fffcf3";
    c.font = `800 ${Math.round(Math.min(head * 0.62, wide * 0.24))}px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.direction = dir;
    c.fillText(day, px + wide / 2, py + head * 0.55);
    c.strokeStyle = INK;
    c.lineWidth = Math.max(2.5, w / 220);
    c.strokeRect(px, py, wide, high);
    c.lineWidth *= 1.7;
    for (const at of [0.25, 0.75]) {
      c.beginPath();
      c.moveTo(px + wide * at, py - h * 0.035);
      c.lineTo(px + wide * at, py + h * 0.03);
      c.stroke();
    }
  });
}
/** A photograph in its frame, and when it was taken. */
export function photograph(
  c: Ink,
  pictures: Pictures,
  of: Omit<Story, "id">,
  [x, y, w, h]: Box,
  stamp: number,
) {
  const { when, bell: rings } = photos[of.form];
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  if (when === "every") calendar(c, pictures, of, [x, y, w, h]);
  else {
    const [sky, floor] = GROUNDS[when];
    const line = y + h * 0.72;
    c.fillStyle = dotted(c, sky, 0.3);
    c.fillRect(x, y, w, h);
    // It is lighter at the top.
    const light = c.createLinearGradient(0, y, 0, line);
    light.addColorStop(0, "rgba(251,241,216,.5)");
    light.addColorStop(1, "rgba(251,241,216,0)");
    c.fillStyle = light;
    c.fillRect(x, y, w, h);
    c.fillStyle = dotted(c, floor, 0.3);
    c.fillRect(x, line, w, h);
    c.fillStyle = "rgba(44,47,54,.55)";
    c.fillRect(x, line - 1, w, 2);
    const wide = w > h * 1.25;
    if (rings) {
      const size = Math.min(w * 0.22, h * 0.34);
      figures(
        c,
        pictures,
        of,
        wide
          ? [x + w * 0.35, y + h * 0.03, w * 0.63, h * 0.97]
          : [x + w * 0.16, y + h * 0.18, w * 0.82, h * 0.82],
        wide ? CLOSER[of.turn] : 1,
      );
      bell(c, x + size * (wide ? 0.95 : 0.74), y + size * (wide ? 0.95 : 0.68), size);
    } else figures(c, pictures, of, [x + w * 0.03, y + h * 0.03, w * 0.94, h * 0.97]);
    c.font = `800 ${stamp}px ${FONT}`;
    c.direction = dir;
    c.textAlign = "left";
    c.textBaseline = "middle";
    const long = c.measureText(TELLS[when]).width + stamp;
    c.fillStyle = INK;
    c.fillRect(x, y + h - stamp * 1.55, long, stamp * 1.55);
    c.fillStyle = PAPER;
    c.fillText(TELLS[when], x + stamp / 2, y + h - stamp * 0.74);
  }
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = Math.max(4, w / 160);
  c.strokeRect(x, y, w, h);
}

type Run = readonly [text: string, red: boolean];
/** What stands in braces is red: it says when. */
const runs = (marked: string): Run[] =>
  marked
    .split(/[{}]/)
    .map((text, i): Run => [text, i % 2 === 1])
    .filter(([text]) => text);
/** Lines that are no wider than this. A word whose end is red stays whole. */
function lines(c: Ink, marked: string, wide: number): Run[][] {
  const all: Run[][] = [[]];
  let x = 0;
  const words: Run[][] = [[]];
  for (const [text, red] of runs(marked))
    text.split(/(?<= )/).forEach((part) => {
      (words.at(-1) as Run[]).push([part, red]);
      if (part.endsWith(" ")) words.push([]);
    });
  for (const word of words) {
    const w = word.reduce((n, [t]) => n + c.measureText(t).width, 0);
    const bare = word.reduce((n, [t]) => n + c.measureText(t.trimEnd()).width, 0);
    if (x && x + bare > wide) {
      all.push([]);
      x = 0;
    }
    (all.at(-1) as Run[]).push(...word);
    x += w;
  }
  return all;
}
function write(c: Ink, line: readonly Run[], x: number, y: number) {
  c.direction = "ltr";
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  for (const [text, red] of line) {
    c.fillStyle = red ? RED : INK;
    c.fillText(text, x, y);
    x += c.measureText(text).width;
  }
}
/** Where a sentence that tells of two things goes on in a second line. */
const HALF = / (?=when |\{?(yesterday|every day))/;
/** A sentence in the middle, as large as there is room for it. `_` is the gap. `much`: so much of it is printed already. */
function sentence(c: Ink, marked: string, [x, y, w, h]: Box, size: number, much = 1, way = 0) {
  const at = marked.search(HALF);
  if (at < 0) return inked(c, marked, [x, y, w, h], size, much, way);
  // Both of them are as large as the longer one may be, and the second one is printed after the first.
  const small = size * 0.8;
  inked(c, marked.slice(0, at), [x, y - h * 0.12, w, h * 0.6], small, Math.min(1, much * 2), way);
  inked(c, marked.slice(at + 1), [x, y + h * 0.52, w, h * 0.6], small, Math.max(0, much * 2 - 1), way);
}
function inked(c: Ink, marked: string, [x, y, w, h]: Box, size: number, much = 1, way = 0) {
  c.font = `800 ${size}px ${FONT}`;
  const gap = size * 3.2;
  const all = runs(marked);
  const long = ([text]: Run) => (text === "_" ? gap : c.measureText(text).width);
  const wide = all.reduce((n, run) => n + long(run), 0);
  const k = Math.min(1, w / wide);
  c.save();
  // The roller goes over it, the letters fall one by one, or the whole of it is stamped.
  if (way === 0 && much < 1) {
    c.beginPath();
    c.rect(x, y, w * much, h);
    c.clip();
  }
  const falls = way === 2 && much < 1 ? 1 + 0.5 * (1 - much) ** 2 : 1;
  c.globalAlpha = way === 2 ? Math.min(1, much * 2) : 1;
  c.translate(x + w / 2, y + h / 2);
  c.scale(k * falls, k * falls);
  let at = -wide / 2;
  let left = way === 1 ? Math.ceil(much * all.reduce((n, [t]) => n + t.length, 0)) : 999;
  for (const run of all) {
    if (run[0] === "_") {
      c.fillStyle = RED;
      c.fillRect(at + size * 0.08, size * 0.34, gap - size * 0.16, size * 0.12);
    } else write(c, [[run[0].slice(0, Math.max(0, left)), run[1]]], at, size * 0.34);
    left -= run[0].length;
    at += long(run);
  }
  c.restore();
}
function paper(c: Ink, w: number, h: number) {
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
}
function title(c: Ink, w: number, y: number, size: number) {
  c.font = `900 ${size}px ${FONT}`;
  c.fillStyle = INK;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.direction = "ltr";
  c.fillText("STREET NEWS", w / 2, y);
}
const double = (c: Ink, x: number, y: number, w: number, thick: number) => {
  c.fillStyle = INK;
  c.fillRect(x, y, w, thick);
  c.fillRect(x, y + thick * 2, w, thick);
};

/** The sheet that hangs before the press, in its own dots, and how many of its canvas each of them is. */
export const SHEET = [880, 800] as const;
export const SHARP = 1.25;
const begins = (c: Ink) => {
  c.setTransform(SHARP, 0, 0, SHARP, 0, 0);
  paper(c, ...SHEET);
  title(c, SHEET[0], 62, 58);
  double(c, 46, 80, 788, 2.5);
};
/** The picture that is asked about, and its sentence. */
export function printSheet(
  c: Ink,
  pictures: Pictures,
  of: Omit<Story, "id"> | null,
  marked: string,
  much = 1,
  way = 0,
) {
  begins(c);
  if (of) photograph(c, pictures, of, [46, 104, 788, 508], 50);
  sentence(c, marked, [40, 640, 800, 130], 76, much, way);
}
/** That picture beside the one that the other words tell of, so that one can compare them. */
export function printBeside(c: Ink, pictures: Pictures, of: Omit<Story, "id">, chosen: Form) {
  begins(c);
  const other = { ...of, form: chosen };
  [
    ["התמונה בעיתון", 454],
    ["מה שבחרת", 46],
  ].forEach(([name, x]) => {
    c.font = `700 40px ${FONT}`;
    c.fillStyle = INK;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.direction = dir;
    c.fillText(name as string, (x as number) + 190, 138);
  });
  photograph(c, pictures, of, [454, 160, 380, 420], 38);
  photograph(c, pictures, other, [46, 160, 380, 420], 38);
  sentence(c, line(other).text, [40, 630, 800, 130], 76);
}

/** The front page, in its dots. */
export const FRONT = [960, 1390] as const;
/** The whole newspaper: one picture large, and the others under it. */
export function printFront(c: Ink, pictures: Pictures, all: readonly Story[], number: number) {
  const [w, h] = FRONT;
  const [x, wide] = [44, w - 88];
  paper(c, w, h);
  title(c, w, 122, 116);
  double(c, x, 148, wide, 3);
  c.font = `600 28px ${FONT}`;
  c.fillStyle = INK;
  c.direction = dir;
  c.textBaseline = "alphabetic";
  c.textAlign = "right";
  c.fillText("העיתון של הרחוב", x + wide, 192);
  c.textAlign = "left";
  c.fillText(`גיליון ${number}`, x, 192);
  c.fillRect(x, 210, wide, 3);
  const [lead, ...others] = all;
  if (!lead) return;
  photograph(c, pictures, lead, [x, 234, wide, 555], 42);
  inked(c, line(lead).text, [x, 802, wide, 84], 58);
  c.fillStyle = INK;
  c.fillRect(x, 900, wide, 3);
  const gap = 26;
  const side = (wide - gap * 2) / 3;
  others.slice(0, 3).forEach((of, i) => {
    const px = x + i * (side + gap);
    photograph(c, pictures, of, [px, 926, side, 264], 30);
    c.font = `800 35px ${FONT}`;
    lines(c, line(of).text, side + 6).forEach((row, n) => {
      write(c, row, px, 1230 + n * 39);
    });
  });
}
