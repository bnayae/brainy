import { framed } from "../country";

/** The layers of the model, from the upper one to the lower one. The lowest was folded deep under a mountain. */
export const bands = ["lime", "sand", "mud", "base"] as const;
export type Band = (typeof bands)[number];
/** How high each is in the painting, and how much room it has above and below (packages/world/model/journey/stop.py). */
export const WALL = { wide: 1280, highs: [250, 260, 240, 330], room: 32 } as const;
const all = WALL.highs.reduce((a, b) => a + b, 0);
/** How high the model is when it is 1 wide. */
export const HIGH = all / WALL.wide;
/** Where a layer is when the model is 1 wide: its middle over that of the model, and how high it is, without its room. */
export function bandOf(i: number): { y: number; high: number } {
  const over = WALL.highs.slice(0, i).reduce((a, b) => a + b, 0);
  const high = WALL.highs[i] ?? 0;
  return { y: (all / 2 - over - high / 2) / WALL.wide, high: high / WALL.wide };
}
/** Which part of the painting it is, from above: where it begins, and where it ends. */
export function partOf(i: number): [from: number, to: number] {
  const long = all + WALL.room * 2 * WALL.highs.length;
  const from = WALL.highs.slice(0, i).reduce((a, b) => a + b + WALL.room * 2, 0);
  return [from / long, (from + (WALL.highs[i] ?? 0) + WALL.room * 2) / long];
}

const SANDS = [
  ["#c9583c", "#8e3526"],
  ["#f0b452", "#b9772a"],
] as const;
/** The example: one pours red sand into a glass bowl, puts a button on it, and pours yellow sand over both. */
export const bowl = (step: number) =>
  framed((c, wide, high) => {
    const sky = c.createLinearGradient(0, 0, 0, high);
    sky.addColorStop(0, "#f6dfb8");
    sky.addColorStop(0.7, "#eec48d");
    sky.addColorStop(0.7, "#a9683f");
    sky.addColorStop(1, "#8b5233");
    c.fillStyle = sky;
    c.fillRect(0, 0, wide, high);
    const [x, top, foot] = [wide / 2, 130, 600];
    const glass = new Path2D(`M${x - 330} ${top}C${x - 330} ${foot - 90} ${x - 210} ${foot} ${x - 120} ${foot}H${x + 120}C${x + 210} ${foot} ${x + 330} ${foot - 90} ${x + 330} ${top}Z`); // biome-ignore format: one line
    c.fillStyle = "rgba(60,24,20,.3)";
    c.beginPath();
    c.ellipse(x + 20, foot + 14, 270, 30, 0, 0, 7);
    c.fill();
    c.save();
    c.clip(glass);
    c.fillStyle = "rgba(255,255,255,.34)";
    c.fillRect(0, 0, wide, high);
    const wave = (i: number, k: number) => 430 - i * 120 + Math.sin(k * 5 + i * 2) * 9;
    SANDS.forEach(([light, dark], i) => {
      if (i && step < 2) return;
      const line = new Path2D();
      line.moveTo(0, i ? wave(0, 0) : high);
      line.lineTo(0, wave(i, 0));
      for (let k = 0; k <= 40; k++) line.lineTo((k / 40) * wide, wave(i, k / 40));
      line.lineTo(wide, high);
      if (i) for (let k = 40; k >= 0; k--) line.lineTo((k / 40) * wide, wave(0, k / 40));
      else line.lineTo(0, high);
      line.closePath();
      const g = c.createLinearGradient(x - 330, 0, x + 330, 0);
      g.addColorStop(0, light);
      g.addColorStop(0.6, light);
      g.addColorStop(1, dark);
      c.fillStyle = g;
      c.fill(line);
      // Its grains, always the same ones.
      c.save();
      c.clip(line);
      for (let n = 0; n < 420; n++) {
        const a = Math.abs(Math.sin(n * 91.7 + i * 7) * 9341.3) % 1;
        const b = Math.abs(Math.sin(n * 47.3 + i * 3) * 7919.1) % 1;
        c.fillStyle = n % 2 ? "rgba(255,240,205,.5)" : "rgba(84,30,24,.38)";
        c.beginPath();
        c.arc(a * wide, 290 + b * 320, 2.6 + (n % 3), 0, 7);
        c.fill();
      }
      c.restore();
      c.strokeStyle = "#3a1c1c";
      c.lineWidth = 5;
      c.beginPath();
      for (let k = 0; k <= 40; k++) c.lineTo((k / 40) * wide, wave(i, k / 40));
      c.stroke();
    });
    if (step > 0) {
      // The button lies on the red sand.
      c.save();
      c.translate(x - 36, wave(0, 0.47) - 15);
      c.scale(1, 0.42);
      c.fillStyle = "#3f86b8";
      c.strokeStyle = "#1c2440";
      c.lineWidth = 7;
      c.beginPath();
      c.arc(0, 0, 48, 0, 7);
      c.fill();
      c.stroke();
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, 33, 0, 7);
      c.stroke();
      c.fillStyle = "#1c2440";
      for (const [a, b] of [
        [-11, -11],
        [11, -11],
        [-11, 11],
        [11, 11],
      ] as const) {
        // biome-ignore format: its four holes
        c.beginPath();
        c.arc(a, b, 6, 0, 7);
        c.fill();
      }
      c.restore();
    }
    c.restore();
    c.strokeStyle = "#3a2430";
    c.lineWidth = 8;
    c.lineJoin = "round";
    c.stroke(glass);
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.lineWidth = 12;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x - 286, top + 44);
    c.quadraticCurveTo(x - 276, foot - 190, x - 210, foot - 92);
    c.stroke();
  });
