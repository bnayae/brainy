import {
  type BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
} from "three";
import { CowHome, cowFiles } from "../cow";
import { keenOf } from "../street/keen";
import { bytes } from "../street/load";
import type { Sound } from "../street/sound";
import { type FloorPlan, inRow, type Plan, type Tile, toRight, type YardState } from "../yard/ground";
import { picture } from "../yard/picture";
import { padDrawing } from "../yard/signs";
import type { Now, Site, SiteOptions, Way } from "../yard/site";
import { baleShapes, barnShape, behind, EDGE, fenceShape, meadow, NEAR_EDGE } from "./drawing";
import { Life } from "./life";
import { type FieldLook, fieldLook } from "./look";
import { LEAF, leftOf, Plot } from "./plot";
import { foldDrawing, joinDrawing, woodenSign } from "./signs";
import { Tractor } from "./tractor";
import { play, SONG } from "./tune";
import { MOUTH, Water } from "./water";

/** The big trees at the sides: where, and how high. */
const TREES = [
  [-12.4, -1, 4.6, 0],
  [13.4, -1.6, 4.6, 1],
  [-17.5, -6, 5.2, 1],
  [18.5, -9, 5.4, 0],
] as const;
/** The beds are from here to the trough. */
const LIMIT = -0.35;
/** The cow stands on the grass in front of the fence, to the left of the beds, where she hides no number of theirs. */
const COW: Tile = [-9.65, -0.75];

/** The fields beside the city: beds in whole metres, trees, a tractor and water. It is built on its own drawing. */
export class FieldSite implements Site {
  readonly group = new Group();
  readonly weight = 760_000;
  readonly tilt = { up: 0.58, wide: 0.45 };
  readonly fov = { up: 42, wide: 42 };
  readonly top = 0.28;
  readonly near = -1;
  readonly grows = 1;
  readonly drop = { inside: "tap", outside: "place" } as const;
  readonly drawings: Site["drawings"] = {
    aim: (line, fill) => padDrawing("aim", line, fill),
    line: foldDrawing,
    split: joinDrawing,
  };
  /** The energy of the hand goes to the pump, and the water does the rest. */
  readonly source = MOUTH;
  #o: SiteOptions;
  #look: FieldLook;
  #water: Water;
  #life: Life;
  #plots: { trees: Plot; roads: Plot };
  #tractor: Tractor;
  /** The field that is asked about now. */
  #mine: Plot;
  #maps: Texture[] = [];
  #still: (Mesh<BufferGeometry, ShaderMaterial> | InstancedMesh)[] = [];
  /** The cow. Without her the fields are still the fields. */
  host?: CowHome;
  #music?: () => void;
  #party?: Site["party"];

