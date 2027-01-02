import type { Paint } from "@brainy/game-sdk";
import { clamp, INK, type Ink, mix, shade, soft, words } from "@brainy/ui/cards/paint";
import { close, ready, SEA, whirl } from "./whirl";

export { close, ready };

const ROUND = Math.PI * 2;
/** What the whirlpool does, in its order, and for how many seconds. These aren't the times of the game. */
const BEATS = [
  ["swallows", 4, "rgba(232, 70, 62, 0.62)"],
  ["rests", 3.1, "rgba(54, 186, 190, 0.42)"],
  ["blows", 1.9, "rgba(232, 242, 255, 0.42)"],
] as const;
type Beat = (typeof BEATS)[number][0];
const CYCLE = 9;
/** Our way past it: when one sets out, and how long it takes. */
const WAY = { from: 4.55, long: 2.7 };
/** The ring of the clock around the water. */
const [IN, OUT] = [80, 102];
const LIGHT = "#ffe08a";
const turn = (s: number) => (s / CYCLE) * ROUND - Math.PI / 2 - 0.98;

const water = (x: Ink, t: number, now: number, calm: boolean) => {
  const pull = soft(-0.6, 0.5, now) * (1 - soft(3.5, 4.5, now)) + soft(8.5, 9.6, now);
  const blow = soft(7.1, 7.6, now) * (1 - soft(8.2, 8.95, now));
  // It turns a whole number of times in a round, so that nothing jumps when all of it begins again.
  const spin = calm ? 0.4 : (-t * ROUND) / CYCLE;
  whirl(x, { spin, pull: clamp(pull) * 0.92 + 0.08, blow, t: calm ? 1 : t });
};
/** A small sign for each part, so that it isn't told by its colour alone: inwards, still water, outwards. */
function sign(x: Ink, kind: Beat, high: number) {
  x.beginPath();
  if (kind === "rests") {
    x.moveTo(-5, high);
    x.quadraticCurveTo(-2.5, high - 3.5, 0, high);
    x.quadraticCurveTo(2.5, high + 3.5, 5, high);
  } else {
    const by = kind === "swallows" ? 2.8 : -2.8;
    x.moveTo(-4.6, high - by);
    x.lineTo(0, high + by);
    x.lineTo(4.6, high - by);
  }
  x.stroke();
}
const lines = (x: Ink) => {
  x.lineWidth = 2;
  x.strokeStyle = "#fff";
  x.lineCap = x.lineJoin = "round";
};
function hand(x: Ink, draw: () => void) {
  x.save();
  x.strokeStyle = LIGHT;
  x.shadowColor = "rgba(255, 200, 90, 0.9)";
  x.shadowBlur = 20;
  x.lineWidth = 3;
  x.lineCap = "round";
  x.beginPath();
  draw();
  x.stroke();
  x.restore();
}
function clock(x: Ink, now: number) {
  const { x: cx, y: cy } = SEA;
  let from = 0;
  x.save();
  for (const [kind, long, colour] of BEATS) {
    const [a, b] = [turn(from), turn(from + long)];
    x.beginPath();
    x.arc(cx, cy, OUT, a, b);
    x.arc(cx, cy, IN, b, a, true);
    x.closePath();
    x.fillStyle = colour;
    x.fill();
    x.lineWidth = 1.5;
    x.strokeStyle = "rgba(255, 255, 255, 0.92)";
    x.stroke();
    lines(x);
    const many = Math.round(((b - a) * (IN + OUT)) / 48);
    for (let i = 0; i < many; i++) {
      x.save();
      x.translate(cx, cy);
      x.rotate(mix(a, b, (i + 0.5) / many) + Math.PI / 2);
      sign(x, kind, -(IN + OUT) / 2);
      x.restore();
    }
    from += long;
  }
  // Our way is as long as the time it takes.
  const [a, b, r] = [turn(WAY.from), turn(WAY.from + WAY.long) - 0.1, OUT + 9];
  x.shadowColor = "rgba(8, 12, 22, 0.7)";
  x.shadowBlur = 14;
  x.lineWidth = 7;
  x.lineCap = "butt";
  x.beginPath();
  x.arc(cx, cy, r, a, b);
  x.stroke();
  x.fillStyle = "#fff";
  x.translate(cx, cy);
  x.rotate(b);
  x.beginPath();
  x.moveTo(r - 7.5, 0);
  x.lineTo(r, 11);
  x.lineTo(r + 7.5, 0);
  x.closePath();
  x.fill();
  x.restore();
  const h = turn(now);
  hand(x, () => {
    x.moveTo(cx + (IN - 7) * Math.cos(h), cy + (IN - 7) * Math.sin(h));
    x.lineTo(cx + (OUT + 5) * Math.cos(h), cy + (OUT + 5) * Math.sin(h));
  });
}
function boat(x: Ink) {
  x.scale(1.15, 1.15);
  x.strokeStyle = INK;
  x.lineWidth = 1.8;
  x.lineJoin = "round";
  x.fillStyle = "#b9743a";
  x.beginPath();
  x.moveTo(17, 0);
  x.bezierCurveTo(8, -8, -8, -8, -13, -5);
  x.lineTo(-13, 5);
  x.bezierCurveTo(-8, 8, 8, 8, 17, 0);
  x.closePath();
  x.fill();
  x.stroke();
  x.fillStyle = "#e6b377";
  x.beginPath();
  x.ellipse(-1, 0, 9, 3.6, 0, 0, ROUND);
  x.fill();
  x.fillStyle = "#e2542f";
  x.beginPath();
  x.moveTo(6, 0);
  x.quadraticCurveTo(-3, -13, -11, -11);
  x.lineTo(4, 1.5);
  x.closePath();
  x.fill();
  x.stroke();
}

