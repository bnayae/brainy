import { dice, mix, ROUND } from "./scenes";

type Draw = CanvasRenderingContext2D;
/** What an eye looks like with so much melanin, light and dark. No paint of it is blue: that is what comes back of the light. */
const SHADES = [
  [0, "#8fc4ec", "#2b5d96"],
  [0.3, "#8fc6b4", "#2f6a5e"],
  [0.5, "#b7ad5c", "#5d5a24"],
  [0.72, "#b0702c", "#4f2a10"],
  [1, "#6e3c1c", "#26120a"],
] as const;
/** The coloured ring of an eye with its pupil. `much`: how much melanin is in it, from 0 to 1. */
export function iris(c: Draw, x: number, y: number, r: number, much: number) {
  const i = Math.max(
    0,
    SHADES.findLastIndex(([t], k) => much >= t && k < SHADES.length - 1),
  );
  const [from, to] = [SHADES[i] ?? SHADES[0], SHADES[i + 1] ?? SHADES[4]];
  const k = Math.min(1, (much - from[0]) / (to[0] - from[0]));
  const [light, dark] = [mix(from[1], to[1], k), mix(from[2], to[2], k)];
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, ROUND);
  c.clip();
  const g = c.createRadialGradient(x, y, r * 0.3, x, y, r);
  g.addColorStop(0, mix(light, "#ffffff", 0.22));
  g.addColorStop(0.55, light);
  g.addColorStop(0.86, dark);
  g.addColorStop(1, mix(dark, "#000000", 0.55));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  const any = dice(31);
  for (let j = 0; j < 150; j++) {
    const a = (j / 150) * ROUND + any() * 0.03;
    const [near, far] = [r * (0.34 + any() * 0.1), r * (0.66 + any() * 0.3)];
    const mid = (near + far) / 2;
    c.strokeStyle = any() > 0.5 ? "rgba(255,255,255,.26)" : "rgba(10,10,30,.26)";
    c.lineWidth = r * (0.008 + any() * 0.012);
    c.beginPath();
    c.moveTo(x + Math.cos(a) * near, y + Math.sin(a) * near);
    c.quadraticCurveTo(
      x + Math.cos(a + 0.05) * mid,
      y + Math.sin(a + 0.05) * mid,
      x + Math.cos(a + 0.01) * far,
      y + Math.sin(a + 0.01) * far,
    );
    c.stroke();
  }
  c.restore();
  const dot = (dx: number, dy: number, a: number, b: number, hue: string) => {
    c.fillStyle = hue;
    c.beginPath();
    c.ellipse(x + dx * r, y + dy * r, a * r, b * r, 0.5, 0, ROUND);
    c.fill();
  };
  dot(0, 0, 0.36, 0.36, "#0a0c14");
  dot(-0.27, -0.32, 0.15, 0.19, "rgba(255,255,255,.94)");
  dot(0.3, 0.33, 0.07, 0.07, "rgba(255,255,255,.5)");
  c.lineWidth = r * 0.045;
  c.strokeStyle = "#101522";
  c.beginPath();
  c.arc(x, y, r, 0, ROUND);
  c.stroke();
}
