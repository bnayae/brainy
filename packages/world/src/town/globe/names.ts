import { dir } from "@brainy/language";
import * as T from "three";
import { lettering } from "../../street/marks";
import { place, R } from "./ball";
import { type Country, isIn, type LonLat, sizeOf } from "./earth";

/** The names come from here, in pixels of the page for a degree. From afar the map keeps them: one has to come and look. */
const FROM = 8;
/** From here also those that are wider than their country, and the smallest countries. */
const ALL = 17;
/** A country that is smaller than this, in pixels, would be covered by its own name. */
const SMALL = 40;
/** Their size in pixels of the page, and how high one stands with its shade. */
const TEXT = 16;
const HIGH = 30;
const SIGN = { back: "#0d0e16", text: "#ffffff", font: '"Rubik Variable", sans-serif' };
/** How many stay ready after they were seen. */
const KEEP = 48;
/** How often it is settled which ones are seen, in seconds. */
const OFTEN = 0.14;

type Box = [left: number, top: number, right: number, bottom: number];
export interface Wish {
  id: string;
  /** Where it stands on the page, how long and how wide its country is there, and how wide the name is. */
  x: number;
  y: number;
  long: number;
  room: number;
  wide: number;
  /** Where it may stand, the best first: there it can't be taken for the name of a neighbour. */
  sides: readonly Side[];
  /** It is seen already, on this side: it goes only when it has to. */
  kept?: Side;
}
/** On the middle of its country, under it or over it. */
export type Side = 0 | 1 | -1;
/** How far that is from the middle, in pixels. */
const aside = (side: Side, long: number) => side * (long > SMALL ? 22 : long / 2 + 12);
const meet = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/**
 * What the page puts over the globe: the words and the buttons above, the stick, the button and nearer and further. No name
 * stands there.
 */
export const taken = (w: number, h: number): Box[] => {
  const low = h < 480;
  return [
    low ? [0, 0, 130, 64] : [0, 0, w, 134],
    low ? [w - 76, 0, w, 64] : [0, 0, 0, 0],
    low ? [w / 2 - 170, 0, w / 2 + 170, 74] : [0, 0, 0, 0],
    [0, h - 156, 152, h],
    [w - 100, h - (low ? 212 : 246), w, h],
  ];
};
/**
 * Which names are seen and where they stand: the larger country first, and none on another or on the mark, whose middle is
 * given.
 */
export function arrange(
  wishes: readonly Wish[],
  [w, h]: [w: number, h: number],
  scale: number,
  [a, b]: [x: number, y: number],
): Map<string, Side> {
  const to = new Map<string, Side>();
  if (scale < FROM) return to;
  const full: Box[] = [...taken(w, h), [a - 14, b - 11, a + 14, b + 11]];
  const worth = (q: Wish) => q.long * (q.kept === undefined ? 1 : 1.4);
  for (const q of [...wishes].sort((a, b) => worth(b) - worth(a))) {
    if (scale < ALL && (q.room * 1.15 < q.wide || q.long < SMALL)) continue;
    const sides = [...q.sides];
    if (q.kept !== undefined && sides.includes(q.kept)) sides.unshift(q.kept);
    for (const side of sides) {
      const [x, y] = [q.x, q.y + aside(side, q.long)];
      const box: Box = [x - q.wide / 2, y - HIGH * 0.36, x + q.wide / 2, y + HIGH * 0.36];
      if (box[0] < 4 || box[2] > w - 4 || box[1] < 4 || box[3] > h - 4) continue;
      if (full.some((b) => meet(box, b))) continue;
      full.push(box);
      to.set(q.id, side);
      break;
    }
  }
  return to;
}

const vertexShader =
  "uniform vec3 at;uniform vec2 size,px;uniform float off;varying vec2 q;void main(){q=uv;vec4 p=projectionMatrix*viewMatrix*modelMatrix*vec4(at,1.);p.xy+=(position.xy*px+vec2(0.,-off))*2./size*p.w;gl_Position=p;}";
const fragmentShader =
  "uniform sampler2D map;uniform float much;varying vec2 q;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*much);}";

interface Name {
  mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  map: T.Texture;
  much: number;
  side: Side;
  long: number;
}
/** What the names need to know of how one looks at the globe. */
export interface Seen {
  scale: number;
  at: LonLat;
  page(at: LonLat): { x: number; y: number; seen: boolean };
  land(x: number, y: number): LonLat | null;
}

/** The names of the countries on the map, for whoever has come near. They are always as large as other text. */
export class Names {
  readonly group = new T.Group();
  readonly #earth: readonly { country: Country; up: T.Vector3; long: number }[];
  readonly #plane = new T.PlaneGeometry(1, 1);
  readonly #size = { value: new T.Vector2(1, 1) };
  readonly #all = new Map<string, Name>();
  readonly #wide = new Map<string, number>();
  readonly #pen: CanvasRenderingContext2D;
  #shown = new Map<string, Side>();
  #waits = 0;

