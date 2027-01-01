import type * as T from "three";
import { drawn } from "./things";

/**
 * Plants that no street has of its own yet, painted here in the hand of the others: an ink line, three tones, and light
 * from the upper left. Each stands on the lower edge of its square.
 */
export const HERBS = ["cactus", "agave", "acacia", "grass", "moss", "cotton", "shrub", "meadow"] as const;
export type Herb = (typeof HERBS)[number];
type C = CanvasRenderingContext2D;
type P = readonly [x: number, y: number];

const INK = "#1d2a22";
const CELL = 256;
/** The same plant every time. */
const dice = (seed: number) => {
  let n = seed;
  return (from = 0, to = 1) => {
    n = (n * 16807) % 2147483647;
    return from + ((to - from) * n) / 2147483647;
  };
};
const line = (c: C, hue: string, wide: number, [x, y]: P, ...to: readonly (readonly [P, P])[]) => {
  c.strokeStyle = hue;
  c.lineWidth = wide;
  c.beginPath();
  c.moveTo(x, y);
  for (const [[a, b], [p, q]] of to) c.quadraticCurveTo(a, b, p, q);
  c.stroke();
};
/** A leaf from its foot to its tip, bent to one side, with its middle line. */
function blade(c: C, from: P, tip: P, wide: number, bend: number, [low, high, edge]: readonly string[]) {
  const [dx, dy] = [tip[0] - from[0], tip[1] - from[1]];
  const long = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / long, dx / long];
  const mid = (k: number): P => [
    from[0] + dx * 0.45 + nx * (bend + k * wide),
    from[1] + dy * 0.45 + ny * (bend + k * wide),
  ];
  c.beginPath();
  c.moveTo(...from);
  c.quadraticCurveTo(...mid(1), ...tip);
  c.quadraticCurveTo(...mid(-1), ...from);
  const g = c.createLinearGradient(...from, ...tip);
  g.addColorStop(0, low ?? "");
  g.addColorStop(0.75, high ?? "");
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = edge ?? INK;
  c.lineWidth = Math.max(1.2, Math.min(2.6, wide * 0.16));
  c.stroke();
}
/** Leaves as a cloud: dark ones below, light ones above, and ink only around the whole. */
function leaves(c: C, r: () => number, [x, y]: P, [w, h]: P, many: number, hues: readonly string[], big = 7) {
  const at = Array.from({ length: many }, () => {
    const [a, q] = [r() * 6.283, Math.sqrt(r())];
    return [x + Math.cos(a) * q * w, y + Math.sin(a) * q * h, r() * 3.14, 0.6 + r() * 0.7] as const;
  });
  const one = (k: number, more: number) => {
    const [a, b, t, s] = at[k] ?? [0, 0, 0, 0];
    c.beginPath();
    c.ellipse(a, b, big * s + more, big * 0.55 * s + more, t, 0, 7);
    c.fill();
  };
  c.fillStyle = INK;
  for (let k = 0; k < many; k++) one(k, 2);
  for (let k = 0; k < many; k++) {
    const [a = 0, b = 0] = at[k] ?? [];
    const light = (y - b) / h - (a - x) / w / 2 + (k % 3) * 0.2;
    c.fillStyle =
      hues[Math.max(0, Math.min(hues.length - 1, Math.floor((light + 1) * 0.5 * hues.length)))] ?? "";
    one(k, 0);
  }
}
/** A ribbed column of a cactus along a line, with its thorns. */
function column(c: C, wide: number, from: P, ...to: readonly (readonly [P, P])[]) {
  line(c, INK, wide + 6, from, ...to);
  line(c, "#24603f", wide, from, ...to);
  c.save();
  c.translate(-wide * 0.06, 0);
  line(c, "#3c8f58", wide * 0.72, from, ...to);
  c.translate(-wide * 0.1, 0);
  line(c, "#6cc07a", wide * 0.3, from, ...to);
  c.restore();
  for (const k of [-0.3, -0.02, 0.27]) {
    c.save();
    c.translate(wide * k, 0);
    line(c, "rgba(16,48,36,.55)", 2.2, from, ...to);
    c.setLineDash([0.6, 10]);
    line(c, "#e9e5bd", 3, from, ...to);
    c.restore();
  }
}
function flower(c: C, [x, y]: P, r: number, hue: string, heart: string) {
  for (let i = 0; i < 5; i++) {
    const a = (i * 6.283) / 5 - 1.2;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.55, r * 0.6, r * 0.42, a, 0, 7);
    c.fillStyle = hue;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1.1;
    c.stroke();
  }
  c.beginPath();
  c.arc(x, y, r * 0.3, 0, 7);
  c.fillStyle = heart;
  c.fill();
}

