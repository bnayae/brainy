import { dir } from "@brainy/language";
import { Line } from "../path/line";
import { drawMountain, type Frame, lookAt, type Pictures } from "../path/mountain";
import { dayName, subjects, type Told } from "../path/steps";
import { site, store } from "./links";
import onDark from "./word-on-dark.svg";
import onLight from "./word-on-light.svg";
import type { Says } from "./words";

/** As large as most places show it, and of a page for whoever prints it. */
export const PICTURE = [1080, 1350] as const;
export const PAGE = [1080, 1530] as const;
const SIDE = 60;
type Ink = CanvasRenderingContext2D;
/** So far from the side where one begins to read, and a part that is so wide from there on. */
const at = (x: Ink, from: number, wide = 0) => (dir === "rtl" ? x.canvas.width - from - wide : from);

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const title = (size: number) => `700 ${size}px ${css("--font-title")}`;
const text = (size: number, weight = 500) => `${weight} ${size}px ${css("--font-text")}`;
/** The colours of the picture itself. It looks the same wherever it is sent, and whatever the look of the app. */
const INK = {
  white: "#ffffff",
  gold: "#ffd98a",
  night: "#141030",
  page: "#fbf6e9",
  word: "#1b1b3a",
  blue: "#3c3f96",
};
const LINES = ["#4b4fae", "#2f8a78", "#a04b8f", "#b0752a", "#2f76a8"];

const pictureAt = async (src: string) => {
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
};
/** The letters have to be here before anything is written with them. */
export const ready = () =>
  Promise.all([title(80), text(36), text(36, 600)].map((f) => document.fonts.load(f, "אבג abc 123"))).catch(
    () => [],
  );

/** Words in lines that are no longer than this. */
function lines(x: Ink, words: string, wide: number): string[] {
  const out: string[] = [];
  for (const word of words.split(" ")) {
    const last = out.at(-1);
    if (last !== undefined && x.measureText(`${last} ${word}`).width <= wide)
      out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}
/** Writes from where one begins to read, and gives how far down it came. */
function write(x: Ink, words: string, from: number, y: number, wide: number, high: number): number {
  let down = y;
  for (const l of lines(x, words, wide)) {
    x.fillText(l, from, down);
    down += high;
  }
  return down;
}
const PHONE =
  "M7 9.500v8h10v-8zM7 9.500a5 5 0 0 1 10 0zM8.500 4 7.300 2.500M15.500 4l1.200-1.500M9.500 17.500v3M14.500 17.500v3";
const GLOBE = "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18";
/** Where to find the app, and its name. */
async function foot(x: Ink, h: number, dark: boolean) {
  const logo = await pictureAt(dark ? onDark : onLight);
  const wide = 320;
  const high = (wide * logo.naturalHeight) / logo.naturalWidth || 90;
  x.drawImage(logo, at(x, x.canvas.width - SIDE + 8 - wide, wide), h - 60 - high, wide, high);
  x.fillStyle = x.strokeStyle = dark ? INK.white : INK.word;
  x.font = text(28);
  const rows = [
    ...(store ? [[PHONE, "לאנדרואיד, ב-Google Play"]] : []),
    ...(site ? [[GLOBE, "בכל דפדפן, בלי התקנה"]] : []),
  ] as [string, string][];
  rows.forEach(([drawing, say], i) => {
    const y = h - 84 - (rows.length - 1 - i) * 46;
    x.save();
    x.translate(at(x, SIDE, 30), y - 24);
    x.scale(1.3, 1.3);
    x.lineWidth = 1.5;
    x.stroke(new Path2D(drawing));
    x.restore();
    x.fillText(say, at(x, SIDE + 46), y);
  });
}
const begin = ([w, h]: readonly [number, number]): [HTMLCanvasElement, Ink] => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d") as Ink;
  x.direction = dir;
  x.textAlign = "start";
  x.textBaseline = "alphabetic";
  return [c, x];
};
/** What is written on a picture of the world: low, and the picture gets darker behind it. */
async function told(x: Ink, h: number, says: Says) {
  const w = x.canvas.width;
  const dark = x.createLinearGradient(0, h * 0.5, 0, h);
  dark.addColorStop(0, "rgba(20, 16, 48, 0)");
  dark.addColorStop(0.45, "rgba(20, 16, 48, 0.55)");
  dark.addColorStop(1, "rgba(20, 16, 48, 0.94)");
  x.fillStyle = dark;
  x.fillRect(0, h * 0.5, w, h * 0.5);
  x.shadowColor = "rgba(10, 8, 30, 0.8)";
  x.shadowBlur = 16;
  const wide = w - 2 * SIDE;
  x.font = text(40);
  const more = says.more.flatMap((m) => lines(x, m, wide));
  let y = h - 200 - more.length * 54;
  // On one line when there is room, and otherwise the name has a line of its own.
  let size = 92;
  const both = () => {
    x.font = title(size);
    return x.measureText(`${says.first} ${says.second}`).width <= wide;
  };
  const one = both();
  while (!one && size > 48 && x.measureText(says.second).width > wide) {
    size -= 4;
    x.font = title(size);
  }
  const first = one ? y : y - size * 1.08;
  x.fillStyle = INK.white;
  x.fillText(says.first, at(x, SIDE), first);
  const after = one ? x.measureText(`${says.first} `).width : 0;
  x.fillStyle = INK.gold;
  x.fillText(says.second, at(x, SIDE + after), y);
  y += 66;
  x.font = text(40);
  x.fillStyle = INK.white;
  for (const m of more) {
    x.fillText(m, at(x, SIDE), y);
    y += 54;
  }
  x.shadowBlur = 0;
  await foot(x, h, true);
}

