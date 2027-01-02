// Paints what the window under the sea is made of: the water, the skins of the animals, the jelly and the planks.
// node sea.mjs OUT REEF REEF-WIDE DECK : the paintings of a reef, upright and wide, of which only the light water is used,
// and that of the ship.
// It needs @napi-rs/canvas beside it. Then `python3 sea.py OUT` makes the small files of the app from it.
import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const [, , OUT, REEF, REEF_WIDE, DECK] = process.argv;
const draw = (w, h, f) => {
  const c = createCanvas(w, h);
  f(c.getContext("2d"), w, h);
  return c;
};
const save = (name, c) => writeFileSync(`${OUT}/${name}.png`, c.toBuffer("image/png"));
const reef = await loadImage(readFileSync(REEF));
const reefWide = await loadImage(readFileSync(REEF_WIDE));
const deck = await loadImage(readFileSync(DECK));

// ---- the water: the surface as it was painted, and under it the deep
const water = (w, h, from, [x, y, wide]) =>
  draw(w, h, (c) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [k, q] of [
      [0, "#8fe3ee"],
      [0.1, "#37b4d6"],
      [0.3, "#1987bd"],
      [0.55, "#0f5f99"],
      [0.8, "#0a3f72"],
      [1, "#072c55"],
    ])
      g.addColorStop(k, q);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const high = h * 0.525;
    c.drawImage(
      draw(w, high, (q) => {
        q.drawImage(from, x, y, wide, (wide * high) / w, 0, 0, w, high);
        q.globalCompositeOperation = "destination-in";
        const f = q.createLinearGradient(0, 0, 0, high);
        for (let i = 0; i <= 10; i++)
          f.addColorStop(0.25 + i * 0.073, `rgba(0,0,0,${0.5 + 0.5 * Math.cos((i / 10) * Math.PI)})`);
        q.fillStyle = f;
        q.fillRect(0, 0, w, high);
      }),
      0,
      0,
    );
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(220,245,255,${0.1 + (i % 5) * 0.05})`;
      c.beginPath();
      c.arc((i * 577) % w, h * 0.15 + ((i * 911) % (h * 0.85)), 1.2 + (i % 3), 0, 7);
      c.fill();
    }
  });
save("water-tall", water(1400, 2000, reef, [330, 0, 800]));
save("water-wide", water(2000, 1000, reefWide, [690, 0, 1270]));

// ---- the skins: along the body from left to right, and from the back (above) over the side to the belly
const [W, H] = [2048, 1024];
const INK = "#101a2c";
const at = (u, v) => [u * W, v * H];
const line = (c, pts, w, col = INK) => {
  c.save();
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = c.lineJoin = "round";
  c.beginPath();
  for (const [i, [u, v]] of pts.entries()) {
    const [x, y] = at(u, v);
    if (!i) c.moveTo(x, y);
    else if (i < pts.length - 1) {
      const [a, b] = at(...pts[i + 1]);
      c.quadraticCurveTo(x, y, (x + a) / 2, (y + b) / 2);
    } else c.lineTo(x, y);
  }
  c.stroke();
  c.restore();
};
const eye = (c, u, v, rx, ry, iris = "#2a1b14") => {
  const [x, y] = at(u, v);
  const o = (a, b, col, dx = 0, dy = 0) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x + dx, y + dy, a, b, 0, 0, 7);
    c.fill();
  };
  o(rx * 1.5, ry * 1.5, "rgba(16,26,44,.55)");
  o(rx, ry, INK);
  o(rx * 0.78, ry * 0.78, iris);
  o(rx * 0.45, ry * 0.45, "#05070d");
  o(rx * 0.26, ry * 0.26, "#fff", -rx * 0.28, -ry * 0.34);
};
const skin = (back, side, belly, edge, more) =>
  draw(W, H, (c) => {
    c.fillStyle = back;
    c.fillRect(0, 0, W, H);
    const band = (col, where, soft) => {
      c.save();
      c.filter = `blur(${soft}px)`;
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(-60, H + 60);
      for (let x = -60; x <= W + 60; x += 16) c.lineTo(x, where(x / W) * H);
      c.lineTo(W + 60, H + 60);
      c.fill();
      c.restore();
    };
    band(side, (t) => edge(t) - 0.17, 26);
    band(belly, edge, 9);
    c.globalAlpha = 0.1;
    for (let i = 0; i < 260; i++) {
      const [x, y] = [(i * 811) % W, (i * 367) % H];
      c.strokeStyle = i % 2 ? "#fff" : "#0a1830";
      c.lineWidth = 2 + (i % 4);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 50 + (i % 70), y + 8 - (i % 16), x + 110 + (i % 110), y + 4 - (i % 9));
      c.stroke();
    }
    c.globalAlpha = 1;
    more(c);
  });
const gills = (c, u0, v0, v1, each = 0.0155, w = 8) => {
  for (let i = 0; i < 5; i++) {
    const u = u0 + i * each;
    const mid = (v0 + v1) / 2;
    line(
      c,
      [
        [u + 0.004, v0],
        [u - 0.002, mid - 0.02],
        [u + 0.003, v1],
      ],
      w,
    );
    line(
      c,
      [
        [u + 0.009, v0 + 0.02],
        [u + 0.003, mid - 0.01],
        [u + 0.008, v1 - 0.01],
      ],
      w * 0.4,
      "rgba(255,255,255,.45)",
    );
  }
};
save(
  "dolphin",
  skin(
    "#5d7894",
    "#8fa9bd",
    "#eef3f4",
    (t) =>
      t < 0.2
        ? 0.68 - 0.3 * Math.max(0, 0.12 - t)
        : t < 0.62
          ? 0.68 + 0.02 * Math.sin(t * 20)
          : 0.68 + (t - 0.62) * 0.9,
    (c) => {
      line(
        c,
        [
          [0.004, 0.6],
          [0.05, 0.6],
          [0.085, 0.58],
          [0.118, 0.52],
        ],
        9,
      );
      eye(c, 0.142, 0.47, 17, 27);
      line(
        c,
        [
          [0.126, 0.455],
          [0.14, 0.425],
          [0.158, 0.44],
        ],
        6,
      );
      line(
        c,
        [
          [0.085, 0.36],
          [0.096, 0.3],
          [0.1, 0.2],
        ],
        6,
        "rgba(16,26,44,.55)",
      );
      // The blowhole: a thin crescent across the top of its head, with its ends to the front.
      line(
        c,
        [
          [0.19, 0],
          [0.189, 0.03],
          [0.185, 0.058],
          [0.179, 0.078],
        ],
        5,
      );
    },
  ),
);
save(
  "blue-shark",
  skin(
    "#2f66a6",
    "#5f97cb",
    "#f1f5f6",
    (t) => 0.62 + 0.03 * Math.sin(t * 9) + Math.max(0, t - 0.72) * 0.5,
    (c) => {
      line(
        c,
        [
          [0.072, 0.86],
          [0.088, 0.8],
          [0.112, 0.79],
        ],
        9,
      );
      eye(c, 0.088, 0.6, 15, 24, "#0d0f16");
      line(
        c,
        [
          [0.026, 0.8],
          [0.033, 0.77],
        ],
        7,
      );
      gills(c, 0.192, 0.5, 0.7);
    },
  ),
);
// The largest fish there is: pale points in rows between pale lines, five long slits, and a wide mouth in front.
save(
  "whale-shark",
  skin(
    "#3f5f78",
    "#55788f",
    "#e9efef",
    (t) => 0.66 + 0.02 * Math.sin(t * 11) + Math.max(0, t - 0.75) * 0.4,
    (c) => {
      c.fillStyle = "#dfe9e6";
      for (let i = 0; i < 46; i++) {
        const u = 0.02 + i * 0.0205;
        for (let j = 0; j < 11; j++) {
          const v = 0.03 + j * 0.052 + (i % 2) * 0.012;
          const r = (u < 0.17 ? 4.6 : 8.5 - j * 0.3) * (u > 0.8 ? 0.7 : 1);
          c.globalAlpha = 0.85;
          c.beginPath();
          c.ellipse(u * W, v * H, r, r * 1.45, 0, 0, 7);
          c.fill();
        }
        if (i % 2 && u > 0.2) {
          c.globalAlpha = 0.35;
          c.fillRect((u + 0.01) * W, 0, 5, 0.58 * H);
        }
      }
      c.globalAlpha = 1;
      line(
        c,
        [
          [0.004, 0.52],
          [0.016, 0.56],
          [0.05, 0.6],
        ],
        12,
      );
      eye(c, 0.066, 0.56, 9, 15, "#0d0f16");
      gills(c, 0.2, 0.4, 0.66, 0.018, 9);
    },
  ),
);
save(
  "grey-whale",
  skin(
    "#6c7c8a",
    "#7c8c99",
    "#8b9aa5",
    () => 0.86,
    (c) => {
      let n = 7;
      const r = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const cloud = (x, y, k, col, a) => {
        c.globalAlpha = a;
        c.fillStyle = col;
        for (let i = 0; i < 9; i++) {
          c.beginPath();
          c.ellipse(
            x + (r() - 0.5) * k * 2.6,
            y + (r() - 0.5) * k * 1.3,
            k * (0.2 + r() * 0.5),
            k * (0.12 + r() * 0.3),
            r() * 0.8 - 0.4,
            0,
            7,
          );
          c.fill();
        }
      };
      // Large soft patches, lighter and darker, and never points in rows.
      c.save();
      c.filter = "blur(7px)";
      for (let i = 0; i < 46; i++)
        cloud(r() * W, r() * H * 0.95, 34 + r() * 60, i % 3 ? "#a9b6bd" : "#4d5b68", 0.28);
      c.filter = "blur(2px)";
      for (let i = 0; i < 34; i++) cloud(r() * W, r() * H * 0.9, 12 + r() * 26, "#c6cfd1", 0.4);
      c.restore();
      // Barnacles in clusters, most of them on the head.
      for (const [u, v, k] of [
        [0.035, 0.12, 15],
        [0.07, 0.05, 20],
        [0.11, 0.2, 13],
        [0.15, 0.06, 18],
        [0.2, 0.33, 9],
        [0.3, 0.07, 10],
        [0.9, 0.2, 9],
      ])
        for (let i = 0; i < k * 2; i++) {
          const [x, y] = at(u, v);
          const [a, d, z] = [r() * 7, Math.sqrt(r()) * k * 3.4, 3 + r() * 5];
          const [px, py] = [x + Math.cos(a) * d, y + Math.sin(a) * d * 1.3];
          c.globalAlpha = 0.95;
          c.fillStyle = "#e6e3d4";
          c.beginPath();
          c.ellipse(px, py, z, z * 1.25, 0, 0, 7);
          c.fill();
          c.globalAlpha = 0.7;
          c.fillStyle = "#6d6f6a";
          c.beginPath();
          c.arc(px, py, z * 0.36, 0, 7);
          c.fill();
        }
      c.globalAlpha = 1;
      line(
        c,
        [
          [0.004, 0.46],
          [0.05, 0.4],
          [0.11, 0.44],
          [0.165, 0.56],
          [0.195, 0.68],
        ],
        11,
      );
      eye(c, 0.212, 0.63, 10, 17);
      for (const v of [0.86, 0.93])
        line(
          c,
          [
            [0.13, v],
            [0.19, v + 0.01],
            [0.25, v],
          ],
          5,
          "rgba(16,26,44,.5)",
        );
    },
  ),
);

// ---- the crystal jelly, clear as glass. Its light is another picture, for it glows only where it is touched.
const [X, Y] = [350, 300];
save(
  "jelly",
  draw(700, 900, (c) => {
    c.lineCap = "round";
    for (let i = 0; i < 34; i++) {
      const a = (Math.PI * i) / 33;
      const [x, y, l] = [X - Math.cos(a) * 214, Y + 40 + Math.sin(a) * 50, 230 + ((i * 53) % 190)];
      c.strokeStyle = `rgba(214,244,255,${0.35 + (i % 3) * 0.14})`;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 16, y + l * 0.35, x - 22 + (i % 9), y + l * 0.7, x + 12 - (i % 20), y + l);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(X - 214, Y + 40);
    c.bezierCurveTo(X - 214, Y - 210, X + 214, Y - 210, X + 214, Y + 40);
    c.ellipse(X, Y + 40, 214, 50, 0, 0, Math.PI);
    const g = c.createRadialGradient(X - 60, Y - 90, 20, X, Y, 260);
    g.addColorStop(0, "rgba(240,252,255,.50)");
    g.addColorStop(0.6, "rgba(170,222,245,.26)");
    g.addColorStop(1, "rgba(200,240,255,.5)");
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = "rgba(232,250,255,.85)";
    c.lineWidth = 4;
    c.stroke();
    for (let i = 0; i < 29; i++) {
      const a = (Math.PI * 2 * i) / 29;
      c.strokeStyle = "rgba(226,247,255,.42)";
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(X + Math.cos(a) * 50, Y - 42 + Math.sin(a) * 15);
      c.quadraticCurveTo(
        X + Math.cos(a) * 176,
        Y - 62 + Math.sin(a) * 50,
        X + Math.cos(a) * 212,
        Y + 38 + Math.sin(a) * 48,
      );
      c.stroke();
    }
    c.fillStyle = "rgba(226,246,255,.35)";
    c.beginPath();
    c.ellipse(X, Y - 40, 54, 18, 0, 0, 7);
    c.fill();
    c.strokeStyle = "rgba(240,252,255,.7)";
    c.lineWidth = 3;
    c.stroke();
  }),
);
save(
  "jelly-light",
  draw(700, 900, (c) => {
    const halo = c.createRadialGradient(X, Y + 40, 60, X, Y + 40, 340);
    halo.addColorStop(0, "rgba(90,255,170,.30)");
    halo.addColorStop(1, "rgba(90,255,170,0)");
    c.fillStyle = halo;
    c.fillRect(0, 0, 700, 700);
    for (const [w, col, soft] of [
      [22, "rgba(60,255,150,.55)", 16],
      [9, "#63ffae", 5],
      [3.5, "#eafff2", 0],
    ]) {
      c.save();
      c.filter = soft ? `blur(${soft}px)` : "none";
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.ellipse(X, Y + 40, 213, 50, 0, 0, 7);
      c.stroke();
      c.restore();
    }
    for (let i = 0; i < 40; i++) {
      const a = (Math.PI * 2 * i) / 40;
      c.fillStyle = "#f4fff8";
      c.beginPath();
      c.arc(X + Math.cos(a) * 213, Y + 40 + Math.sin(a) * 50, 4.4, 0, 7);
      c.fill();
    }
  }),
);

// ---- the floor, of the planks of the ship
save(
  "floor",
  draw(1024, 1024, (c) => {
    for (let i = 0; i < 8; i++) {
      c.save();
      c.beginPath();
      c.rect(i * 128, 0, 128, 1024);
      c.clip();
      c.drawImage(
        deck,
        i % 2 ? 592 : 546,
        1620 + ((i * 47) % 60),
        i % 2 ? 26 : 20,
        380,
        i * 128,
        0,
        128,
        1024,
      );
      c.fillStyle = `rgba(${i % 2 ? "255,214,150" : "60,26,10"},${0.05 + (i % 3) * 0.04})`;
      c.fillRect(i * 128, 0, 128, 1024);
      c.fillStyle = "rgba(44,22,16,.85)";
      c.fillRect(i * 128, 0, 5, 1024);
      c.fillRect(i * 128, (i * 389) % 1024, 128, 5);
      c.fillStyle = "rgba(255,226,170,.28)";
      c.fillRect(i * 128 + 5, 0, 4, 1024);
      c.restore();
    }
  }),
);