const paint: Readonly<Record<Herb, (c: C, r: (from?: number, to?: number) => number) => void>> = {
  cactus(c) {
    column(
      c,
      22,
      [118, 158],
      [
        [66, 166],
        [70, 104],
      ],
    );
    column(
      c,
      20,
      [138, 138],
      [
        [190, 142],
        [184, 76],
      ],
    );
    column(
      c,
      40,
      [128, 276],
      [
        [126, 150],
        [128, 32],
      ],
    );
    for (const [x, y, s] of [
      [121, 13, 10],
      [139, 16, 8],
      [184, 63, 8],
    ] as const)
      flower(c, [x, y], s, "#ff8fb0", "#ffe08a");
  },
  agave(c) {
    const hues = ["#2f6f62", "#8fd0ac", "#1c3a33"];
    for (const [a, l] of [
      [-1.34, 104],
      [1.34, 104],
      [-1.08, 122],
      [1.08, 122],
      [-0.78, 138],
      [0.78, 138],
      [-0.5, 150],
      [0.5, 150],
      [-0.24, 160],
      [0.24, 160],
      [0, 150],
      [-0.92, 84],
      [0.92, 84],
      [-0.5, 96],
      [0.5, 96],
      [-0.16, 92],
      [0.18, 88],
    ] as const)
      blade(c, [128, 246], [128 + Math.sin(a) * l, 246 - Math.cos(a) * l], 17, a * 7, hues);
  },
  acacia(c, r) {
    for (const [w, hue, off] of [
      [17, INK, 0],
      [11, "#7a5338", 0],
      [4, "#b98a5e", -2.5],
    ] as const) {
      c.save();
      c.translate(off, 0);
      line(
        c,
        hue,
        w,
        [126, 250],
        [
          [134, 190],
          [122, 146],
        ],
      );
      line(
        c,
        hue,
        w * 0.7,
        [123, 160],
        [
          [100, 128],
          [62, 104],
        ],
      );
      line(
        c,
        hue,
        w * 0.7,
        [124, 156],
        [
          [150, 126],
          [194, 100],
        ],
      );
      line(
        c,
        hue,
        w * 0.55,
        [122, 148],
        [
          [122, 116],
          [134, 88],
        ],
      );
      c.restore();
    }
    const hues = ["#2f5a2c", "#4a7d34", "#76a63f", "#a9c95a", "#cfe07c"];
    leaves(c, r, [62, 92], [50, 15], 120, hues, 6);
    leaves(c, r, [196, 88], [50, 15], 120, hues, 6);
    leaves(c, r, [130, 66], [88, 20], 260, hues, 6);
  },
  grass(c, r) {
    for (let i = 0; i < 40; i++) {
      const a = r(-0.85, 0.85);
      const l = r(70, 150) * (1 - Math.abs(a) * 0.25);
      const x = 128 + r(-26, 26);
      blade(c, [x, 250], [x + Math.sin(a) * l, 250 - Math.cos(a) * l], r(3, 6), a * 22, [
        "#8a6a2c",
        i % 3 ? "#e9c765" : "#f7e29a",
        "#4a3818",
      ]);
    }
  },
  moss(c, r) {
    c.beginPath();
    c.ellipse(128, 236, 92, 22, 0, Math.PI, 0);
    const hues = ["#2c5240", "#3f7350", "#5f9a58", "#8dbf62", "#bcd97a"];
    leaves(c, r, [84, 226], [46, 20], 130, hues, 6);
    leaves(c, r, [176, 228], [42, 17], 110, hues, 6);
    leaves(c, r, [128, 216], [52, 30], 190, hues, 6);
    for (const [x, y] of [
      [72, 214],
      [96, 200],
      [120, 190],
      [146, 196],
      [168, 212],
      [190, 218],
      [110, 216],
      [140, 218],
    ] as const)
      flower(c, [x + r(-4, 4), y], r(7, 9), x % 4 ? "#f58bc0" : "#fff3f9", "#ffd75a");
  },
  cotton(c, r) {
    for (let i = 0; i < 26; i++) {
      const a = r(-0.6, 0.6);
      const x = 128 + r(-44, 44);
      blade(c, [x, 250], [x + Math.sin(a) * 78, 250 - Math.cos(a) * r(46, 84)], 3.4, a * 12, [
        "#4b6a3a",
        "#a8b95c",
        "#26361f",
      ]);
    }
    for (let i = 0; i < 9; i++) {
      const x = 76 + i * 13 + r(-5, 5);
      const y = r(96, 156);
      line(
        c,
        INK,
        4.4,
        [128 + (x - 128) * 0.6, 248],
        [
          [x, 200],
          [x, y],
        ],
      );
      line(
        c,
        "#9fae5a",
        2,
        [128 + (x - 128) * 0.6, 248],
        [
          [x, 200],
          [x, y],
        ],
      );
      c.fillStyle = "#5c6f7d";
      for (const [q, hue] of [
        [13, "#48586a"],
        [11.5, "#dfe9f2"],
        [7, "#ffffff"],
      ] as const) {
        c.beginPath();
        for (let k = 0; k <= 22; k++) {
          const b = (k * 6.283) / 22;
          const s = q * (k % 2 ? 1 : 0.8);
          c.lineTo(
            x - (q < 8 ? 2 : 0) + Math.cos(b) * s * 0.9,
            y - 6 - (q < 8 ? 2 : 0) + Math.sin(b) * s * 1.1,
          );
        }
        c.fillStyle = hue;
        c.fill();
      }
    }
  },
  shrub(c, r) {
    for (const x of [-60, -34, -10, 16, 40, 64])
      for (const [w, hue] of [
        [7, INK],
        [3.4, "#8a5a44"],
      ] as const)
        line(
          c,
          hue,
          w,
          [128 + x * 0.2, 250],
          [
            [128 + x * 0.5, 224],
            [128 + x, 200 + Math.abs(x) * 0.2],
          ],
        );
    const hues = ["#7a2f22", "#a8452a", "#d0662f", "#e99145", "#f6bd62"];
    leaves(c, r, [70, 206], [40, 24], 110, hues, 7);
    leaves(c, r, [188, 208], [40, 22], 110, hues, 7);
    leaves(c, r, [128, 190], [56, 34], 190, hues, 7);
  },
  meadow(c, r) {
    for (let i = 0; i < 46; i++) {
      const a = r(-0.7, 0.7);
      const x = 128 + r(-62, 62);
      const l = r(50, 104);
      blade(c, [x, 250], [x + Math.sin(a) * l, 250 - Math.cos(a) * l], r(3.5, 6), a * 14, [
        "#2f6a34",
        i % 3 ? "#7cbf4e" : "#b4dc6a",
        "#1f3a22",
      ]);
    }
    for (const [x, y, hue, heart] of [
      [64, 176, "#ff6b57", "#2c1c1c"],
      [96, 146, "#fff6e0", "#ffc84a"],
      [126, 164, "#ff6b57", "#2c1c1c"],
      [152, 138, "#a78bff", "#ffe08a"],
      [178, 168, "#fff6e0", "#ffc84a"],
      [200, 188, "#ff6b57", "#2c1c1c"],
      [112, 196, "#a78bff", "#ffe08a"],
      [84, 206, "#fff6e0", "#ffc84a"],
      [160, 200, "#ff6b57", "#2c1c1c"],
    ] as const)
      flower(c, [x, y], 12, hue, heart);
  },
};

/** All of them in one picture, four in a row. */
export function herbs(): T.Texture {
  return drawn(CELL * 4, CELL * 2, (c) => {
    c.lineCap = "round";
    c.lineJoin = "round";
    HERBS.forEach((herb, i) => {
      c.save();
      c.translate((i % 4) * CELL, Math.floor(i / 4) * CELL);
      c.beginPath();
      c.rect(0, 0, CELL, CELL - 1);
      c.clip();
      paint[herb](c, dice(i * 77 + 13));
      c.restore();
    });
  });
}
/** Where one of them is in that picture: from its lower left corner to its upper right one, and how wide it is. */
export const herbBox = (
  herb: Herb,
): readonly [u0: number, v0: number, u1: number, v1: number, wide: number] => {
  const i = HERBS.indexOf(herb);
  const [x, y] = [i % 4, Math.floor(i / 4)];
  return [x / 4, 1 - (y + 1) / 2, (x + 1) / 4, 1 - y / 2, 1];
};
