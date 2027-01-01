import * as T from "three";
import { arc, CHALK, type FormName, type Stroke, strokes, topOf } from "../../ways/chalk";
import { colour, Kit, letGo } from "../../ways/kit";
import type { Live, Stage } from "../live";
import { apart, Words } from "../words/spots";

/** What is learned behind each door, over it. */
const NAMES: Readonly<Record<string, readonly [name: string, form: FormName]>> = {
  times: ["לוח הכפל", "rows"],
  harbour: ["חילוק", "arch"],
  fractions: ["שברים", "thirds"],
  geometry: ["גאומטריה", "height"],
  square: ["הכיכר", "board"],
};
/** From how near a name is read, and from where on whoever came doesn't need it any more, in metres. */
const [READ, HERE] = [26, 1.6];
/** How high over the top of its door a name stands: close to it, so that one sees whose it is. */
const OVER = 0.34;
/** How strong the names of the others are, while the button means one. */
const OTHERS = 0.55;
/** Far behind the doors a circle stands in the sky, with what one draws to build a hexagon in it: one radius, six times. */
const MOON = { r: 9, at: [0, 19, -52] } as const;
/** What stands beside it, and how strong its chalk is. Each of them is right. */
const SUMS = [
  { text: "12 × 2 = 24", at: [-3.4, 21.6, -30], wide: 7, much: 0.62 },
  { text: "½ + ¼ = ¾", at: [4, 24.2, -32], wide: 6.4, much: 0.5 },
] as const;
const FONT = '"Rubik Variable", "Rubik", sans-serif';

const at = new T.Vector3();

/** What stands in the yard of chalk beside its doors (ways/chalk.ts): what leads the eye in its sky, and the names. */
class Yard implements Live {
  readonly glows: T.Object3D[] = [];
  readonly #group = new T.Group();
  readonly #calm: boolean;
  #means: string | null = null;
  readonly #names: readonly {
    to: string;
    words: Words;
    x: number;
    y: number;
    z: number;
    near: readonly [number, number];
  }[];
  readonly #maps: T.Texture[] = [];

  constructor({ scene, data, calm }: Stage) {
    this.#calm = calm;
    const kit = new Kit(scene, {});
    this.#group.add(this.#moon(kit), ...SUMS.map((s) => this.#sum(kit, s)));
    this.#names = data.gates.flatMap(({ to, x, z, turn }) => {
      const it = NAMES[to];
      if (!it) return [];
      const words = new Words(18);
      words.write(it[0], "rtl");
      const near = [x + Math.sin(turn) * 1.75, z + Math.cos(turn) * 1.75] as const;
      return { to, words, x, y: topOf(it[1]) + OVER, z, near };
    });
    const names = this.#names.map((n) => n.words.mesh);
    this.#group.add(...names);
    this.glows.push(...names);
    scene.scene.add(this.#group);
  }
  #moon(kit: Kit) {
    const { r } = MOON;
    const sixth = Math.PI / 3;
    const round = (k: number): Stroke => {
      const a = k * sixth;
      const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
      return { points: arc(r, 40, a + Math.PI - sixth, a + Math.PI + sixth, x, y), r: 0.034, much: 0.5 };
    };
    const g = strokes([
      { points: arc(r, 91), r: 0.07, much: 0.95, wobble: 0.03 },
      { points: arc(r, 7), r: 0.05, much: 0.8 },
      ...[0, 1, 2, 3, 4, 5].map(round),
    ]);
    const moon = kit.pane(
      g,
      CHALK,
      { hue: { value: colour("#f1f8f5") }, power: { value: 1 }, open: { value: 0 } },
      { transparent: true, depthWrite: false },
    );
    moon.position.set(...MOON.at);
    return moon;
  }
  #sum(kit: Kit, { text, at, wide, much }: (typeof SUMS)[number]) {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1024, height: 256 });
    const c = canvas.getContext("2d");
    if (c) {
      c.font = `600 130px ${FONT}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#fff";
      c.fillText(text, 512, 128);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.NoColorSpace;
    this.#maps.push(map);
    const mesh = kit.pane(
      new T.PlaneGeometry(wide, wide / 4),
      "void main(){float a=texture2D(map,vU).a*much;a*=smoothstep(.12,.5,vn(vU*vec2(260.,65.))*.65+vn(vU*vec2(640.,160.))*.5);gl_FragColor=vec4(.93,.96,.94,a);}",
      { map: { value: map }, much: { value: much } },
      { transparent: true, depthWrite: false },
    );
    const [x, y, z] = at;
    mesh.position.set(x, y, z);
    return mesh;
  }
  /** The button means this one, so its name comes before the others. */
  means(to: string | null) {
    this.#means = to;
  }
  step(
    dt: number,
    eye: T.Vector3,
    camera: T.PerspectiveCamera,
    [wide, tall]: readonly [number, number, number],
  ) {
    // A name behind whoever looks would lie on the picture as well, and two that meet can't be read.
    const on = this.#names.flatMap((n) => {
      const at = new T.Vector3(n.x, n.y, n.z);
      const far = at.distanceTo(eye);
      const ahead = at.clone().applyMatrix4(camera.matrixWorldInverse).z < -1;
      const here = Math.hypot(eye.x - n.near[0], eye.z - n.near[1]) < HERE;
      const { x, y } = at.clone().project(camera);
      const { words } = n;
      const spot = {
        words,
        x: (x * wide) / 2,
        y: (y * tall) / 2,
        half: words.half,
        far: n.to === this.#means ? -1 : far,
        shown: words.shown,
      };
      // Half a name says nothing.
      const whole = Math.abs(spot.x) + spot.half[0] < wide / 2 - 4;
      return ahead && whole && far < READ && !here ? [spot] : [];
    });
    const kept = new Set([...apart(on)].map((n) => n.words));
    for (const { to, words, x, y, z } of this.#names) {
      words.much = !this.#means || to === this.#means ? 1 : OTHERS;
      words.shown = kept.has(words);
      words.step(dt, at.set(x, y, z), camera, [wide, tall], this.#calm);
    }
  }
  dispose() {
    letGo(this.#group);
    for (const t of this.#maps) t.dispose();
    for (const { words } of this.#names) words.dispose();
  }
}
export const live = (stage: Stage): Live => new Yard(stage);
