import type { Part, PlaceData } from "../town/data";
import { ASIDE, AT, PIECE, ROUND } from "./track";

/** So many pieces stand there. One runs in the second and the third, and is brought back without noticing. */
export const PIECES = 5;
export const LOOP = 2;

/** How much smaller the round house is than in the square. */
const SMALL = 0.72;
/** Where the fronts of the houses are, from the middle of the street. */
const FRONT = 13.9;
/** How far the face of a house stands out of its middle, and how wide each of them stands in a row. */
const FACE = 1.3;
const rows: [side: -1 | 1, piece: number, names: [string, number][]][] = [
  [
    -1,
    0,
    [
      ["count-house-24", 16.6],
      ["count-house-12", 11],
      ["count-house-28", 19.6],
      ["count-house-16", 11],
      ["count-house-20", 11],
    ],
  ],
  [
    -1,
    1,
    [
      ["count-house-20", 11],
      ["count-house-18", 16.6],
      ["count-house-16", 11],
      ["count-house-24", 16.6],
      ["count-house-12", 11],
    ],
  ],
  [
    1,
    0,
    [
      ["count-house-16", 11],
      ["count-house-28", 19.6],
      ["count-house-20", 11],
      ["count-house-18", 16.6],
      ["count-house-12", 11],
    ],
  ],
  [
    1,
    1,
    [
      ["count-house-28", 19.6],
      ["count-house-12", 11],
      ["count-house-24", 16.6],
      ["count-house-20", 11],
      ["count-house-16", 11],
    ],
  ],
];
/** Where the two lamps stand in a piece: outside of both ways. */
const LAMP = 25.5;
/** How far along the street it is, to where it stands. */
export const z = (s: number) => -s;

/** The two rails of the way, drawn in light on the wet ground. What was chosen, and how the voice runs along them. */
const RAILS = `{float s=-u.y,a=aside(s),lean=(aside(s+.15)-aside(s-.15))/.3,far=abs(abs(u.x)-a);
 float gap=a>1.72?abs(far-1.72):abs(abs(u.x)-(a+1.72));
 // How far it really is from a line that goes aslant.
 gap/=sqrt(1.+lean*lean);
 float fw=max(length(vec2(fwidth(u.x),fwidth(s)*lean))/sqrt(1.+lean*lean),.01),line=1.-smoothstep(.04,.04+fw*1.3,gap),soft=exp(-gap*5.);
 float mine=step(.5,a)*step(0.,u.x*side);
 vec3 hue=mix(vec3(.16,.86,1.),pick,mine*picked*step(${(AT.rings - 3).toFixed(1)},mod(s,${PIECE.toFixed(1)})));
 float run=pow(.5+.5*sin((s*.55-flow*3.4)),12.);
 float said=voice.y*exp(-pow((s-voice.x)*.5,2.));
 beam+=hue*(line*(.8+.6*run)+soft*(.22+.2*run))*(1.+mine*picked*.7);
 beam+=vec3(1.,.34,.72)*said*(line*1.8+soft*1.+.16*step(far,1.72));
 }`;

/** How big a triangle is, in square metres. */
function sizes(xyz: Part["xyz"], index: Part["index"]): Float32Array {
  const at = (i: number, k: number) => xyz[i * 3 + k] as number;
  return Float32Array.from({ length: index.length / 3 }, (_, n) => {
    const [a, b, c] = [0, 1, 2].map((k) => index[n * 3 + k] as number) as [number, number, number];
    const [[x, X], [y, Y], [z, Z]] = [0, 1, 2].map((k) => [at(b, k) - at(a, k), at(c, k) - at(a, k)]) as [
      [number, number],
      [number, number],
      [number, number],
    ];
    return Math.hypot(y * Z - z * Y, z * X - x * Z, x * Y - y * X) / 2;
  });
}
/** The same house with its largest parts first. So from afar one draws only the beginning of it. */
function sorted(p: Part, xyz: Part["xyz"]): { index: Part["index"]; areas: Float32Array } {
  const all = sizes(xyz, p.index);
  const order = Uint32Array.from(all.keys()).sort((a, b) => (all[b] as number) - (all[a] as number));
  const index = p.index.map((_, n) => p.index[(order[Math.floor(n / 3)] as number) * 3 + (n % 3)] as number);
  return { index, areas: Float32Array.from(order, (n) => all[n] as number) };
}
/** How many triangles of a house are drawn from so far: none that would be smaller than about four dots of the screen. */
export function drawnOf(areas: Float32Array, far: number): number {
  const least = 2.6e-5 * far * far;
  let [a, b] = [0, areas.length];
  while (a < b) {
    const m = (a + b) >> 1;
    if ((areas[m] as number) > least) a = m + 1;
    else b = m;
  }
  return a;
}