/** What comes again can be known: the whirlpool with its clock, and a boat that sails while it rests. */
const cycle: Paint = (x, t, calm) => {
  const now = calm ? 6 : t % CYCLE;
  water(x, t, now, calm);
  clock(x, now);
  const k = clamp((now - WAY.from) / WAY.long);
  // Past the whirlpool it is out of the picture, and the next one waits where our way begins.
  const seen = now > 8.3 ? 1 - soft(8.3, 8.7, now) : soft(0, 0.5, now);
  x.save();
  x.globalAlpha = calm ? 1 : seen;
  x.translate(SEA.x, SEA.y);
  x.rotate(turn(WAY.from + WAY.long * k));
  x.translate(OUT + 27 + 1.5 * Math.sin(t * 2), 0);
  x.rotate(Math.PI / 2);
  if (k > 0 && k < 1) {
    x.strokeStyle = "rgba(255, 255, 255, 0.75)";
    x.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      x.beginPath();
      x.moveTo(-14, s * 4);
      x.quadraticCurveTo(-27, s * 7 - 2, -40, s * 11 - 6);
      x.stroke();
    }
  }
  boat(x);
  x.restore();
  shade(x);
};
export default cycle;

/** The same order again and again, on a line of time. */
export const again: Paint = (x, t, calm) => {
  const now = calm ? 2 : t % CYCLE;
  water(x, t, now, calm);
  shade(x, 322);
  const [second, middle, high] = [17, SEA.x, 238];
  for (let n = -2; n < 3; n++) {
    const start = middle + (n * CYCLE - now) * second;
    let from = start;
    for (const [kind, long, colour] of BEATS) {
      const wide = long * second;
      x.fillStyle = colour;
      x.fillRect(from, high, wide, 40);
      x.strokeStyle = "rgba(255, 255, 255, 0.92)";
      x.lineWidth = 1.5;
      x.strokeRect(from, high, wide, 40);
      lines(x);
      const many = Math.max(1, Math.floor(wide / 20));
      for (let i = 0; i < many; i++) {
        x.save();
        x.translate(from + (wide * (i + 0.5)) / many, high + 20);
        sign(x, kind, 0);
        x.restore();
      }
      from += wide;
    }
    x.strokeStyle = "rgba(255, 255, 255, 0.9)";
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(start + 3, high + 47);
    x.lineTo(start + 3, high + 52);
    x.lineTo(from - 3, high + 52);
    x.lineTo(from - 3, high + 47);
    x.stroke();
    words(x, "מחזור", [(start + from) / 2, high + 69], 17);
  }
  hand(x, () => {
    x.moveTo(middle, high - 9);
    x.lineTo(middle, high + 48);
  });
};
