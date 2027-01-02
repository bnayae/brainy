import * as T from "three";
import type { Craft } from "./craft";
import { CUTS, type Cut, things } from "./cutouts";
import { appleHalf, BERRY, face, hose, lathe, peel } from "./fruits";
import { joined, type Paint, thing, toned } from "./inked";

// What one holds in a hand, turns, opens and bites: a simple round shape with the painting on it (inked.ts). In the boxes and
// in the air the same fruit is the painting itself (cutouts.ts).

/** The picture with all painted parts, as soon as it is there. */
function parts(craft: Craft) {
  const map: { value: T.Texture | null } = { value: null };
  craft.own({
    dispose: things.use((t) => {
      map.value = t;
    }),
  });
  return map;
}
/** So many points of a painting are as wide as 1 (model/stall/things.py). */
const WIDE = 240;
type Kind = "apple" | "berry" | "orange" | "melon";
const SKIN = {
  apple: "apple2",
  berry: "berry0",
  dipped: "dipped",
  orange: "orange3",
  melon: "melon0",
} as const;
/** The line around each of them, as it was painted. */
const INK = {
  apple: "#5a1216",
  berry: "#6a1014",
  dipped: "#4a1410",
  orange: "#7a330e",
  melon: "#1e3319",
} as const;
/** A fruit that is as wide as 1 and has its middle at `up`. */
export function skin(craft: Craft, kind: keyof typeof SKIN, { up = 0, turns = false } = {}): Paint {
  const { at, size, mid } = CUTS[SKIN[kind]];
  const high = size[1] / WIDE;
  return {
    map: parts(craft),
    cut: { at, mid: [mid[0], mid[1] - up / high], size: [size[0] / WIDE, high], turns },
    line: 0.0012,
    ink: INK[kind],
  };
}
/** A painted part on a shape that is flat, or nearly: `seen` says where each point of it is in it, from its upper left corner. */
export function flat(
  g: T.BufferGeometry,
  cut: Cut,
  seen?: (x: number, y: number, z: number) => readonly [number, number],
) {
  const { at } = CUTS[cut];
  const p = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = seen?.(p.getX(i), p.getY(i), p.getZ(i)) ?? [uv.getX(i), 1 - uv.getY(i)];
    uv.setXY(i, at[0] + u * at[2], 1 - at[1] - v * at[3]);
  }
  return g;
}
export const laid = (craft: Craft): Paint => ({ map: parts(craft), matte: true, line: 0 });

/** The leaves on a strawberry, as one sees them from above, a little bent. */
const crown = () => {
  const g = new T.RingGeometry(0.001, 0.5, 28, 5);
  flat(g, "crown");
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    const r = Math.hypot(x, y) * 2;
    p.setXYZ(i, x, 0.475 - 0.14 * r * r + 0.09 * r ** 5, -y);
  }
  g.computeVertexNormals();
  return toned(g, "#ffffff");
};
/** One leaf of an orange, from where its stalk begins. */
const leaf = () => {
  const g = flat(new T.PlaneGeometry(0.62, 0.27, 6, 2).translate(0.31, 0, 0), "leaf");
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    p.setXYZ(i, x, 0.1 * Math.sin(x * 4.5) + 0.35 * Math.abs(y), -y);
  }
  g.computeVertexNormals();
  return toned(g, "#ffffff");
};
const stem = (points: Parameters<typeof hose>[0], r: number, color: string) => hose(points, r, color, 5);
const GREENS = { berry: "#6f9a3c", orange: "#6c7a3a", melon: "#a98a4c" } as const;
/** What is left of a strawberry when it was eaten. */
export function green(craft: Craft): T.Group {
  const g = new T.Group();
  g.add(
    thing(craft, crown(), { ...laid(craft), both: true }),
    thing(
      craft,
      stem(
        [
          [0, 0.42, 0],
          [0.01, 0.58, 0],
          [0.06, 0.74, 0],
        ],
        0.022,
        GREENS.berry,
      ),
      { line: 0.001 },
    ),
  );
  return g;
}
/** The round part of a strawberry, and the same after it was dipped. */
export const flesh = (craft: Craft, kind: "berry" | "dipped") =>
  thing(
    craft,
    toned(
      lathe(
        new T.SplineCurve(BERRY.map(([r, y]) => new T.Vector2(r, y)))
          .getPoints(22)
          .map(({ x, y }) => [Math.max(0, x), y] as const),
        24,
      ),
      "#ffffff",
    ),
    skin(craft, kind),
  );
