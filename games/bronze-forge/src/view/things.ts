import { ball, horn, token } from "./reasons";

/** What one sees in the glass (inside.ts) when it isn't atoms. Its middle is the middle of the glass, and time is in seconds. */
type Pen = CanvasRenderingContext2D;
/** Half as wide as the glass. */
export const GLASS = 98;
/** From 0 to 1 between two moments. */
export const soft = (from: number, to: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
/** A ring, and a small board with a row of thin contacts. A light runs over the gold now and then. */
function uses(c: Pen, time: number) {
  const gold = token("--metal-gold") || "gold";
  const ink = token("--metal-line") || "black";
  c.strokeStyle = ink;
  c.lineWidth = 2;
  // The ring, a little from above.
  c.save();
  c.translate(0, -36);
  for (const [wide, high, fill] of [
    [40, 34, gold],
    [30, 25, token("--halo") || "black"],
  ] as const) {
    c.beginPath();
    c.ellipse(0, 0, wide, high, 0, 0, 7);
    c.fillStyle = fill;
    c.fill();
    for (let i = 0; wide < 40 && i < 4; i++) c.fill();
    c.stroke();
  }
  c.beginPath();
  c.ellipse(0, 0, 35, 29.5, 0, 3.6, 4.7);
  c.strokeStyle = token("--metal-shine") || "white";
  c.lineWidth = 5;
  c.stroke();
  c.restore();
  // The board: its lower edge goes into a computer.
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-58, 18, 116, 50, 5);
  c.fillStyle = token("--metal-board") || "green";
  c.fill();
  c.stroke();
  c.beginPath();
  c.roundRect(-20, 25, 40, 18, 3);
  c.fillStyle = token("--halo") || "black";
  c.fill();
  c.fill();
  c.stroke();
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.rect(-51 + i * 11.8, 49, 7.6, 19);
    c.fillStyle = gold;
    c.fill();
    c.stroke();
  }
  const at = (time / 1.6 - 0.3) * 2 * GLASS;
  c.beginPath();
  c.moveTo(at - 92, GLASS);
  c.lineTo(at - 74, GLASS);
  c.lineTo(at - 10, -GLASS);
  c.lineTo(at - 28, -GLASS);
  c.closePath();
  c.fillStyle = token("--metal-shine") || "white";
  if (time) c.fill();
}
/** Two cymbals on their stand. The upper one was just struck, and sways. */
function cymbals(c: Pen, time: number) {
  const sways = time ? Math.sin(time * 5) * 0.09 * Math.exp(-time * 0.7) : 0.05;
  const dark = token("--metal-line") || "black";
  const pole = token("--metal-tin") || "silver";
  c.beginPath();
  c.moveTo(-34, 72);
  c.lineTo(0, 44);
  c.lineTo(34, 72);
  c.moveTo(0, -52);
  c.lineTo(0, 62);
  c.strokeStyle = pole;
  c.lineWidth = 4.5;
  c.stroke();
  for (const [y, turn, wide] of [
    [6, 0, 58],
    [-28, sways, 70],
  ] as const) {
    c.save();
    c.translate(0, y);
    c.rotate(turn);
    c.strokeStyle = dark;
    c.fillStyle = token("--metal-bronze") || "peru";
    for (const far of [1, 0.76, 0.52]) {
      c.lineWidth = far === 1 ? 2 : 1;
      c.beginPath();
      c.ellipse(0, 0, wide * far, 13 * far, 0, 0, 7);
      if (far === 1) c.fill();
      c.stroke();
    }
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(0, -2, 15, 10, 0, Math.PI, 0);
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(0, 0, wide * 0.88, 11, 0, 3.5, 4.3);
    c.strokeStyle = token("--metal-shine") || "white";
    c.lineWidth = 2.5;
    c.stroke();
    c.restore();
  }
}
/** How steep rough metal is under each of five rays, and how far they are from each other. */
const TILTS = [-0.75, 0.2, -0.4, 0.3, -0.15];
const APART = 17;
/** Rays come to the metal and go back. First it is rough, and then somebody made it smooth. */
function rays(c: Pen, time: number) {
  const smooth = soft(4.2, 5.4, time);
  /** How high the metal is there. While it is rough, each ray lands on a slope of its own. */
  const at = (x: number) => {
    const slopes = TILTS.reduce((sum, tilt, i) => {
      const off = x - (i - 2) * APART;
      return sum + Math.tan(tilt) * off * Math.exp(-((off / 5) ** 2));
    }, 0);
    const far = Math.abs(x) > 2.4 * APART ? 1.8 * Math.sin(x * 0.7) : 0;
    return 30 + (1 - smooth) * (slopes + far);
  };
  c.beginPath();
  c.moveTo(-GLASS, GLASS);
  for (let x = -GLASS; x <= GLASS; x += 2) c.lineTo(x, at(x));
  c.lineTo(GLASS, GLASS);
  c.closePath();
  c.fillStyle = token("--metal-tin") || "silver";
  c.fill();
  c.strokeStyle = token("--metal-line") || "black";
  c.lineWidth = 2;
  c.stroke();
  c.lineCap = "round";
  c.lineWidth = 3;
  c.strokeStyle = token("--metal-gold") || "gold";
  const gone = (time * 62) % 230;
  // Five rays side by side come from the left, and the piece of metal under each says where it goes.
  for (const [i, tilt] of TILTS.entries()) {
    const x = (i - 2) * APART;
    const y = at(x);
    const back = 2 * tilt * (1 - smooth) - Math.PI / 4;
    const ray = (from: number, to: number, angle: number, side: 1 | -1) => {
      if (to <= from) return;
      c.beginPath();
      c.moveTo(x + side * Math.cos(angle) * from, y + Math.sin(angle) * from);
      c.lineTo(x + side * Math.cos(angle) * to, y + Math.sin(angle) * to);
      c.stroke();
    };
    c.globalAlpha = 0.35;
    ray(0, 130, -Math.PI / 4, -1);
    ray(0, 130, back, 1);
    c.globalAlpha = 1;
    ray(Math.max(0, 90 - gone), Math.max(0, 120 - gone), -Math.PI / 4, -1);
    ray(Math.max(0, gone - 120), Math.max(0, gone - 90), back, 1);
  }
}
const SKY = [
  [-62, -48, 2.2],
  [-30, -72, 1.6],
  [70, -14, 1.7],
  [14, -80, 2],
  [-76, -6, 1.5],
  [60, -66, 3.6],
] as const;
/** A telescope: the light of a star goes down to a mirror of metal, which gathers it. */
function telescope(c: Pen, time: number) {
  const gold = token("--metal-gold") || "gold";
  const tube = token("--metal-bronze") || "peru";
  c.fillStyle = gold;
  for (const [x, y, r] of SKY) {
    c.beginPath();
    c.arc(x, y, r * (1 + 0.25 * Math.sin(time * 2 + x)), 0, 7);
    c.fill();
  }
  c.strokeStyle = tube;
  c.lineWidth = 6;
  c.beginPath();
  for (const x of [-36, 24]) {
    c.moveTo(-8, 22);
    c.lineTo(x, 84);
  }
  c.stroke();
  c.save();
  c.translate(-8, 16);
  // It looks at the big star.
  c.rotate(Math.atan2(-82, 68));
  c.strokeStyle = token("--metal-line") || "black";
  c.lineWidth = 2;
  c.fillStyle = tube;
  c.beginPath();
  c.rect(-50, -18, 100, 36);
  c.fill();
  c.stroke();
  // One side of it is open, so that one sees what the light does.
  c.fillStyle = token("--halo") || "black";
  c.beginPath();
  c.rect(-46, -13, 97, 26);
  for (let i = 0; i < 4; i++) c.fill();
  c.fillStyle = token("--metal-tin") || "silver";
  c.beginPath();
  c.moveTo(-46, -13);
  c.quadraticCurveTo(-34, 0, -46, 13);
  c.closePath();
  c.fill();
  c.stroke();
  const [down, up] = [soft(0, 2.4, time), soft(2.7, 4.8, time)];
  c.strokeStyle = gold;
  c.lineWidth = 2.5;
  for (const s of [-9, 9]) {
    c.beginPath();
    c.moveTo(78, s);
    c.lineTo(78 - 119 * down, s);
    if (up) c.lineTo(-41 + 58 * up, s * (1 - up));
    c.stroke();
  }
  c.restore();
}
/** Copper on top and a stone with zinc below, in a closed pot over the fire. Zinc rises from the stone and goes into the copper. */
function steam(c: Pen, time: number) {
  const [copper, zinc, ink] = [token("--metal-copper"), token("--metal-zinc"), token("--metal-line")].map(
    (v) => v || "gray",
  ) as [string, string, string];
  const R = 11;
  // The fire under it, and the stone.
  c.fillStyle = token("--metal-gold") || "gold";
  c.globalAlpha = 0.5;
  for (let i = -3; i <= 3; i++) {
    const h = 15 + 5 * Math.sin(time * 7 + i * 2);
    c.beginPath();
    c.moveTo(i * 19 - 11, GLASS);
    c.quadraticCurveTo(i * 19 - 7, GLASS - h, i * 19, GLASS - h * 1.7);
    c.quadraticCurveTo(i * 19 + 9, GLASS - h, i * 19 + 11, GLASS);
    c.fill();
  }
  c.globalAlpha = 1;
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-58, 72);
  for (const [x, y] of [
    [-46, 50],
    [-18, 42],
    [20, 46],
    [44, 40],
    [60, 58],
    [56, 74],
  ] as const)
    c.lineTo(x, y);
  c.closePath();
  c.fillStyle = "#8d8496";
  c.fill();
  c.stroke();
  // The atoms of copper. Those that zinc takes the place of fade while it comes.
  const high = R * Math.sqrt(3);
  const places: [number, number][] = [];
  for (let row = 0; row < 4; row++)
    for (let i = -4; i <= 4; i++) places.push([i * 2 * R + (row % 2) * R, -28 - row * high]);
  const taken = [3, 11, 15, 23, 28, 33];
  for (const [n, [x, y]] of places.entries()) {
    const k = taken.indexOf(n);
    const comes = k < 0 ? 0 : soft(1 + k * 0.75, 3.6 + k * 0.75, time);
    c.globalAlpha = comes > 0.8 ? 1 - (comes - 0.8) * 5 : 1;
    if (comes < 1) ball(c, x, y, R, copper);
    c.globalAlpha = 1;
    if (k < 0 || comes <= 0) continue;
    // It rises and sways on its way, like steam.
    const from = -40 + k * 16;
    const sway = Math.sin(comes * 9 + k) * 9 * (1 - comes);
    ball(c, from + (x - from) * comes ** 1.5 + sway, 44 + (y - 44) * comes, R * (0.7 + 0.3 * comes), zinc);
  }
}
/** A trumpet, and its sound. */
function trumpet(c: Pen, time: number) {
  c.save();
  c.translate(-70, -56);
  c.scale(1.28, 1.28);
  c.strokeStyle = token("--metal-line") || "black";
  horn(c, token("--metal-brass") || "gold");
  c.restore();
  c.strokeStyle = token("--line") || "white";
  c.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const far = (time * 0.8 + i / 3) % 1;
    c.globalAlpha = Math.sin(far * Math.PI) * 0.9;
    c.beginPath();
    c.arc(30, 0, 30 + far * 34, -0.42, 0.42);
    c.stroke();
  }
  c.globalAlpha = 1;
}
export const THINGS = { good: uses, plays: cymbals, light: rays, stars: telescope, steam, horn: trumpet };
