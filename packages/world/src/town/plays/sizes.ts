import * as T from "three";
import { Pictures } from "../../street/place/place";
import { type Country, type LonLat, loadEarth, towards } from "../globe/earth";
import { upOf } from "../globe/size";
import type { Shot, Stage } from "../live";
import { Around } from "./around";
import { Mark } from "./choices";
import { Craft, INK } from "./craft";
import type { Orbit } from "./orbit";

/** The map stands at the side of the way, and looks to it. */
const GROUND = [11.1, 13.3, -Math.PI / 2] as const;
const files = {
  map: new URL("../../../assets/town/globe/map.avif", import.meta.url).href,
  lands: new URL("../../../assets/town/globe/lands.bin", import.meta.url).href,
};
/** So many degrees are seen from side to side, and from here to there from south to north, as high as they lie. */
const SPAN = 240;
const LOW = upOf(-45);
const TALL = upOf(83.7) - LOW;
const WIDE = 6.1;
const DEGREE = WIDE / SPAN;
const HIGH = TALL * DEGREE;
/** It leans back a little, as a painter's board does, and its lower edge is so high. */
const LEANS = (13 * Math.PI) / 180;
const UP = 0.55;
/** How far before it the circles lie. */
const NEAR = 2.9;
/** A tile is as large as this at the equator, in degrees. */
const TILE = 18;
const ROOM = 0.14;
/** One real tile lies at the equator, so far to the right of the middle of the map. */
const REAL = -62;

export interface SizesLook {
  /** What is asked now. With something else nothing comes from where it was before. */
  asked: string;
  /** The longitude in the middle of the map. */
  mid: number;
  /** The map is shown as the peel of a globe, in strips. */
  peeled: boolean;
  /** Countries that are lit, and where each lies now: where it is, or with its middle somewhere else. */
  lands: readonly { ids: readonly string[]; color: string; at: LonLat | null }[];
  /** Latitudes that are drawn over the whole map. */
  lats: readonly number[];
  /**
   * Tiles: so many of them to the right and up, at a latitude where each is stretched `times` as wide and as high. `cut`: one
   * sees how many real ones go into them. `full`: so many of those are painted. `down`: they lie at the equator, as they are.
   */
  tiles: {
    wide: number;
    high: number;
    lat: number;
    times: number;
    cut: boolean;
    full: number;
    down: boolean;
  } | null;
  /** From one city to another: both ways, and the one that was chosen. */
  way: { from: LonLat; to: LonLat; told: boolean } | null;
  says: readonly { text: string; at: LonLat; up?: number }[];
}
const LANDS = 2;
const SAYS = 5;

/** What everything that lies on the map shares: from a point of the globe to a point of the map. */
const PUT = `uniform mat3 turn;uniform vec3 home;uniform float lift;
vec2 put(vec3 p){vec3 q=turn*p;float lon=degrees(atan(q.x,q.z)),lat=clamp(asin(clamp(q.y,-1.,1.)),-1.3,1.46);
lon=home.x+mod(lon-home.x+180.,360.)-180.;
return vec2((lon-home.y)*${DEGREE.toFixed(6)},(degrees(log(tan(.785398+lat*.5)))-(${LOW.toFixed(3)}))*${DEGREE.toFixed(6)});}`;

/** One country, or many of them together, cut out of the map, so that it can be pushed to another place on the globe. */
class Piece {
  readonly group = new T.Group();
  readonly #turn = { value: new T.Matrix3() };
  /** The longitude in its middle, and the one in the middle of the map. */
  readonly #home = { value: new T.Vector3() };
  readonly #still = { turn: { value: new T.Matrix3() }, home: { value: new T.Vector3() } };
  readonly #hue = { value: new T.Color() };
  readonly #shapes: T.BufferGeometry[] = [];
  readonly #paints: T.Material[] = [];
  readonly #left: T.Mesh[] = [];
  readonly middle: LonLat;
  #now: LonLat;
  #to: LonLat;