/** Where a house stands, and how big its triangles are, the largest first. */
export interface House {
  name: string;
  x: number;
  z: number;
  areas: Float32Array;
}

/** What stands in the street of the race: the houses of the times table and the round one of the square, in rows. */
export function streetOf(times: readonly Part[], square: readonly Part[], mood: PlaceData["mood"]) {
  const all = new Map([...square, ...times].map((p) => [p.name, p]));
  const spots = new Map<string, number[][]>();
  const put = (name: string, x: number, s: number, turn = 0, y = 0) =>
    spots.set(name, [...(spots.get(name) ?? []), [x, y, z(s), turn]]);
  const cards: PlaceData["cards"] = [];
  const cables: PlaceData["cables"] = [];
  const lamps: PlaceData["lamps"] = [];
  for (let n = 0; n < PIECES; n++) {
    const from = n * PIECE;
    for (const [side, piece, names] of rows) {
      if (piece !== n % LOOP) continue;
      const air = (PIECE - names.reduce((sum, [, wide]) => sum + wide, 0)) / names.length;
      let s = from + 1;
      for (const [name, wide] of names) {
        put(name, side * (FRONT + FACE), s + wide / 2, side < 0 ? Math.PI / 2 : -Math.PI / 2);
        s += wide + air;
      }
    }
    put("round-house", 0, from + AT.house + 7.8 * SMALL);
    for (const side of [-1, 1]) {
      put("lamp", side * 5.9, from + LAMP, side < 0 ? Math.PI / 2 : -Math.PI / 2);
      lamps.push([side * 4.5, 5.3, z(from + LAMP)]);
      cards.push(
        ["tree1", side * 12.2, z(from + 3 + side), 6.6],
        ["tree2", side * 12.4, z(from + 24 - 2 * side), 5.8],
      );
    }
    put("bollard", 0, from + AT.rings + 4.6);
    put("bench", -12.4, from + 13, Math.PI / 2);
    put("bin", 12.2, from + 12);
    for (const s of [18, 64])
      cables.push([[-FRONT, 9.4, z(from + s)], [FRONT, 9.0, z(from + s + 3)], 1.5, 8]);
  }
  const round = all.get("city-corner");
  const parts: Part[] = [];
  const houses: House[] = [];
  for (const [name, at] of spots) {
    const p = name === "round-house" ? round : all.get(name);
    if (!p) throw new Error(`There is no "${name}"`);
    const xyz = name === "round-house" ? p.xyz.map((v) => v * SMALL) : p.xyz;
    if (["lamp", "bollard", "bench", "bin"].includes(name)) {
      parts.push({ ...p, name, xyz, spots: at });
      continue;
    }
    // Each house for itself, so that what is behind the player isn't drawn.
    const { index, areas } = sorted(p, xyz);
    at.forEach((spot, i) => {
      const own = `${name}-${i}`;
      parts.push({ ...p, name: own, xyz, index, spots: [spot], apart: true });
      houses.push({ name: own, x: spot[0] as number, z: spot[2] as number, areas });
    });
  }
  const long = PIECES * PIECE;
  const data = {
    pictures: [],
    cards,
    numbers: [],
    cables,
    lamps,
    lights: [],
    floor: {
      map: "bricks",
      side: 2 * long + 200,
      paint: `vec3 c=texture2D(map,u/vec2(4.284,-3.36)).rgb;c*=.74+.16*vn(u*.21);soak*=1.;${RAILS}`,
    },
    mood,
    start: [0, 0, 0],
    walk: { boxes: [], solids: [], posts: [] },
    gates: [],
    hole: { middle: 0, reach: [] },
  } as unknown as PlaceData;
  return { data, parts, houses };
}
/** What the ground of the race needs to know, and the code that goes before it. */
export const floorOf = {
  head: `uniform float side,picked,flow;uniform vec3 pick;uniform vec2 voice;${ASIDE}`,
};
export { ROUND };
