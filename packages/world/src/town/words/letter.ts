import * as T from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Model } from "./goods";
import { ENDS } from "./spots";

/** How big it is in the street, in metres, and how high over the ground its middle is. */
const TALL = 0.72;
const HIGH = 0.62;
/** Seconds from the ground to the hands, and from there to its gap. */
const LIFTS = 0.28;
const FLIES = 0.5;
/** How long it still beats in its gap. */
const BEATS = 0.45;

/** A round letter s: half of a circle and a bit more, and the same again the other way. */
function shaped(): T.BufferGeometry {
  const [r, thick] = [0.24, 0.085];
  const line: [x: number, y: number, nx: number, ny: number][] = [];
  const arc = (y: number, from: number, to: number, way: number) => {
    for (let i = 0; i <= 18; i++) {
      const a = T.MathUtils.degToRad(from + ((to - from) * i) / 18);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      line.push([1.12 * r * c, y + r * s, c * way, s * way]);
    }
  };
  arc(r, 22, 270, 1);
  arc(-r, 90, -158, -1);
  const side = (k: number) => line.map(([x, y, nx, ny]) => new T.Vector2(x + nx * k, y + ny * k));
  const shape = new T.Shape([...side(thick), ...side(-thick).reverse()]);
  const thing = new T.ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 3,
    steps: 1,
  });
  thing.deleteAttribute("uv");
  thing.deleteAttribute("normal");
  const g = mergeVertices(thing, 1e-4);
  thing.dispose();
  g.computeVertexNormals();
  const n = g.getAttribute("position").count;
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(n * 2).fill(0.5), 2));
  g.computeBoundingBox();
  return g;
}

/** The end of a verb as a thing. It waits in the street until somebody picks it up and puts it into the gap of a sentence. */
export class Letter {
  readonly mesh = new T.Group();
  /** Where the hands of whoever has it are. They move it, and the letter follows. */
  readonly hands = new T.Vector3();
  readonly #model = new Model();
  readonly #shape = shaped();
  readonly #map: T.DataTexture;
  readonly #high: number;
  #is: "away" | "lies" | "held" | "flies" | "in" = "away";
  #t = 0;
  #beat = 0;
  readonly #from = new T.Vector3();
  #big = TALL;

  constructor() {
    const c = new T.Color(ENDS).convertLinearToSRGB();
    this.#map = new T.DataTexture(
      new Uint8Array([...c.toArray().map((v) => Math.round(v * 255)), 255]),
      1,
      1,
    );
    this.#map.needsUpdate = true;
    this.#high = this.#model.lay(this.#shape, this.#map).y;
    this.mesh.add(this.#model.mesh);
    this.mesh.visible = false;
  }
  get is() {
    return this.#is;
  }
  #goes(is: typeof this.is) {
    this.#is = is;
    this.#t = 0;
    this.#from.copy(this.mesh.position);
  }
  lies(x: number, z: number) {
    this.mesh.position.set(x, HIGH, z);
    this.#big = 0;
    this.#goes("lies");
  }
  /** Somebody has it in the hands from now on. */
  lifts() {
    this.#goes("held");
  }
  flies() {
    this.#goes("flies");
  }
  away() {
    this.#is = "away";
    this.mesh.visible = false;
  }
  /** `gap`: the middle of its place in the sentence, and how high the letter is there, in metres. True: now it is in it. */
  step(dt: number, gap: { at: T.Vector3; tall: number }, cam: T.PerspectiveCamera, calm: boolean): boolean {
    this.mesh.visible = this.#is !== "away";
    if (!this.mesh.visible) return false;
    this.#t += dt;
    this.#beat += calm ? 0 : dt;
    const at = this.mesh.position;
    const k = calm ? 1 : 1 - Math.exp(-dt * 10);
    let came = false;
    let turn = 0;
    let tall = TALL;
    if (this.#is === "lies") {
      at.y = HIGH + 0.06 * Math.sin(this.#beat * 2.6);
      turn = 0.5 * Math.sin(this.#beat * 1.3);
    } else if (this.#is === "held") {
      const go = calm ? 1 : T.MathUtils.smoothstep(this.#t, 0, LIFTS);
      at.lerpVectors(this.#from, this.hands, go);
      tall = TALL * 0.86;
    } else if (this.#is === "flies") {
      const go = calm ? 1 : T.MathUtils.smootherstep(this.#t, 0, FLIES);
      at.lerpVectors(this.#from, gap.at, go);
      turn = go * 2 * Math.PI;
      tall = T.MathUtils.lerp(TALL * 0.86, gap.tall, go);
      if (go === 1) {
        this.#goes("in");
        came = true;
      }
    } else {
      at.copy(gap.at);
      tall = gap.tall * (1 + 0.9 * Math.sin(Math.min(1, this.#t / BEATS) * Math.PI));
      if (this.#t > BEATS) this.away();
    }
    this.#big = this.#is === "lies" || this.#is === "held" ? this.#big + (tall - this.#big) * k : tall;
    this.mesh.scale.setScalar(this.#big / this.#high);
    // It looks at whoever plays, so that it is always read as a letter.
    this.mesh.quaternion.copy(cam.quaternion);
    this.#model.mesh.rotation.y = turn;
    this.#front(this.#is === "flies" || this.#is === "in");
    return came;
  }
  /** On its way to the sentence, and in it, it stands before the words. */
  #front(on: boolean) {
    for (const m of this.#model.parts) m.renderOrder = on ? 26 : 0;
  }
  dispose() {
    this.#shape.dispose();
    this.#map.dispose();
  }
}