const ball = () => toned(new T.SphereGeometry(0.5, 26, 18), "#ffffff");
/** A whole one, as wide as 1, with its stem up. `turns`: one sees it turn. */
export function whole(craft: Craft, kind: "orange" | "melon", turns = false): T.Group {
  const g = new T.Group();
  g.add(thing(craft, ball(), skin(craft, kind, { turns })));
  const up =
    kind === "orange"
      ? stem(
          [
            [0, 0.46, 0],
            [-0.01, 0.52, 0],
            [-0.04, 0.58, 0],
          ],
          0.024,
          GREENS.orange,
        )
      : stem(
          [
            [0, 0.47, 0],
            [0.02, 0.55, 0],
            [0.08, 0.6, 0.01],
            [0.13, 0.64, 0],
          ],
          0.02,
          GREENS.melon,
        );
  g.add(thing(craft, up, { line: 0.001 }));
  if (kind === "orange") {
    const l = thing(craft, leaf(), { ...laid(craft), both: true });
    l.position.set(-0.01, 0.5, 0);
    l.rotation.set(0.5, 0.15, 0.3);
    g.add(l);
  }
  return g;
}
const CUT: Record<Exclude<Kind, "berry">, Cut> = {
  apple: "appleHalf",
  orange: "orangeHalf",
  melon: "melonHalf",
};
/** Half of one, with its cut side up. `bites`: what is gone from it. */
export function half(craft: Craft, kind: keyof typeof CUT, bites?: Paint["bites"]): T.Group {
  const g = new T.Group();
  const under = kind === "apple" ? appleHalf() : peel("#ffffff");
  g.add(
    thing(craft, under, { ...skin(craft, kind, { up: kind === "apple" ? 0.06 : 0 }), bites }),
    thing(craft, flat(face(), CUT[kind]), { ...laid(craft), bites }),
  );
  return g;
}
/** A small bowl of clay with chocolate in it, as large as it is. Its middle is where a hand holds it. */
export function bowl(craft: Craft): T.Group {
  const { at, size } = CUTS.bowl;
  const wide = 0.216;
  const shape = joined([
    toned(
      new T.LatheGeometry(
        [
          [0, -0.052],
          [0.045, -0.05],
          [0.078, -0.03],
          [0.1, 0.012],
          [0.107, 0.045],
          [0.099, 0.047],
          [0.092, 0.028],
          [0, 0.028],
        ].map(([r, y]) => new T.Vector2(r, y)),
        34,
      ),
      "#ffffff",
    ),
  ]);
  const high = (wide * size[1]) / size[0];
  return thing(craft, shape, {
    map: parts(craft),
    cut: {
      at,
      mid: [0.5, BOWL.rim + (0.045 * Math.cos(BOWL.low)) / high],
      size: [wide, high],
      low: BOWL.low,
    },
    line: 0.0011,
    ink: "#54210f",
  });
}
/** Where the middle of its edge is in its painting, from above, and from how high one looked down. */
const BOWL = { rim: 0.381, low: 0.665 } as const;

/** The edge of the knife in its painting, in points of the sheet it was painted on, from its upper left corner. */
const GRIP = [
  [2, 42],
  [8, 16],
  [30, 3],
  [294, 6],
  [294, 69],
  [228, 79],
  [90, 81],
  [62, 98],
  [34, 86],
  [5, 66],
] as const;
const BLADE = [
  [292, 6],
  [336, 7],
  [569, 9],
  [669, 19],
  [774, 43],
  [709, 76],
  [589, 108],
  [449, 125],
  [341, 127],
  [334, 92],
  [319, 70],
  [292, 69],
] as const;
/** As wide as one of those points is, and where the blade begins. */
const POINT = 0.00104;
const BEGINS = 294;
const MIDDLE = 42;
/** The knife, as it was painted, with its grip at x over zero and its sharp edge down. */
export function knife(craft: Craft): T.Group {
  const { size } = CUTS.knife;
  const part = (points: readonly (readonly [number, number])[], deep: number) => {
    const s = new T.Shape(
      points.map(([x, y]) => new T.Vector2((BEGINS - x) * POINT, (MIDDLE - y) * POINT)).reverse(),
    );
    const g = new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2);
    flat(g, "knife", (x, y) => [(BEGINS - x / POINT) / size[0], (MIDDLE - y / POINT) / size[1]]);
    return toned(g, "#ffffff");
  };
  return thing(craft, joined([part(GRIP, 0.03), part(BLADE, 0.007)]), { ...laid(craft), line: 0.001 });
}
/** What is in the glass: the painted juice around a shape that is as high as `high`. */
export function juice(
  craft: Craft,
  shape: T.BufferGeometry,
  wide: number,
  high: number,
  upto: Paint["upto"],
) {
  return thing(craft, toned(shape, "#ffffff"), {
    map: parts(craft),
    cut: { at: CUTS.juice.at, mid: [0.5, 0.98], size: [wide, high], low: 0, full: true },
    line: 0,
    upto,
  });
}
/** A straw with its stripes, along the y of its own. */
export function straw(craft: Craft, r: number, long: number) {
  const g = new T.CylinderGeometry(r, r, long, 12, 2, true);
  const uv = g.getAttribute("uv");
  // Half around it, and back. And so along it: the piece that was painted is half as long.
  const back = (k: number) => 1 - Math.abs((k % 2) - 1);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, back(uv.getX(i) * 2), back((1 - uv.getY(i)) * 2));
  flat(g, "straw", undefined);
  return thing(craft, toned(g, "#ffffff"), { ...laid(craft), both: true, line: 0.0009 });
}
