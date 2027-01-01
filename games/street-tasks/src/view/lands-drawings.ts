type Draw = (c: CanvasRenderingContext2D, size: number) => void;

const WHITE = "#fffaf0";
const SUN = "#ffd75a";
/** Everything is drawn in a picture that is 480 wide, in its near half, so that whoever stands there doesn't hide it. */
const inside =
  (draw: (c: CanvasRenderingContext2D) => void): Draw =>
  (c, size) => {
    c.save();
    c.translate(size * 0.2, size * 0.24);
    c.scale((size * 0.6) / 480, (size * 0.6) / 480);
    c.lineCap = "round";
    c.lineJoin = "round";
    draw(c);
    c.restore();
  };
const line = (
  c: CanvasRenderingContext2D,
  wide: number,
  hue: string,
  ...at: (readonly [number, number])[]
) => {
  c.lineWidth = wide;
  c.strokeStyle = hue;
  c.beginPath();
  at.forEach(([x, y], i) => void (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
};
function sun(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = SUN;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const at = (q: number) => [x + Math.cos(a) * q, y + Math.sin(a) * q] as const;
    line(c, r * 0.28, SUN, at(r * 1.4), at(r * 1.85));
  }
}
function flake(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const at = (q: number, b = 0) => [x + Math.cos(a + b) * q * r, y + Math.sin(a + b) * q * r] as const;
    line(c, r * 0.13, WHITE, [x, y], at(1));
    line(c, r * 0.1, WHITE, at(0.9, 0.26), at(0.6), at(0.9, -0.26));
  }
}
function drop(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  c.fillStyle = "#7cc8ff";
  c.beginPath();
  c.moveTo(x, y - r * 1.7);
  c.quadraticCurveTo(x + r * 1.1, y - r * 0.2, x + r * 0.9, y + r * 0.3);
  c.arc(x, y + r * 0.3, r * 0.9, 0, Math.PI);
  c.quadraticCurveTo(x - r * 1.1, y - r * 0.2, x, y - r * 1.7);
  c.fill();
}
function leaf(c: CanvasRenderingContext2D, x: number, y: number, r: number, hue: string) {
  c.fillStyle = hue;
  c.beginPath();
  c.moveTo(x - r, y + r);
  c.quadraticCurveTo(x - r, y - r, x + r, y - r);
  c.quadraticCurveTo(x + r, y + r, x - r, y + r);
  c.fill();
  line(c, r * 0.16, "#14202c", [x - r, y + r], [x + r * 0.4, y - r * 0.4]);
}

const all: Readonly<Record<string, Draw>> = {
  wet: inside((c) => {
    sun(c, 240, 130, 62);
    for (const [x, y] of [
      [110, 340],
      [240, 390],
      [370, 340],
    ] as const)
      drop(c, x, y, 46);
  }),
  two: inside((c) => {
    for (const [x, y] of [
      [70, 210],
      [150, 320],
    ] as const)
      drop(c, x, y, 46);
    line(c, 14, WHITE, [240, 90], [240, 400]);
    sun(c, 365, 245, 60);
  }),
  dry: inside((c) => {
    sun(c, 240, 150, 78);
    line(c, 26, "#f0c98a", [20, 380], [130, 330], [250, 380], [360, 330], [460, 380]);
  }),
  four: inside((c) => {
    leaf(c, 125, 130, 74, "#7ed36b");
    sun(c, 360, 130, 46);
    leaf(c, 125, 360, 74, "#f09a3e");
    flake(c, 360, 360, 92);
  }),
  cold: inside((c) => flake(c, 240, 250, 200)),
  spread: inside((c) => {
    c.fillStyle = "rgba(255,215,90,.5)";
    c.beginPath();
    c.moveTo(30, 70);
    c.lineTo(110, 40);
    c.lineTo(440, 390);
    c.lineTo(130, 390);
    c.closePath();
    c.fill();
    line(c, 16, SUN, [30, 70], [130, 390]);
    line(c, 16, SUN, [110, 40], [440, 390]);
    line(c, 28, WHITE, [30, 404], [460, 404]);
  }),
  far: inside((c) => {
    sun(c, 105, 130, 46);
    c.fillStyle = WHITE;
    c.beginPath();
    c.arc(375, 360, 66, 0, 7);
    c.fill();
    c.setLineDash([2, 42]);
    line(c, 20, WHITE, [185, 200], [300, 300]);
    c.setLineDash([]);
  }),
  snow: inside((c) => flake(c, 240, 250, 200)),
};
/** What is drawn in a circle for an answer that has a picture, or nothing. */
export const drawingOf = (id: string): Draw | undefined => all[id];
