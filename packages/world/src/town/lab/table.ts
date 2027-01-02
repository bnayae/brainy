import { sentence } from "@brainy/language";
import * as T from "three";
import type { Wall } from "../../moves";
import type { Table, Told } from "./data";
import called from "./table.json";

// The measures of element_house in model/parts.py.
const CW = 1.34;
const CH = 1.52;
const BASE = 7;
/** Its column and its row, as element_at in model/parts.py. The two long rows below are 8 and 9. */
export const placeOf = (z: number): [column: number, row: number] => {
  const ROWS = [
      [1, 2],
      [3, 10],
      [11, 18],
      [19, 36],
      [37, 54],
      [55, 86],
      [87, 118],
    ] as const,
    row = ROWS.findIndex(([a, b]) => z >= a && z <= b) + 1,
    i = z - (ROWS[row - 1]?.[0] ?? 1);
  if (row === 1) return [i ? 18 : 1, 1];
  if (row < 4) return [i < 2 ? i + 1 : i + 11, row];
  if (row < 6) return [i + 1, row];
  return i < 2 ? [i + 1, row] : i < 17 ? [i + 1, row + 2] : [i - 13, row];
};
/** What an element is called, and where one meets it. Its words are here and not in the file of the street, so that they are there in every language. */
const wordsOf = (symbol: string, name: string, where: string): readonly [name: string, where: string] => {
  const [own = name, tells = where] = (called as Record<string, string[]>)[symbol] ?? [];
  return [own, tells];
};
/** One tile of the wall: where it is in the street, and its column and row as in any table of the elements. */
export interface Tile {
  symbol: string;
  name: string;
  number: number;
  colour: string;
  column: number;
  row: number;
  at: T.Vector3;
}
export const tilesOf = ({ words, spot: [x, y, z, turn] }: Table): Tile[] =>
  words.map(([symbol, own, where, colour], i) => {
    const [name] = wordsOf(symbol, own, where);
    const number = i + 1;
    const [column, row] = placeOf(number);
    const m = middle(number);
    const at = new T.Vector3(m.x, m.y, m.out).applyAxisAngle(new T.Vector3(0, 1, 0), turn);
    return { symbol, name, number, colour, column, row, at: at.add(new T.Vector3(x, y, z)) };
  });
/** How many windows can stay lit when the wall is dark. */
const LIT = 6;
/** Where the wall can be climbed, seen from its middle: to the right, and up. The painted house goes on where a row has a gap. */
const LOW = { from: -7.5 * CW, to: 7.5 * CW, bottom: 4, top: BASE - 0.12 };
/** One looks at what is before one's chest, and not before one's hips. */
const CHEST = 0.35;
/** So far past its edge an element still counts, when no other one is there. */
const OVER = 0.8;
const cellAt = (u: number, v: number): [column: number, row: number] => [
  Math.floor(u / CW + 9) + 1,
  7 - Math.floor((v - BASE) / CH),
];
function holds(u: number, hips: number): boolean {
  const v = hips + CHEST;
  if (v < LOW.top + 0.3) return v > LOW.bottom - 0.5 && u > LOW.from + 0.35 && u < LOW.to - 0.35;
  return [-0.35, 0.35].every((side) => {
    const [c, r] = cellAt(u + side, v);
    if (c < 1 || c > 18 || r < 1) return false;
    return r > 3 || (r > 1 ? c < 3 || c > 12 : c === 1 || c === 18);
  });
}
/** The wall of the elements as something to climb on (moves/climb.ts). */
export const climbOf = ({ spot: [x, , z, turn] }: Table): Wall => ({
  x,
  z,
  turn,
  holds,
  out: (_, v) => (v < LOW.top ? 1.26 : 0.16),
  ledge: LOW.top,
  edge: LOW.bottom,
  from: LOW.from,
  to: LOW.to,
});
const middle = (z: number) => {
  const [c, r] = placeOf(z);
  return r < 8
    ? { x: (c - 9.5) * CW, y: BASE + CH * (7 - r + 0.5), h: CH, out: 0.16 }
    : { x: (c - 10) * CW, y: BASE - 0.62 - (r - 8) * 1.42 - 0.28, h: 1.34, out: 1.26 };
};

/**
 * The house that is the periodic table: a touch on an element lights it, and says its name and where one meets it in life.
 * The words are in table.json and the colours in model/element_colours.json. `mesh` is the painted house.
 */
