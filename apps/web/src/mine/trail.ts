import { CARD, type Paint } from "@brainy/game-sdk";

/** How long the light takes from the ground to whoever jumps, and when all of it begins again, in seconds. */
const [RISES, FADES, AGAIN] = [3.2, [4.8, 5.8] as const, 6];
const DROPS = 30;
const soft = (from: number, to: number, at: number) => {
  const k = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** The jump of the picture, with the light that it leaves behind drawn again and again. */
const paint: Paint = (x, t, calm, picture) => {
  const { w, h } = CARD;
  x.save();
  x.filter = "brightness(0.86)";
  x.drawImage(picture, 0, 0, w, h);
  x.restore();
  const now = calm ? 3.4 : t % AGAIN;
  const far = soft(0.3, RISES, now);
  const left = 1 - soft(...FADES, now);
  x.save();
  x.globalCompositeOperation = "screen";
  for (let i = 0; i < DROPS; i++) {
    const k = (i / (DROPS - 1)) * far;
    const [cx, cy, r] = [50 + 122 * k, 166 + 90 * (1 - k) ** 1.6, 3 + 9 * k];
    const light = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    light.addColorStop(0, `rgba(255, 224, 150, ${0.8 * left})`);
    light.addColorStop(1, "rgba(255, 160, 60, 0)");
    x.fillStyle = light;
    x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  }
  x.restore();
  // The words below are read on any picture.
  const shade = x.createLinearGradient(0, h * 0.53, 0, h * 0.72);
  shade.addColorStop(0, "rgba(20, 12, 30, 0)");
  shade.addColorStop(1, "rgba(20, 12, 30, 0.9)");
  x.fillStyle = shade;
  x.fillRect(0, h * 0.53, w, h * 0.47);
};
export default paint;