  constructor(stage: Stage, map: T.Texture, countries: readonly Country[], color: string) {
    const first = [...countries].sort((a, b) => wide(b) - wide(a))[0] as Country;
    // With many of them together it is the middle of all.
    const box = countries.reduce(
      (b, c) => [
        Math.min(b[0] ?? 0, c.box[0]),
        Math.max(b[1] ?? 0, c.box[1]),
        Math.min(b[2] ?? 0, c.box[2]),
        Math.max(b[3] ?? 0, c.box[3]),
      ],
      [...first.box],
    ) as Country["box"];
    this.middle = countries.length > 1 ? [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2] : first.at;
    this.#now = this.#to = this.middle;
    this.#still.turn.value.identity();
    this.#hue.value.set(color).convertLinearToSRGB();
    const fill = this.#fill(countries);
    const edge = this.#edge(countries);
    this.#shapes.push(fill, edge);
    const paint = (own: boolean, line: boolean) => {
      const m = stage.scene.painted(map);
      const at = own ? { turn: this.#turn, home: this.#home } : this.#still;
      Object.assign(m.uniforms, at, { hue: this.#hue, lift: { value: own ? 0.045 : 0.02 } });
      const thick = own ? 0.024 : 0.014;
      m.vertexShader = m.vertexShader
        .replace("void main(){", `${line ? "attribute vec4 next;varying float vL;" : ""}${PUT}void main(){`)
        .replace(
          "vec4(position,1.)",
          line
            ? `vec4(a+vec2(-d.y,d.x)*next.w*${thick.toFixed(3)},lift+.004,1.)`
            : "vec4(put(position),lift,1.)",
        );
      if (line)
        m.vertexShader = m.vertexShader.replace(
          "vec4 w=",
          "vL=shade;vec2 a=put(position),d=put(next.xyz)-a;d=d/max(length(d),1e-5);vec4 w=",
        );
      m.fragmentShader = m.fragmentShader.replace(
        "vec4 t=texture2D(map,vU);",
        line
          ? own
            ? "vec4 t=vec4(1.,.98,.92,1.);"
            : "if(fract(vL*26.)>.58)discard;vec4 t=vec4(1.,.98,.92,1.);"
          : own
            ? "vec4 t=vec4(mix(texture2D(map,vU).rgb,hue,.62)*1.12,1.);"
            : "vec4 t=vec4(mix(texture2D(map,vU).rgb,vec3(.07,.12,.24),.72),1.);",
      );
      m.fragmentShader = m.fragmentShader
        .replace("void main(){", `uniform vec3 hue;${line ? "varying float vL;" : ""}void main(){`)
        .replace(",vS)", ",1.)");
      m.side = T.DoubleSide;
      this.#paints.push(m);
      return m;
    };
    for (const own of [false, true])
      for (const line of [false, true]) {
        const mesh = new T.Mesh(line ? edge : fill, paint(own, line));
        mesh.frustumCulled = false;
        mesh.renderOrder = (own ? 2 : 0) + (line ? 1 : 0);
        if (!own) this.#left.push(mesh);
        this.group.add(mesh);
      }
  }
  #fill(countries: readonly Country[]) {
    const [xyz, uv, index]: [number[], number[], number[]] = [[], [], []];
    for (const { rings } of countries)
      for (const ring of rings) {
        const points = ring.map(([a, b]) => new T.Vector2(a, b));
        const from = xyz.length / 3;
        for (const [a, b] of ring) {
          xyz.push(...towards([a, b]));
          uv.push(a / 360 + 0.5, b / 180 + 0.5);
        }
        for (const face of T.ShapeUtils.triangulateShape(points, []))
          index.push(...face.map((i) => from + i));
      }
    return shaped(xyz, uv, index);
  }
  /** A line around all of it. Where two of them meet there is none. */
  #edge(countries: readonly Country[]) {
    const all = new Map<string, readonly [LonLat, LonLat] | null>();
    const key = ([a, b]: LonLat) => `${Math.round(a * 50)},${Math.round(b * 50)}`;
    for (const { rings } of countries)
      for (const ring of rings) {
        if (ring.length < 12) continue;
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length] as LonLat;
          const both = [key(a), key(b)].sort().join();
          all.set(both, all.has(both) ? null : [a, b]);
        });
      }
    const [xyz, next, far, index]: [number[], number[], number[], number[]] = [[], [], [], []];
    let long = 0;
    for (const pair of all.values()) {
      if (!pair) continue;
      const [a, b] = pair.map(towards) as [[number, number, number], [number, number, number]];
      const from = xyz.length / 3;
      const to = long + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      // From its other end a line looks the other way, so its sides are the other way round there.
      xyz.push(...a, ...a, ...b, ...b);
      next.push(...b, 1, ...b, -1, ...a, -1, ...a, 1);
      far.push(long, long, to, to);
      index.push(from, from + 1, from + 2, from + 1, from + 3, from + 2);
      long = to;
    }
    const g = shaped(xyz, xyz.slice(0, (xyz.length / 3) * 2), index, far);
    g.setAttribute("next", new T.Float32BufferAttribute(next, 4));
    return g;
  }
  /** `once`: it is there at once. */
  go(to: LonLat | null, mid: number, once: boolean) {
    this.#to = to ?? this.middle;
    if (once) this.#now = this.#to;
    this.#mid = mid;
  }
  #mid = 0;
  /** `much`: how fast it goes, from 0 to 1. */
  step(dt: number, calm: boolean) {
    const [a, b] = this.#now;
    const [p, q] = this.#to;
    const far = Math.hypot(p - a, q - b);
    const k = calm || far < 0.02 ? 1 : Math.min(1, (dt * Math.max(14, Math.min(46, far * 2.6))) / far);
    this.#now = [a + (p - a) * k, b + (q - b) * k];
    const [x, y] = this.#now;
    this.#home.value.set(x, this.#mid, 0);
    this.#still.home.value.set(this.middle[0], this.#mid, 0);
    this.#turn.value.setFromMatrix4(based(x, y).multiply(based(...this.middle).transpose()));
    const away = Math.hypot(x - this.middle[0], y - this.middle[1]) > 0.5;
    for (const m of this.#left) m.visible = away;
  }
  /** Where its middle is now. */
  get at(): LonLat {
    return this.#now;
  }
  dispose() {
    for (const d of [...this.#shapes, ...this.#paints]) d.dispose();
  }
}
const wide = (c: Country) => (c.box[1] - c.box[0]) * (c.box[3] - c.box[2]);
/** East, north and up, at a place of the globe. */
function based(lon: number, lat: number) {
  const up = new T.Vector3(...towards([lon, lat]));
  const a = (lon * Math.PI) / 180;
  const east = new T.Vector3(Math.cos(a), 0, -Math.sin(a));
  return new T.Matrix4().makeBasis(east, new T.Vector3().crossVectors(up, east), up);
}
function shaped(xyz: number[], uv: number[], index: number[], shade?: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("shade", new T.Float32BufferAttribute(shade ?? new Array(xyz.length / 3).fill(1), 1));
  g.setIndex(index);
  return g;
}

/** A flat map as on the wall of a class. Whatever is pushed over it is stretched as the map does it. */
export class SizesMap {
  readonly craft: Craft;
  /** A balcony over the earth, where one sees how large each land really is. */
  readonly around: Around<Orbit>;
  /** How large the map stands there, so that one sees the earth behind it. */
  #large = 1;
  readonly #stage: Stage;
  readonly #off = new AbortController();
  readonly #board = new T.Group();
  readonly #u = {
    map: { value: null as T.Texture | null },
    mid: { value: 0 },
    peel: { value: 0 },
    lats: { value: new T.Vector3(99, 99, 99) },
    shade: { value: 0 },
  };
  readonly #sheet: T.Mesh;
  readonly #tile: T.Mesh;
  readonly #one: T.Mesh;
  readonly #tiled = {
    many: { value: new T.Vector2(1, 1) },
    times: { value: 1 },
    cut: { value: 0 },
    full: { value: 0 },
    real: { value: 0 },
  };
  readonly #says: Mark[];
  #map: T.Texture | null = null;
  #earth: readonly Country[] = [];
  #pieces: { key: string; piece: Piece }[] = [];
  #ways: { key: string; group: T.Group; shapes: T.BufferGeometry[] } | null = null;
  readonly #inks: Record<"straight" | "round" | "edge", T.Material>;
  #look: SizesLook | null = null;
  #there = 0;
  /** How high the tiles are, from the equator to their latitude. */
  #high = 1;
  readonly #calm: boolean;

  constructor(stage: Stage) {
    this.#stage = stage;
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    this.around = new Around(stage, GROUND, () => import("./orbit").then((m) => m.Orbit));
    this.#board.position.set(0, UP, 0);
    this.#board.rotation.x = -LEANS;
    craft.group.add(this.#board);
    const paint = craft.own(stage.scene.painted(undefined));
    Object.assign(paint.uniforms, this.#u);
    paint.fragmentShader = paint.fragmentShader
      .replace("void main(){", `${CHART}void main(){`)
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=vec4(chart(vU),1.);");
    const shape = new T.PlaneGeometry(WIDE + ROOM * 2, HIGH + ROOM * 2);
    const uv = shape.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        0.5 + (uv.getX(i) - 0.5) * (1 + (ROOM * 2) / WIDE),
        0.5 + (uv.getY(i) - 0.5) * (1 + (ROOM * 2) / HIGH),
      );
    this.#sheet = craft.mesh(shape, paint);
    this.#sheet.position.set(0, HIGH / 2, 0);
    this.#sheet.visible = false;
    this.#board.add(this.#sheet);
    this.#stand();

    const tiles = (own: boolean) => {
      const m = craft.own(stage.scene.painted(undefined));
      if (own) Object.assign(m.uniforms, this.#tiled);
      else
        Object.assign(m.uniforms, {
          many: { value: new T.Vector2(1, 1) },
          times: { value: 1 },
          cut: { value: 0 },
          full: { value: 1 },
          real: { value: 1 },
        });
      m.fragmentShader = m.fragmentShader
        .replace("void main(){", `${TILED}void main(){`)
        .replace("vec4 t=texture2D(map,vU);", "vec4 t=vec4(tiled(vU),1.);");
      const mesh = craft.mesh(new T.PlaneGeometry(1, 1), m);
      mesh.visible = false;
      this.#board.add(mesh);
      return mesh;
    };
    this.#tile = tiles(true);
    this.#one = tiles(false);
    const line = (color: string) => craft.plain(color, 1, { side: T.DoubleSide });
    this.#inks = { straight: line("#fffaf0"), round: line("#ffc84a"), edge: line(INK) };

    this.#says = Array.from({ length: SAYS }, () => new Mark("", [0, 0, 0], 0.66));
    for (const { mesh } of this.#says) {
      for (const w of [mesh.material].flat()) w.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
    void this.#load();
  }
  /** The wood that it stands on. */
  #stand() {
    const { craft } = this;
    const wood = craft.painted(64, 256, (c, w, h) => {
      c.fillStyle = "#8a5a38";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgb(60 34 22 / 0.45)";
      c.lineWidth = 2;
      for (let i = 0; i < 9; i++) {
        c.beginPath();
        c.moveTo(i * 8 + 2, 0);
        c.bezierCurveTo(i * 8 - 4, h * 0.3, i * 8 + 9, h * 0.6, i * 8 + 1, h);
        c.stroke();
      }
    });
    const back = craft.mesh(new T.BoxGeometry(WIDE + ROOM * 2, HIGH + ROOM * 2, 0.1), wood);
    back.position.set(0, HIGH / 2, -0.06);
    this.#board.add(back);
    for (const x of [-1, 1]) {
      const leg = craft.mesh(new T.BoxGeometry(0.17, UP + HIGH * 0.8, 0.14), wood);
      leg.position.set(x * WIDE * 0.34, (HIGH * 0.8 - UP) / 2 - 0.1, -0.16);
      this.#board.add(leg);
      // And one that holds it from behind.
      const prop = craft.add(
        craft.mesh(new T.BoxGeometry(0.13, 3.5, 0.13), wood),
        x * WIDE * 0.34,
        1.62,
        -1.25,
      );
      prop.rotation.x = 0.36;
    }
    craft.solid(0, -0.9, WIDE + 0.3, 2.3);
  }
  async #load() {
    const pictures = new Pictures(this.#off.signal);
    try {
      const [earth, map] = await Promise.all([
        loadEarth(files.lands, this.#off.signal),
        pictures.get(files.map, 2048, undefined, T.NoColorSpace),
      ]);
      if (this.#off.signal.aborted) return map.dispose();
      map.wrapS = T.RepeatWrapping;
      map.anisotropy = 8;
      this.#map = this.#u.map.value = this.craft.own(map);
      this.#earth = earth.countries;
      this.#sheet.visible = true;
      if (this.#look) this.show(this.#look);
    } catch {
      // Without the map the street is as it was, and it comes the next time.
    }
  }
  /** The countries came, so their shapes can be drawn. */
  get ready() {
    return this.#earth.length > 0;
  }
  /** Draws the shape of a country into a circle, as it is on the globe. */
  shape(ids: readonly string[]): (c: CanvasRenderingContext2D, size: number) => void {
    const all = this.#earth.filter((c) => ids.includes(c.id));
    const rings = all.flatMap((c) => c.rings);
    const lats = rings.flatMap((r) => r.map(([, b]) => b));
    const k = Math.cos(((lats.reduce((a, b) => a + b, 0) / Math.max(1, lats.length)) * Math.PI) / 180);
    const at = rings.map((r) => r.map(([a, b]) => [a * k, -b] as const));
    const ends = (i: 0 | 1) => {
      let [least, most] = [1e9, -1e9];
      for (const r of at) for (const p of r) [least, most] = [Math.min(least, p[i]), Math.max(most, p[i])];
      return [least, most] as const;
    };
    const [[x0, x1], [y0, y1]] = [ends(0), ends(1)];
    return (c, size) => {
      const s = (size * 0.56) / Math.max(x1 - x0, y1 - y0, 1e-3);
      c.fillStyle = "#fffaf0";
      c.beginPath();
      for (const r of at) {
        r.forEach(([x, y], i) => {
          c[i ? "lineTo" : "moveTo"](
            size / 2 + (x - (x0 + x1) / 2) * s,
            size * 0.55 + (y - (y0 + y1) / 2) * s,
          );
        });
        c.closePath();
      }
      c.fill();
    };
  }
  /** A place on the map, in the street. */
  #on([lon, lat]: LonLat, mid: number, up = 0): [x: number, y: number, z: number] {
    const k = this.#large;
    const y = (Math.min(HIGH, Math.max(0, (upOf(lat) - LOW) * DEGREE)) + up) * k;
    return this.craft.out([
      (lon - mid) * DEGREE * k,
      UP + y * Math.cos(LEANS) + 0.12 * Math.sin(LEANS),
      -y * Math.sin(LEANS) + 0.12 * Math.cos(LEANS),
    ]);
  }
  show(look: SizesLook) {
    const before = this.#look;
    this.#look = look;
    const { mid, lats } = look;
    if (!this.#map) return;
    const keys = look.lands.slice(0, LANDS).map((l) => `${l.ids.join()} ${l.color}`);
    this.#pieces = this.#pieces.filter((p) => {
      if (keys.includes(p.key)) return true;
      this.#board.remove(p.piece.group);
      p.piece.dispose();
      return false;
    });
    look.lands.slice(0, LANDS).forEach((land, i) => {
      const key = keys[i] as string;
      let one = this.#pieces.find((p) => p.key === key);
      if (!one) {
        const countries = this.#earth.filter((c) => land.ids.includes(c.id));
        if (!countries.length) return;
        one = { key, piece: new Piece(this.#stage, this.#map as T.Texture, countries, land.color) };
        this.#board.add(one.piece.group);
        this.#pieces.push(one);
      }
      one.piece.go(land.at, mid, before?.asked !== look.asked);
      // What is pushed lies over what stays.
      one.piece.group.position.z = land.at ? 0.05 : 0;
      for (const m of one.piece.group.children) m.renderOrder = (m.renderOrder % 10) + (land.at ? 10 : 0);
    });
    this.#u.lats.value.fromArray([lats[0] ?? 99, lats[1] ?? 99, lats[2] ?? 99]);
    if (before?.tiles?.lat !== look.tiles?.lat) this.#high = 1;
    const { tiles } = look;
    this.#tile.visible = this.#one.visible = !!tiles;
    if (tiles) {
      this.#tiled.many.value.set(tiles.wide, tiles.high);
      this.#tiled.times.value = tiles.times;
      this.#tiled.full.value = tiles.full;
    }
    this.#draw(look);
    this.#says.forEach((m, i) => void m.write(look.says[i]?.text ?? ""));
    this.#put();
  }
  /** Each word at its place, also while the map gets smaller. */
  #put() {
    const look = this.#look;
    if (!look) return;
    for (const [i, m] of this.#says.entries()) {
      const one = look.says[i];
      if (one) m.move(this.#on(one.at, look.mid, one.up));
    }
  }
  /** Both ways between two cities, as they are on this map. */
  #draw({ way, mid }: SizesLook) {
    const key = JSON.stringify([way && [way.from, way.to, way.told], mid]);
    if (this.#ways?.key === key) return;
    if (this.#ways) {
      this.#board.remove(this.#ways.group);
      for (const s of this.#ways.shapes) s.dispose();
      this.#ways = null;
    }
    if (!way) return;
    const group = new T.Group();
    const shapes: T.BufferGeometry[] = [];
    const on = ([lon, lat]: LonLat) => [(lon - mid) * DEGREE, (upOf(lat) - LOW) * DEGREE] as const;
    const line = (
      points: readonly (readonly [number, number])[],
      ink: T.Material,
      thick: number,
      z: number,
      gaps = 0,
    ) => {
      const g = ribbon(points, thick, gaps);
      shapes.push(g);
      const mesh = new T.Mesh(g, ink);
      mesh.position.z = z;
      mesh.renderOrder = 4 + z * 10;
      group.add(mesh);
    };
    const [a, b] = [on(way.from), on(way.to)];
    const straight = Array.from({ length: 41 }, (_, i) => mix2(a, b, i / 40));
    const round = between(way.from, way.to, 60).map(on);
    line(straight, this.#inks.edge, 0.085, 0.03, 0.16);
    line(straight, this.#inks.straight, 0.05, 0.035, 0.16);
    line(round, this.#inks.edge, way.told ? 0.12 : 0.085, 0.04);
    line(round, this.#inks.round, way.told ? 0.08 : 0.05, 0.045);
    for (const [x, y] of [a, b])
      for (const [r, ink, z] of [
        [0.11, this.#inks.edge, 0.05],
        [0.075, this.#inks.straight, 0.055],
      ] as const) {
        const g = new T.CircleGeometry(r, 20);
        shapes.push(g);
        const dot = new T.Mesh(g, ink);
        dot.position.set(x, y, z);
        dot.renderOrder = 6;
        group.add(dot);
      }
    this.#board.add(group);
    this.#ways = { key, group, shapes };
  }
  /** `me`: where the player is, at it or not. */
  step(dt: number, cam: T.Camera, on: boolean, me?: readonly [x: number, z: number]) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    const orbit = this.around.now;
    if (look && orbit) {
      // The earth shows the land that is asked about, as it is.
      const land = this.#pieces.at(-1)?.piece.middle;
      orbit.at = land ? [land[0], Math.max(-20, Math.min(48, land[1] * 0.7))] : [look.mid, 28];
    }
    this.around.step(dt, on, cam as T.PerspectiveCamera, me);
    const large = 1 - 0.2 * this.around.share;
    if (large !== this.#large) {
      this.#large = large;
      this.#board.scale.setScalar(large);
      this.#put();
    }
    const k = (fast: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * fast));
    this.#u.mid.value = look?.mid ?? 0;
    this.#u.peel.value += ((look?.peeled ? 1 : 0) - this.#u.peel.value) * k(look?.peeled ? 2.6 : 1.5);
    const whole = this.#u.peel.value < 0.04;
    for (const { piece } of this.#pieces) {
      piece.step(dt, this.#calm);
      piece.group.visible = whole;
    }
    const t = look?.tiles;
    if (t) {
      // They come down to the equator, and get smaller on the way just as the map says it.
      this.#high += ((t.down ? 0 : 1) - this.#high) * k(2.6);
      const lat = t.lat * this.#high;
      const size = (TILE * DEGREE) / Math.cos((lat * Math.PI) / 180);
      const exact = 1 + (t.times * Math.cos((t.lat * Math.PI) / 180) - 1) * this.#high;
      const low = (0 - LOW) * DEGREE;
      const [w, h] = [t.wide * size * exact, t.high * size * exact];
      const one = TILE * DEGREE;
      this.#tile.scale.set(w, h, 1);
      this.#tile.position.set(0.5, Math.max((upOf(lat) - LOW) * DEGREE, low), 0.03);
      this.#one.scale.set(one, one, 1);
      this.#one.position.set(REAL * DEGREE, low, 0.03);
      this.#tiled.real.value = t.down ? 1 - this.#high : 0;
      this.#tiled.cut.value += ((t.cut ? 1 : 0) - this.#tiled.cut.value) * k(7);
    }
    this.#there += ((on ? 1 : 0) - this.#there) * k(on ? 2.5 : 7);
    const eye = cam as T.PerspectiveCamera;
    for (const [i, m] of this.#says.entries()) m.step(look?.says[i] && whole ? this.#there : 0, eye);
  }
  /** Before the map, so far to the right of its middle. */
  spot(x: number): [x: number, z: number] {
    return this.craft.spot(x, NEAR);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 6.1, 14.6], [0, 2.3, 0], 62)
      : this.craft.shot([0, 6.4, 13.4], [0, 2.05, 0.5], 46);
  }
  dispose() {
    this.#off.abort();
    this.around.dispose();
    for (const { piece } of this.#pieces) piece.dispose();
    for (const s of this.#ways?.shapes ?? []) s.dispose();
    for (const m of this.#says) m.dispose();
    this.craft.dispose();
  }
}
/** The circle that calls one in. */
export const SIZES = { ground: GROUND, line: NEAR, real: REAL } as const;

const mix2 = (a: readonly [number, number], b: readonly [number, number], k: number) =>
  [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] as const;
/** The shortest way on the globe, in so many steps. */
function between(from: LonLat, to: LonLat, steps: number): LonLat[] {
  const [a, b] = [new T.Vector3(...towards(from)), new T.Vector3(...towards(to))];
  const all = a.angleTo(b);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const k = (i / steps) * all;
    const p = a
      .clone()
      .multiplyScalar(Math.sin(all - k))
      .addScaledVector(b, Math.sin(k))
      .normalize();
    const lon = (Math.atan2(p.x, p.z) * 180) / Math.PI;
    return [lon + Math.round((from[0] - lon) / 360) * 360, (Math.asin(p.y) * 180) / Math.PI] as LonLat;
  }).map((p, _i, l) => {
    // Never torn at the end of the map.
    const near = l[0]?.[0] ?? 0;
    return Math.abs(p[0] - near) > 180 ? ([p[0] + Math.sign(near - p[0]) * 360, p[1]] as LonLat) : p;
  });
}
/** A line with a width. `gaps`: broken, and so long is each bit with the gap after it. */
function ribbon(points: readonly (readonly [number, number])[], thick: number, gaps: number) {
  const xyz: number[] = [];
  const index: number[] = [];
  let long = 0;
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)] ?? p;
    const b = points[Math.min(points.length - 1, i + 1)] ?? p;
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [x, y] = [(-(b[1] - a[1]) / d) * (thick / 2), ((b[0] - a[0]) / d) * (thick / 2)];
    xyz.push(p[0] + x, p[1] + y, 0, p[0] - x, p[1] - y, 0);
    const next = points[i + 1];
    if (!next) return;
    long += Math.hypot(next[0] - p[0], next[1] - p[1]);
    if (!gaps || (long / gaps) % 1 < 0.62)
      index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(index);
  return g;
}
/** The painted earth, stretched to the north and the south as sailors draw it, or as the peel of a globe. */
const CHART = `uniform float mid,peel,shade;uniform vec3 lats;
float bar(float a,float w){float d=abs(a),f=fwidth(a)*.7;return 1.-smoothstep(w-f,w+f,d);}
vec3 chart(vec2 u){
vec2 e=min(u,1.-u)*vec2(${WIDE.toFixed(2)},${HIGH.toFixed(3)});float edge=min(e.x,e.y);
float x=(u.x-.5)*${SPAN}.,v=${LOW.toFixed(2)}+u.y*${TALL.toFixed(2)};
float far=degrees(atan(sinh(radians(v)))),lat=mix(far,(u.y-.5)*198.,peel);
float mine=(floor(x/30.)+.5)*30.,w=mix(1.,max(cos(radians(clamp(lat,-90.,90.))),0.),peel),in_=(x-mine)/max(w,.001);
float lon=mid+mine+in_;
vec3 c=texture2D(map,vec2(lon/360.+.5,lat/180.+.5)).rgb;
float q=mod(lon+15.,30.)-15.,r=mod(lat+15.,30.)-15.;
c=mix(c,vec3(1.),bar(q,.22)*.16+bar(r,.2)*.16);
c=mix(c,vec3(1.,.66,.2),bar(lat,.42)*.85);
for(int i=0;i<3;i++){float l=i==0?lats.x:i==1?lats.y:lats.z;c=mix(c,vec3(1.,.97,.9),bar(lat-l,.4)*.75);}
vec3 paper=vec3(.93,.87,.74)*(.97+.03*sin(u.x*61.+sin(u.y*37.)*2.));
float out_=step(15.,abs(in_))+step(90.,abs(lat)),rim=smoothstep(14.,15.,abs(in_)*1.)*peel;
c=mix(c,c*.72,rim*.6);
c=mix(c,paper,min(1.,out_)*step(.01,peel));
vec3 wood=mix(vec3(.42,.26,.16),vec3(.58,.38,.23),.5+.5*sin(u.x*90.+sin(u.y*40.)*2.));
c=mix(c,vec3(.95,.9,.78),1.-smoothstep(.04,.05,edge));
c=mix(c,vec3(.2,.13,.18),1.-smoothstep(.014,.022,edge));
return edge<0.?mix(wood,vec3(.2,.13,.18),1.-smoothstep(-${ROOM.toFixed(2)},-${(ROOM - 0.02).toFixed(2)},edge)):c;}`;

/** Tiles of stone that lie together. Once they are cut one sees how many real ones go into each of them. */
const TILED = `uniform vec2 many;uniform float times,cut,full,real;
float gap(vec2 p,float w){vec2 a=abs(fract(p+.5)-.5)/max(fwidth(p),1e-4);return 1.-smoothstep(w-1.,w+1.,min(a.x,a.y));}
vec3 tiled(vec2 u){vec2 p=u*many,s=p*times;
vec2 cell=floor(s);float row=many.y*times-1.-cell.y,nth=row*many.x*times+cell.x;
float noise=fract(sin(dot(floor(s),vec2(12.9,78.2)))*43758.5);
vec3 blue=vec3(.5,.78,.88),gold=vec3(.9,.64,.24);
float lit=step(nth+.5,full);
vec3 c=mix(mix(blue,gold,real)*(.96+.06*noise),mix(blue*.86,gold,lit)*(.94+.1*noise),cut);
c=mix(c,vec3(1.,.97,.9),gap(s,1.6)*cut*.9);
c=mix(c,vec3(1.,.98,.92),gap(p,2.8));
vec2 e=min(u,1.-u)/max(fwidth(u),1e-5);
return mix(vec3(.2,.13,.18),c,smoothstep(1.,2.4,min(e.x,e.y)));}`;
