import { dir } from "@brainy/language";
import type { Time } from "./pack";

const FONT = '"Rubik Variable", "Rubik", sans-serif';
const INK = "#33363c";
const RED = "#c4473f";
const TEAL = "#2f9d97";
/** How many dots the sheet has. */
export const SHEET = [880, 800] as const;
type Ink = CanvasRenderingContext2D;
type Figure = (c: Ink, x: number, y: number, side: number) => void;

/** It happens now: the figure large, on a disc, and lines that tell of its speed. */
function now(c: Ink, figure: Figure) {
  c.fillStyle = TEAL;
  c.beginPath();
  c.arc(440, 322, 232, 0, 7);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 8;
  for (const [x, y, w] of [
    [84, 236, 96],
    [56, 322, 120],
    [84, 408, 96],
    [704, 236, 96],
    [704, 322, 120],
    [704, 408, 96],
  ] as const) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y);
    c.stroke();
  }
  figure(c, 440, 322, 520);
}
/** It happens every day: the same on each page of a calendar, and an arrow that goes round. */
function every(c: Ink, figure: Figure) {
  ["א", "ב", "ג"].forEach((day, i) => {
    const x = 42 + i * 272;
    c.fillStyle = "#fffaf0";
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(x, 78, 252, 404, 18);
    c.fill();
    c.stroke();
    c.fillStyle = TEAL;
    c.beginPath();
    c.roundRect(x + 3, 81, 246, 92, [15, 15, 0, 0]);
    c.fill();
    c.fillStyle = "#fffaf0";
    c.font = `800 58px ${FONT}`;
    c.fillText(`יום ${day}׳`, x + 126, 130);
    figure(c, x + 126, 326, 268);
  });
  c.strokeStyle = RED;
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(150, 512);
  c.bezierCurveTo(300, 590, 580, 590, 726, 516);
  c.moveTo(690, 506);
  c.lineTo(730, 514);
  c.lineTo(712, 552);
  c.stroke();
}
/** It is over: an old photograph of yesterday. */
function before(c: Ink, figure: Figure) {
  c.save();
  c.translate(440, 322);
  c.rotate(-0.05);
  c.fillStyle = "#fffdf6";
  c.shadowColor = "rgba(40,30,20,.45)";
  c.shadowBlur = 22;
  c.shadowOffsetY = 8;
  c.fillRect(-232, -262, 464, 524);
  c.shadowColor = "transparent";
  c.fillStyle = "#d9c39a";
  c.fillRect(-204, -234, 408, 392);
  c.save();
  c.beginPath();
  c.rect(-204, -234, 408, 392);
  c.clip();
  c.filter = "sepia(.75) saturate(.55)";
  figure(c, 0, -34, 400);
  c.filter = "none";
  // Where the phone can't turn colours pale, a veil over it does.
  c.fillStyle = "rgba(226,204,160,.3)";
  c.fillRect(-204, -234, 408, 392);
  c.restore();
  c.fillStyle = INK;
  c.font = `700 62px ${FONT}`;
  c.fillText("אתמול", 0, 212);
  c.fillStyle = "rgba(196,71,63,.75)";
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 214, -246);
    c.rotate(s * 0.8);
    c.fillRect(-56, -18, 112, 36);
    c.restore();
  }
  c.restore();
}
const pictures: Record<Time, (c: Ink, figure: Figure) => void> = { now, every, before };

/** What changes in a verb is red: the endings and the little word before it. Another word altogether is all red. */
function parts(form: string): [text: string, red: boolean][] {
  const [, is = "", stem = form, end = ""] = form.match(/^(is )?(.+?)(ing|ed|s)?$/) ?? [];
  if (!is && !end) return [[form, true]];
  return [
    [is, true],
    [stem, false],
    [end, true],
  ];
}
/** Prints the sheet. Without a form its place in the sentence is empty. */
export function print(
  c: Ink,
  paper: HTMLCanvasElement,
  time: Time,
  figure: Figure,
  sentence: readonly [string, string],
  form: string | null,
) {
  c.save();
  c.drawImage(paper, 0, 0);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineCap = "round";
  c.direction = dir;
  pictures[time](c, figure);
  c.strokeStyle = INK;
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(70, 622);
  c.lineTo(810, 622);
  c.stroke();
  c.direction = "ltr";
  c.textAlign = "left";
  c.font = `800 104px ${FONT}`;
  const text: [string, boolean][] = [
    [sentence[0], false],
    ...(form ? parts(form) : ([["             ", false]] as [string, boolean][])),
    [sentence[1], false],
  ];
  const wide = text.reduce((n, [t]) => n + c.measureText(t).width, 0);
  const k = Math.min(1, 770 / wide);
  c.translate(440 - (wide * k) / 2, 708);
  c.scale(k, k);
  let x = 0;
  for (const [t, red] of text) {
    const w = c.measureText(t).width;
    c.fillStyle = red ? RED : INK;
    if (t.trim()) c.fillText(t, x, 0);
    else if (!form && t) c.fillRect(x + 6, 44, w - 12, 8);
    x += w;
  }
  c.restore();
}