/** Where one is now, as it was before the menu was opened. */
export async function ofWorld(world: HTMLCanvasElement, says: Says): Promise<HTMLCanvasElement> {
  await ready();
  const [c, x] = begin(PICTURE);
  const [w, h] = PICTURE;
  // A screen that is higher than the picture loses more of its ground than of its sky.
  const k = Math.max(w / world.width, h / world.height);
  const [a, b] = [world.width * k, world.height * k];
  x.imageSmoothingQuality = "high";
  x.drawImage(world, (w - a) / 2, (h - b) * 0.45, a, b);
  await told(x, h, says);
  return c;
}

const near =
  (high: number) =>
  (w: number, h: number): Frame => ({ w, h, unit: 128, end: [0.62, high], foot: [0.16, 0.66], moon: 0.25 });
/** The last lanterns of the mountain from close by. */
export async function ofMountain(p: Pictures, all: readonly Told[], today: number, says: Says) {
  await ready();
  const [c, x] = begin(PICTURE);
  const line = new Line(
    all.map((l) => l.day),
    today,
  );
  const [w, h] = [PICTURE[0] / 2, PICTURE[1] / 2];
  drawMountain(x, p, line, lookAt(line, near(0.36)(w, h)), { scale: 2, t: 1 });
  await told(x, PICTURE[1], says);
  return c;
}