  constructor(options: SiteOptions) {
    this.#o = options;
    this.#look = fieldLook(options.look);
    this.#water = new Water(this.#look);
    this.#life = new Life(this.#look.inked);
    this.#plots = {
      trees: new Plot(this.#look, "sunflower", options.light),
      roads: new Plot(this.#look, "wheat", options.light),
    };
    this.#mine = this.#plots.trees;
    this.#tractor = new Tractor(this.#look, this.#plots.roads);
    // As in the drawing, until a field is asked about.
    this.#plots.trees.lay({ w: 6, h: 4, field: { peak: 6 } }, "clear", true);
    this.#plots.roads.lay({ w: 7, h: 5, field: { down: 3 } }, "clear", true);
    this.group.add(
      this.#water.group,
      this.#life.group,
      this.#plots.trees.group,
      this.#plots.roads.group,
      this.#tractor.body,
    );
  }
  get haze() {
    return this.#look.haze;
  }
  get people() {
    return this.#look.people;
  }
  get street() {
    return this.#look.street;
  }
  length(text: string) {
    const { inked, ink } = this.#look;
    return woodenSign(text, ink, inked, this.#look.street.marks.sign.font);
  }
  get pad() {
    return this.#look.pad;
  }

  // ---- Where things are

  leftOf = leftOf;
  /** The circles are where the drawing has them, and upright they are closer together. */
  planOf({ w, h, field }: FloorPlan, upright: boolean): Plan {
    const half = w / 2;
    const trees = field?.peak !== undefined;
    // The one for the water is on the side of the pump, and the other one in front of its field.
    const side = trees ? 1 : -1;
    if (upright) {
      const wide = Math.max(half + (trees ? 1.05 : 0.75), 3.35);
      return {
        pads: {
          aim: [side * 1.75, -2.75],
          line: [-1.75, -2.75],
          ...toRight([1.75, -2.75]),
          ...inRow(-2.75, wide),
        },
        dial: [side * 1.75, -5],
        beside: [-side * 1.75, -2.75],
        start: [side * 1.75, -4.6],
        view: { x0: -wide, x1: wide, y0: -4.2, y1: h + 0.9 },
      };
    }
    const far = trees ? 4 : 3.5;
    const [near, away] = [Math.max(half + 1.1, 3.6), far + 1.5];
    return {
      pads: {
        aim: [side * far, -2.9],
        line: [-0.4, -2.9],
        ...toRight([0.9, -2.9]),
        ...inRow(-2.9, 4),
      },
      // Between the two circles, where it hides neither of them nor who sets it.
      dial: [side * (far - 2.2), -2.9],
      start: [side * (far - 1.7), -3.3],
      view: trees
        ? { x0: -near, x1: away, y0: -4.1, y1: h + 1 }
        : { x0: -away, x1: near, y0: -4.1, y1: h + 1 },
    };
  }
  /** Water that is lost is seen inside the field and around it, as far as the trough and the other field. */
  holds({ w, h }: FloorPlan, [x, y]: Tile) {
    return x >= -1 && y >= -1 && x <= w && y <= h;
  }
  heightAt = () => 0;
  /** One doesn't walk on what is sown. */
  stand([, from]: Tile, [x, z]: Tile): [x: number, z: number] {
    // Whoever is already further in, beside the cow, comes out of there without a jump.
    return [x, Math.max(z, Math.min(from, LIMIT))];
  }
  wayTo = (_: Tile, to: Tile) => to;

  // ---- What it shows

  async load(count: (n: number) => void, signal: AbortSignal, max: number) {
    await Promise.all([this.#build(count, signal, max), this.#bring(count, signal, max)]);
  }
  async #bring(count: (n: number) => void, signal: AbortSignal, max: number) {
    try {
      const [body, coat] = await Promise.all([
        bytes(cowFiles.body, count, signal),
        picture(cowFiles.coat, max, count, signal),
      ]);
      this.host = new CowHome(body, coat, this.#look.people, COW);
      this.group.add(this.host.group);
    } catch (e) {
      if (!signal.aborted) console.warn("The cow can't come:", e);
    }
  }
  async #build(count: (n: number) => void, signal: AbortSignal, max: number) {
    const { maps, inked } = this.#look;
    const all = [maps.meadow, maps.near, maps.paving, maps.beds, maps.plants] as const;
    const [far, near, paving, beds, plants] = (await Promise.all(
      all.map((url) => picture(url, Math.max(max, 1536), count, signal)),
    )) as [Texture, Texture, Texture, Texture, Texture];
    this.#maps = [far, near, paving, beds, plants];
    paving.wrapS = paving.wrapT = RepeatWrapping;
    for (const plot of Object.values(this.#plots)) plot.dress(beds, plants);
    this.#life.dress(plants);
    const lay = (g: BufferGeometry, map: Texture, order = 0) => {
      const mesh = new Mesh(g, drawn(map));
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      this.#still.push(mesh);
      this.group.add(mesh);
    };
    lay(meadow(), far, -3);
    lay(behind(), far, -3);
    lay(barnShape(), near);
    for (const g of baleShapes()) lay(g, near);
    for (const s of [-1, 1]) lay(fenceShape(s), near);
    const floor = new Mesh(
      new PlaneGeometry(120, NEAR_EDGE - EDGE).rotateX(-Math.PI / 2),
      stones(paving, inked),
    );
    floor.position.set(0, -0.012, (EDGE + NEAR_EDGE) / 2);
    floor.renderOrder = -2;
    this.#still.push(floor);
    this.group.add(floor, this.#wood(plants));
  }
  #wood(plants: Texture) {
    const mesh = new InstancedMesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), cards(plants), TREES.length);
    TREES.forEach(([x, z, high, kind], i) => {
      mesh.setMatrixAt(i, new Matrix4().makeScale(high * 0.79, high, 1).setPosition(x, -0.05, z));
      // Which of the two trees it is, in a place where a card has nothing else to say.
      mesh.setColorAt(i, new Color(kind, 0, 0));
    });
    this.#still.push(mesh);
    return mesh;
  }
  show(s: YardState, fresh: boolean) {
    const { calm } = this.#o;
    if (fresh) {
      const roads = s.floor.field?.peak === undefined;
      this.#mine = roads ? this.#plots.roads : this.#plots.trees;
      (roads ? this.#plots.trees : this.#plots.roads).rest();
      this.#mine.lay(s.floor, s.tiles, calm);
      this.#life.go();
      if (roads) this.#tractor.open(s.floor, calm);
    }
    this.#mine.show(s);
  }
  light(tile: Tile, inside: boolean) {
    const [x, z] = this.#mine.at(tile[0] + 0.5, tile[1] + 0.5);
    if (!this.#o.calm) this.#water.send(x, z);
    this.#mine.pour(tile, inside);
  }
  wear(_who: string, light: string) {
    for (const plot of Object.values(this.#plots)) plot.paint(light);
  }
  spark(tile: Tile) {
    if (this.#o.calm) return;
    const [x, z] = this.#mine.at(tile[0] + 0.5, tile[1] + 0.5);
    this.#water.send(x, z, 3);
  }
  step(dt: number, { calm, who }: Now) {
    this.host?.step(dt, who, calm);
    for (const plot of Object.values(this.#plots)) plot.step(dt, calm);
    this.#tractor.step(dt);
    this.#water.step(dt, calm);
    this.#life.step(dt, calm);
  }
  set tall(dots: number) {
    this.#water.tall = dots;
  }

  // ---- The field blooms

  /** It stays with the field that bloomed, so that the camera doesn't jump when another one is asked about meanwhile. */
  get party() {
    this.#party ??= this.#shown();
    return this.#party;
  }
  #shown(): Site["party"] {
    const x = this.#mine.group.position.x + this.#mine.floor.w / 2;
    const { h } = this.#mine.floor;
    const way = (fov: number, back: number): Way => ({
      from: [x * 1.1, 3.4, 5.2 + back],
      till: [x * 0.75, 2.5, 2.6 + back],
      look: [x, 0.5, -h * 0.6],
      end: [x * 0.55, 1.9, -12],
      fov,
    });
    return { seconds: SONG, before: 0.3, eye: { up: way(56, 3.2), wide: way(42, 0.8) } };
  }
  begin({ mixer }: Sound, id: number) {
    const { x } = this.#mine.group.position;
    const { w, h } = this.#mine.floor;
    this.#party = this.#shown();
    this.#mine.bloom();
    this.#life.come(x + w / 2, -1 - h / 2);
    this.#water.spray(SONG);
    if (mixer) this.#music = play(mixer.context, mixer.out, id);
  }
  end(softly: boolean) {
    if (!softly) this.#music?.();
    this.#music = undefined;
    if (!softly) this.#water.spray(0);
  }
  dispose() {
    this.host?.dispose();
    this.#music?.();
    for (const o of this.#still) {
      o.geometry.dispose();
      (o.material as ShaderMaterial).dispose();
    }
    for (const plot of Object.values(this.#plots)) plot.dispose();
    this.#tractor.dispose();
    this.#water.dispose();
    this.#life.dispose();
    for (const t of this.#maps) t.dispose();
  }
}
/** A piece of the drawing on its shape (drawing.ts). */
const drawn = (map: Texture) =>
  new ShaderMaterial({
    side: DoubleSide,
    uniforms: { map: { value: map } },
    vertexShader: /* glsl */ `
attribute vec3 seen;
varying vec3 vSeen;
void main() { vSeen = seen; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
uniform sampler2D map;
varying vec3 vSeen;
${keenOf("false", 2)}
void main() {
  vec4 c = texture2D(map, vSeen.xy / vSeen.z), k = keen(map, vSeen.xy / vSeen.z);
  if (c.a < 0.5) discard;
  if (k.a > 0.5) c = k;
  gl_FragColor = vec4(c.rgb, 1.0);
}`,
  });
/** The paving goes on where the drawing ends: its stones are 0.9 metres, six by six of them in the picture. */
const stones = (map: Texture, inked: boolean) =>
  new ShaderMaterial({
    uniforms: { map: { value: map }, inked: { value: inked ? 1 : 0 } },
    vertexShader: /* glsl */ `
varying vec2 vAt;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  vAt = at.xz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D map;
uniform float inked;
varying vec2 vAt;
${keenOf("false", 2)}
void main() {
  vec3 c = keen(map, vec2(vAt.x + 8.12, 0.88 - vAt.y) / 5.4).rgb;
  float edge = min(vAt.y - ${EDGE.toFixed(2)}, ${NEAR_EDGE.toFixed(2)} - vAt.y);
  // A line of ink and a little shade beside the grass.
  c *= inked > 0.5 ? 1.0 : mix(0.86, 1.0, smoothstep(0.0, 0.5, edge));
  c = mix(vec3(inked > 0.5 ? 0.07 : 0.20), c, smoothstep(0.015, 0.03, edge));
  gl_FragColor = vec4(c, 1.0);
}`,
  });
const cards = (map: Texture) => {
  const [a, b] = LEAF.tree;
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { map: { value: map } },
    vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = mix(vec2(${a[0]}, ${a[1]}), vec2(${b[0]}, ${b[1]}), instanceColor.r) + uv * vec2(${a[2]}, ${a[3]});
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.45) discard;
  gl_FragColor = vec4(c.rgb, 1.0);
}`,
  });
};
export const fields = (o: SiteOptions): Site => new FieldSite(o);