export function table({
  words,
  mesh,
  spot: [X, Y, Z, turn],
  time,
}: Table & { mesh: T.Mesh; time: { value: number } }) {
  const ray = new T.Raycaster(),
    group = new T.Group();
  group.position.set(X, Y, Z);
  group.rotation.y = turn;
  group.updateMatrixWorld(true);
  const back = group.matrixWorld.clone().invert();
  /** A light round one tile. */
  const light = () => {
    const u = { tint: { value: new T.Color() }, show: { value: 0 }, time, size: { value: new T.Vector2() } };
    const lit = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: u,
        vertexShader:
          "uniform vec2 size;varying vec2 q;void main(){q=position.xy*size;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*size,0.,1.);}",
        // A line of light round the tile, and its glow on the wall
        fragmentShader: `uniform vec3 tint;uniform float show,time;uniform vec2 size;varying vec2 q;void main(){vec2 half_=size*.5-.55,d=abs(q)-half_;float e=length(max(d,0.))+min(max(d.x,d.y),0.);
 float line=smoothstep(.05,.015,abs(e)),glow=exp(-abs(e)*(e>0.?6.5:9.))*.55,edge=smoothstep(.55,.30,e);gl_FragColor=vec4((mix(tint,vec3(1.),.55)*line+tint*glow*(.9+.1*sin(time*2.4)))*show*edge,1.);}`,
      }),
    );
    lit.visible = false;
    lit.renderOrder = 3;
    group.add(lit);
    const put = (z: number) => {
      const m = middle(z);
      lit.position.set(m.x, m.y, m.out);
      u.size.value.set(CW * 0.9 + 1.1, m.h * 0.9 + 1.1);
      u.tint.value.set(words[z - 1]?.[3] ?? "white").convertLinearToSRGB();
    };
    const step = (dt: number, want: number) => {
      u.show.value += (want - u.show.value) * (1 - Math.exp(-dt * 7));
      lit.visible = u.show.value > 0.01;
    };
    return { lit, put, step };
  };
  const { lit, put, step: fade } = light();
  /** Those that stay lit next to the chosen one. They are built with the place, because later that would stop the game. */
  const also = [light(), light()];
  let shines = 0;
  // Where one is while one climbs: the tile is only a little brighter, without a line round it. Two of them, so that the
  // light goes from one tile to the next. Chosen looks different: that is the line of light above.
  const heres = [0, 1].map(() => {
    const own = { tint: { value: new T.Color() }, show: { value: 0 }, size: { value: new T.Vector2() } };
    const m = new T.Mesh(
      lit.geometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: own,
        vertexShader:
          "uniform vec2 size;varying vec2 q;void main(){q=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*size,0.,1.);}",
        fragmentShader: `uniform vec3 tint;uniform float show;varying vec2 q;void main(){vec2 d=abs(q);float in_=smoothstep(1.,.93,max(d.x,d.y)),soft_=1.-.45*dot(q,q)*.5;gl_FragColor=vec4((tint*.34+vec3(.10,.09,.07))*in_*soft_*show,1.);}`,
      }),
    );
    m.visible = false;
    m.renderOrder = 2;
    group.add(m);
    return { m, own, z: 0 };
  });
  let here = 0;
  let on: number | null = null;
  let want = 0;
  // As long as somebody builds a molecule before it the wall is darker, and only some windows stay lit.
  const calmer = {
    quiet: { value: 0 },
    wins: { value: Array.from({ length: LIT }, () => new T.Vector4()) },
    into: { value: back },
  };
  const painted = mesh.material;
  if (painted instanceof T.ShaderMaterial) {
    Object.assign(painted.uniforms, calmer);
    painted.fragmentShader = painted.fragmentShader
      .replace(
        "void main(){",
        `uniform float quiet;uniform vec4 wins[${LIT}];uniform mat4 into;vec3 lit_(vec3 p){vec3 q=(into*vec4(p,1.)).xyz;float k=0.;for(int i=0;i<${LIT};i++){vec2 d=abs(q.xy-wins[i].xy)-wins[i].zw;k=max(k,1.-smoothstep(-.06,.02,max(d.x,d.y)));}return mix(vec3(1.),mix(p.y<4.?vec3(.34,.27,.33):vec3(.24,.25,.38),vec3(1.2),k),quiet);}void main(){`,
      )
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=texture2D(map,vU);t.rgb*=lit_(vP);");
  }
  const choose = (z: number | null): Told | null => {
    on = z;
    want = z ? 1 : 0;
    const word = z ? words[z - 1] : undefined;
    if (!z || !word) return null;
    const [symbol] = word;
    const [name, where] = wordsOf(symbol, word[1], word[2]);
    put(z);
    return { key: `element-${z}`, name: `${sentence(name)}, ${symbol}`, text: where };
  };
  return {
    group,
    choose,
    /** Somebody who climbs has this one before them, whose hips are there. Null: nobody does, or there is no element. */
    here(
      u: number,
      hips: number,
      climbs = true,
    ): { z: number; symbol: string; name: string; colour: string } | null {
      const near = (i: number, more: number) => {
        const m = middle(i);
        return Math.abs(u - m.x) <= CW / 2 + more && Math.abs(hips + CHEST - m.y) <= m.h / 2 + more;
      };
      let z = 0;
      if (climbs) {
        for (let i = 1; i <= 118 && !z; i++) if (near(i, 0)) z = i;
        // Over the edge between two rows the last one stays, so that nothing flickers.
        if (!z && here > 0 && near(here, OVER)) z = here;
      }
      if (z !== here) {
        here = z;
        // The one that is darker by now takes the new place.
        const free =
          heres.find((h) => h.z === z) ??
          heres.reduce((a, b) => (a.own.show.value <= b.own.show.value ? a : b));
        for (const h of heres) if (h !== free) h.z = -1;
        free.z = z;
        const word = words[z - 1];
        if (z && word) {
          const m = middle(z);
          free.m.position.set(m.x, m.y, m.out + 0.01);
          free.own.size.value.set(CW * 0.9, m.h * 0.9);
          free.own.tint.value.set(word[3]).convertLinearToSRGB();
        }
      }
      const word = words[z - 1];
      return z && word ? { z, symbol: word[0], name: word[1], colour: word[3] } : null;
    },
    /** `quiet`: how dark the wall is, from 0 to 1. `stay`: the signs of those that stay lit. */
    step(dt: number, quiet: number, stay: readonly string[] = []) {
      calmer.quiet.value = quiet;
      if (quiet > 0)
        for (const [i, w] of calmer.wins.value.entries()) {
          const z = words.findIndex(([symbol]) => symbol === stay[i]) + 1;
          const m = z ? middle(z) : { x: 0, y: -99, h: 0 };
          w.set(m.x, m.y, z ? CW / 2 : 0, m.h / 2);
        }
      fade(dt, want);
      // From afar one sees them only when they are brighter than a tile that was touched.
      for (const [i, a] of also.entries()) a.step(dt, i < shines ? 2.2 : 0);
      for (const h of heres) {
        const to = h.z > 0 && h.z === here ? 1 : 0;
        h.own.show.value += (to - h.own.show.value) * (1 - Math.exp(-dt * 6));
        h.m.visible = h.own.show.value > 0.01;
      }
    },
    /** These stay lit, by their signs. */
    shine(signs: readonly string[]) {
      const all = signs.map((s) => words.findIndex(([symbol]) => symbol === s) + 1).filter((z) => z > 0);
      shines = Math.min(also.length, all.length);
      for (const [i, a] of also.entries()) if (all[i]) a.put(all[i]);
    },
    /** The element at a point of the screen (from 0 to 1, from the left and from the top), when none of `rest` hides it. */
    tap(x: number, y: number, cam: T.Camera, rest: readonly T.Object3D[]): Told | null {
      ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), cam);
      const hit = ray.intersectObjects([mesh, ...rest], false)[0];
      if (!hit || hit.object !== mesh || hit.distance > 34) return choose(null);
      const p = hit.point.clone().applyMatrix4(back);
      if (p.z < -0.3) return choose(null);
      for (let z = 1; z <= 118; z++) {
        const m = middle(z);
        if (Math.abs(p.x - m.x) < CW / 2 && Math.abs(p.y - m.y) < m.h / 2) return choose(z);
      }
      return choose(null);
    },
    /** How much the eye should still rise, so that the chosen tile stands under its words and not behind them. */
    rise(cam: T.PerspectiveCamera): number {
      if (!on || !want) return 0;
      const p = lit.getWorldPosition(new T.Vector3()).project(cam);
      return Math.max(0, p.y * 0.5 - 0.02 + (cam.aspect < 1 ? 0 : 0.02));
    },
    near: (key: string) => key === `element-${on}`,
  };
}