/** One page for a parent or a teacher: how much was understood in each subject and when, and what comes next. */
export async function ofSummary(
  p: Pictures,
  all: readonly Told[],
  today: number,
  next: string | undefined,
): Promise<HTMLCanvasElement> {
  await ready();
  const [c, x] = begin(PAGE);
  const [w, h] = PAGE;
  x.fillStyle = INK.page;
  x.fillRect(0, 0, w, h);
  const TOP = 400;
  x.save();
  x.beginPath();
  x.rect(0, 0, w, TOP);
  x.clip();
  const line = new Line(
    all.map((l) => l.day),
    today,
  );
  const size = [w / 2, TOP / 2] as const;
  const look = lookAt(line, {
    w: size[0],
    h: size[1],
    unit: 150,
    end: [0.52, 0.72],
    foot: [0.2, 0.9],
    // At the side where nothing is written.
    moon: dir === "rtl" ? 0.25 : 0.75,
  });
  drawMountain(x, p, line, look, { scale: 2, t: 1 });
  x.restore();
  x.fillStyle = INK.white;
  x.shadowColor = "rgba(10, 8, 30, 0.8)";
  x.shadowBlur = 14;
  x.font = title(88);
  x.fillText("מה למדתי", at(x, SIDE), 130);
  const days = all.flatMap((l) => (l.day === null ? [] : [l.day]));
  x.font = text(36);
  if (days[0] !== undefined)
    x.fillText(`${dayName(days[0])} עד ${dayName(Math.max(today, days.at(-1) ?? 0))}`, at(x, SIDE), 184);
  x.shadowBlur = 0;

  // A line of steps for each subject, all of them on the same scale.
  const has = subjects.filter(([id]) => all.some((l) => l.subject === id)).slice(0, 5);
  const gap = 34;
  const each = Math.min(300, (w - 2 * SIDE - gap * (has.length - 1)) / Math.max(1, has.length));
  const most = Math.max(...has.map(([id]) => all.filter((l) => l.subject === id).length), 4);
  const from = days[0] ?? today;
  has.forEach(([id, name], i) => {
    const mine = all.filter((l) => l.subject === id);
    const left = at(x, SIDE + i * (each + gap), each);
    const right = left + each;
    const ground = 590;
    const up = 124 / most;
    const on = (d: number | null, n: number) =>
      d === null ? left + 4 + n * 3 : left + 16 + ((d - from) / Math.max(1, today - from)) * (each - 34);
    x.beginPath();
    x.moveTo(left, ground);
    let y = ground;
    const dots: [number, number][] = [];
    mine.forEach((l, n) => {
      const ax = on(l.day, n);
      x.lineTo(ax, y);
      y -= up;
      x.lineTo(ax + 3, y);
      dots.push([ax + 3, y]);
    });
    x.lineTo(right, y);
    x.strokeStyle = LINES[i] as string;
    x.lineWidth = 4;
    x.lineJoin = "round";
    x.stroke();
    x.lineTo(right, ground);
    x.closePath();
    x.globalAlpha = 0.15;
    x.fillStyle = LINES[i] as string;
    x.fill();
    x.globalAlpha = 1;
    for (const [dx, dy] of dots) {
      x.beginPath();
      x.arc(dx, dy, 6, 0, 7);
      x.fillStyle = "#f5a932";
      x.fill();
    }
    x.textAlign = "center";
    x.fillStyle = INK.word;
    x.font = title(34);
    x.fillText(name, left + each / 2, ground + 48);
    x.font = text(28);
    x.fillText(mine.length === 1 ? "דבר אחד" : `${mine.length} דברים`, left + each / 2, ground + 88);
    x.textAlign = "start";
  });

  const half = (w - 2 * SIDE - 60) / 2;
  const head = (say: string, from: number, y: number) => {
    x.fillStyle = INK.blue;
    x.font = title(42);
    x.fillText(say, from, y);
    x.fillStyle = INK.word;
    x.font = text(32);
  };
  const [one, two] = [at(x, SIDE), at(x, SIDE + half + 60)];
  head("כבר לבד", one, 790);
  let y = 846;
  for (const l of all.slice(-5).reverse()) {
    x.fillStyle = INK.word;
    x.fillText("✓", one, y);
    y = write(x, l.name, at(x, SIDE + 42), y, half - 42, 40) + 14;
  }
  const hard = all.filter((l) => l.hinted).at(-1);
  let z = 790;
  if (hard) {
    head("הכי התאמצתי", two, z);
    z = write(x, `${hard.name}. בהתחלה עם רמז, ואחר כך לבד.`, two, z + 56, half, 42) + 46;
  }
  if (next) {
    head("הצעד הבא", two, z);
    z = write(x, next, two, z + 56, half, 42) + 46;
  }
  const last = all.at(-1);
  const low = Math.max(y, z, 1160) + 24;
  if (last && low < h - 260) {
    x.fillStyle = "#e0a93f";
    x.fillRect(at(x, SIDE, 3), low - 36, 3, 150);
    head("אפשר לשאול אותי", at(x, SIDE + 28), low);
    write(x, `איך זה עובד, ולמה: ${last.name}?`, at(x, SIDE + 28), low + 54, w - 2 * SIDE - 60, 42);
  }
  x.fillStyle = "rgba(27, 27, 58, 0.25)";
  x.fillRect(SIDE, h - 168, w - 2 * SIDE, 1);
  await foot(x, h, false);
  return c;
}