  constructor(earth: readonly Country[]) {
    this.#earth = earth.map((country) => ({ country, up: place(country.says), long: sizeOf(country) }));
    this.#pen = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
  }
  /** One to build the program with, before anyone comes near. */
  first(): T.Object3D {
    return this.#name(this.#earth[0]?.country as Country).mesh;
  }
  #width(name: string): number {
    let wide = this.#wide.get(name);
    if (wide === undefined) {
      this.#pen.font = `700 ${TEXT}px ${SIGN.font}`;
      wide = this.#pen.measureText(name).width + 10;
      this.#wide.set(name, wide);
    }
    return wide;
  }
  #name(country: Country): Name {
    const old = this.#all.get(country.id);
    if (old) {
      // The last one seen is the last one to go.
      this.#all.delete(country.id);
      this.#all.set(country.id, old);
      return old;
    }
    const canvas = document.createElement("canvas");
    const [w, h] = [Math.ceil(this.#width(country.name)) + 22, HIGH];
    canvas.width = w * 3;
    canvas.height = h * 3;
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    c.direction = dir;
    lettering(c, country.name, [(w * 3) / 2, (h * 3) / 2, w * 3, h * 3], TEXT * 3, SIGN, 700, 0.4);
    const map = new T.Texture(canvas);
    map.minFilter = T.LinearFilter;
    map.generateMipmaps = false;
    map.needsUpdate = true;
    const mesh = new T.Mesh(
      this.#plane,
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          map: { value: map },
          at: { value: place(country.says).multiplyScalar(R) },
          size: this.#size,
          px: { value: new T.Vector2(w, h) },
          off: { value: 0 },
          much: { value: 0 },
        },
        vertexShader,
        fragmentShader,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    const made: Name = { mesh, map, much: 0, side: 0, long: sizeOf(country) };
    this.#all.set(country.id, made);
    return made;
  }
  /** `out`: from the middle of the turned globe to the eye. `on`: there are names now. */
  step(dt: number, gaze: Seen, [w, h]: [w: number, h: number], out: T.Vector3, on: boolean, calm: boolean) {
    this.#size.value.set(w, h);
    this.#waits -= dt;
    if (this.#waits <= 0) {
      this.#waits = OFTEN;
      const wishes: Wish[] = [];
      if (on && gaze.scale >= FROM)
        for (const { country, up, long } of this.#earth) {
          if (up.dot(out) < 0.5) continue;
          const { x, y, seen } = gaze.page(country.says);
          if (!seen || x < 0 || y < 0 || x > w || y > h) continue;
          const wide = this.#width(country.name);
          const [west, east] = country.box;
          const room = (east - west) * Math.cos(country.says[1] * T.MathUtils.DEG2RAD) * gaze.scale;
          const kept = this.#shown.get(country.id);
          const size = long * gaze.scale;
          const small = size < SMALL;
          const sides = (small ? ([1, -1, 0] as const) : ([0, 1, -1] as const)).filter((side) => {
            // A long name would cover the neighbours of a country that is so much smaller. A touch tells it.
            if (!side) return wide < room * 3 && size > SMALL * 0.6;
            const under = gaze.land(x, y + aside(side, size));
            const there = under && this.#earth.find((e) => isIn(e.country, under))?.country;
            if (there || !small) return there === country && !small;
            // Beside an island it stands on the water, and not on the lands around it.
            return [-0.4, 0.4].every((end) => {
              const at = gaze.land(x + end * wide, y + aside(side, size));
              return !at || !this.#earth.some((e) => isIn(e.country, at));
            });
          });
          wishes.push({ id: country.id, x, y, long: size, room, wide, sides, kept });
        }
      const mark = gaze.page(gaze.at);
      this.#shown = arrange(wishes, [w, h], gaze.scale, [mark.x, mark.y]);
    }
    // One new name in a picture is enough to paint.
    for (const [id, side] of this.#shown) {
      if (this.#all.has(id)) {
        const name = this.#all.get(id) as Name;
        // It goes to another side only while nobody sees it.
        if (name.much === 0) name.side = side;
        continue;
      }
      const country = this.#earth.find((e) => e.country.id === id)?.country;
      if (!country) continue;
      this.#name(country).side = side;
      break;
    }
    // Far off they would run into each other, so on the way back they are gone before that.
    const near = T.MathUtils.smoothstep(gaze.scale, FROM * 0.75, FROM * 0.95);
    for (const [id, name] of this.#all) {
      const stays = this.#shown.get(id) === name.side;
      name.much = T.MathUtils.clamp(name.much + (stays ? dt : -dt) / (calm ? 1e-3 : 0.2), 0, 1);
      const { much, off } = name.mesh.material.uniforms;
      if (much) much.value = name.much * near;
      if (off) off.value = aside(name.side, name.long * gaze.scale);
      if (name.much > 0) this.group.add(name.mesh);
      else name.mesh.removeFromParent();
    }
    for (const [id, name] of this.#all) {
      if (this.#all.size <= KEEP) break;
      if (name.much === 0 && !this.#shown.has(id)) this.#drop(id, name);
    }
  }
  #drop(id: string, { mesh, map }: Name) {
    mesh.removeFromParent();
    mesh.material.dispose();
    map.dispose();
    this.#all.delete(id);
  }
  dispose() {
    for (const [id, name] of this.#all) this.#drop(id, name);
    this.#plane.dispose();
  }
}
