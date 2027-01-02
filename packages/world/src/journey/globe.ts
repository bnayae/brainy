import * as T from "three";
import { type Word, Words } from "../physics/words";
import { ball, ballUniforms, MIDDLE, place, R } from "../town/globe/ball";
import type { LonLat } from "../town/globe/earth";
import { along, type By, lineOf, measured } from "./lines";
import { type Look, Ribbon } from "./ribbon";

/** One way on the globe, as it is now. */
export interface Way {
  by: By;
  from: string;
  to: string;
  look: Look;
  /** It is the one that is meant, and stands out. */
  lit?: boolean;
  /** How much of it was travelled, from 0 to 1. Without it, all. */
  part?: number;
  /**
   * What is written beside it, such as its length: where along it, and how far from there to the right and up, in pixels of
   * an upright phone. On a smaller globe it is closer to the side, and as high, because words are as big everywhere.
   */
  says?: { text: string; at: number; right: number; up: number };
}
/** A place on the globe: where a ship lands, or home. */
export interface Pin {
  at: LonLat;
  name?: string;
  home?: true;
}
export interface Sight {
  ways: readonly Way[];
  pins: readonly Pin[];
  /** What is in the middle of it. */
  to: LonLat;
  /** What is written on the floor, under each circle. */
  under?: readonly Under[];
}
export interface Under {
  text: string;
  /** Somebody stands there. */
  lit: boolean;
  /** Where the middle of its circle is, in a tall picture and in a wide one. */
  tall: readonly [x: number, z: number];
  wide: readonly [x: number, z: number];
}
type Made = { line: ReturnType<typeof measured>; ribbon: Ribbon };

const keyOf = ({ by, from, to, look }: Way) => `${look} ${by} ${from} ${to}`;
/** How far under the middle of a circle its name is, in metres of the circle and in pixels. */
const UNDER = [0.2, 17] as const;
/** How big the globe is on an upright phone, from its middle to its side, in pixels. */
const PHONE = 148;
/** How far the north leans to the right, as on the globe of the street. */
const LEANS = 14 * T.MathUtils.DEG2RAD;
const HOUSE = "M4 11.500 12 4.500l8 7M6.200 10.500v8.800h11.600v-8.800M10 19.300v-5h4v5";

/** A small sign that is always as big on the page, and lies on no side of the globe that nobody sees. */
function pin(home: boolean): T.Mesh<T.PlaneGeometry, T.ShaderMaterial> {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  if (home) {
    x.scale(4, 4);
    const d = new Path2D(HOUSE);
    x.lineJoin = x.lineCap = "round";
    for (const [wide, ink] of [
      [5, "rgba(12,20,44,.85)"],
      [2, "#ffffff"],
    ] as const) {
      x.lineWidth = wide;
      x.strokeStyle = ink;
      x.stroke(d);
    }
  } else
    for (const [r, ink] of [
      [40, "#101a34"],
      [31, "#ffe08a"],
      [14, "#101a34"],
    ] as const) {
      x.beginPath();
      x.arc(48, 48, r, 0, 7);
      x.fillStyle = ink;
      x.fill();
    }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.NoColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: { map: { value: map }, show: { value: 1 } },
      vertexShader:
        "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "varying vec2 q;uniform sampler2D map;uniform float show;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*show);}",
    }),
  );
}

/** The globe of the journey: the earth of the street, with the ways on it. It turns by itself to what it is about. */
export class JourneyGlobe {
  readonly group = new T.Group();
  readonly words = new Words();
  readonly #ball;
  readonly #blank: T.DataTexture;
  readonly #made = new Map<string, Made>();
  readonly #pins: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[] = [];
  #sight: Sight | null = null;
  #here: LonLat | null = null;
  readonly #u;
  readonly #calm: boolean;

  constructor(map: T.Texture, light: boolean, calm: boolean) {
    this.#calm = calm;
    this.#blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.#blank.needsUpdate = true;
    this.#u = ballUniforms(map, this.#blank);
    this.#u.come.value = 1;
    this.#ball = ball(this.#u, light);
    this.group.position.copy(MIDDLE);
    this.group.add(this.#ball);
    // Most of the time there are two or three of them, and never more.
    for (let i = 0; i < 5; i++) {
      const it = pin(i === 0);
      it.renderOrder = 7;
      it.visible = false;
      this.#pins.push(it);
    }
  }
  /** What stands on it: the pins and the words, in the street itself. */
  get over(): T.Object3D[] {
    return [...this.#pins, this.words.group];
  }
  #way(w: Way): Made {
    const key = keyOf(w);
    const had = this.#made.get(key);
    if (had) return had;
    const line = measured(lineOf(w.by, w.from, w.to));
    const ribbon = new Ribbon(line, w.look);
    this.group.add(ribbon.mesh);
    const made = { line, ribbon };
    this.#made.set(key, made);
    return made;
  }
  /** Made before they are seen, so that nothing stops when they come. */
  ready(ways: readonly Way[], words: readonly string[]) {
    for (const w of ways) this.#way(w);
    this.words.ready(words.map((text) => ({ key: "", text })));
  }
  show(sight: Sight) {
    this.#sight = sight;
  }
  /** Turned so that this point looks at us, with its north nearly up. */
  #pose([lon, lat]: LonLat, out: T.Vector3): T.Quaternion {
    const local = place([lon, lat]);
    const north = new T.Vector3(0, 1, 0).addScaledVector(local, -local.y).normalize();
    const up = new T.Vector3(0, 1, 0).addScaledVector(out, -out.y).normalize().applyAxisAngle(out, -LEANS);
    const basis = (o: T.Vector3, n: T.Vector3) => new T.Matrix4().makeBasis(n.clone().cross(o), n, o);
    return new T.Quaternion().setFromRotationMatrix(basis(out, up).multiply(basis(local, north).transpose()));
  }
  /** `out`: from the middle of it to whoever looks. `high`, `wide`: the page, and `pixels` for each of its pixels. */
  step(dt: number, eye: T.PerspectiveCamera, out: T.Vector3, page: readonly [number, number, number]) {
    const s = this.#sight;
    if (!s) return;
    const k = this.#calm ? 1 : 1 - Math.exp(-dt * 2.6);
    const [lon, lat] = s.to;
    if (!this.#here || this.#calm) this.#here = [lon, lat];
    else {
      const by = ((((lon - this.#here[0] + 180) % 360) + 360) % 360) - 180;
      this.#here = [this.#here[0] + by * k, this.#here[1] + (lat - this.#here[1]) * k];
    }
    this.group.quaternion.copy(this.#pose(this.#here, out));
    this.group.updateMatrixWorld(true);
    this.#u.turn.value.setFromMatrix4(this.group.matrixWorld);

    const far = eye.position.distanceTo(MIDDLE) - R;
    const metre = page[1] / (2 * far * Math.tan((eye.fov * Math.PI) / 360));
    const fade = this.#calm ? 1 : 1 - Math.exp(-dt * 6);
    const meant = new Map(s.ways.map((w) => [keyOf(w), w]));
    for (const w of s.ways) this.#way(w);
    for (const [key, { ribbon }] of this.#made) {
      const w = meant.get(key);
      ribbon.size(page, metre * R);
      ribbon.show += ((w ? 1 : 0) - ribbon.show) * fade;
      if (!w) continue;
      ribbon.part = w.part ?? 1;
      ribbon.lit += ((w.lit ? 1 : 0) - ribbon.lit) * fade;
      ribbon.mesh.renderOrder = w.lit ? 4 : w.look === "gold" ? 3 : 2;
    }
    const right = new T.Vector3().setFromMatrixColumn(eye.matrixWorld, 0);
    const up = new T.Vector3().setFromMatrixColumn(eye.matrixWorld, 1);
    /** A point of it in the street, and whether one sees that side. */
    const on = (v: T.Vector3) => {
      const at = this.group.localToWorld(v.clone().multiplyScalar(R * 1.01));
      const turned = at.clone().sub(MIDDLE).normalize();
      return { at, seen: turned.dot(eye.position.clone().sub(at).normalize()) };
    };
    const aside = T.MathUtils.clamp((metre * R) / PHONE, 0.7, 1.5) / metre;
    const words: Word[] = [];
    for (const [i, it] of this.#pins.entries()) {
      // The first one is the house.
      const all = s.pins.filter((p) => !p.home);
      const p = i ? all[i - 1] : s.pins.find((q) => q.home);
      const spot = p && on(place(p.at));
      it.visible = !!spot && spot.seen > 0.08;
      if (!p || !spot || !it.visible) continue;
      it.position.copy(spot.at);
      it.scale.setScalar((p.home ? 20 : 13) / metre);
      if (p.home) it.position.addScaledVector(up, 12 / metre);
      if (p.name)
        words.push({
          key: "pin",
          text: p.name,
          at: spot.at.clone().addScaledVector(up, -17 / metre),
          size: 14,
        });
    }
    for (const w of s.ways) {
      if (!w.says) continue;
      const { text, at, right: x, up: y } = w.says;
      const spot = on(along(this.#way(w).line, at));
      if (spot.seen < 0.05) continue;
      spot.at.addScaledVector(right, x * aside).addScaledVector(up, y / metre);
      // Two ways may take just as long, and each has its own words.
      words.push({ key: `way ${w.by} ${w.from}`, text, at: spot.at, size: 16, gold: !!w.lit });
    }
    for (const { text, lit, tall, wide } of s.under ?? []) {
      const [x, z] = page[1] > page[0] ? tall : wide;
      const spot = new T.Vector3(x, 0.05, z);
      const each = page[1] / (2 * eye.position.distanceTo(spot) * Math.tan((eye.fov * Math.PI) / 360));
      spot.addScaledVector(up, -UNDER[0] - UNDER[1] / each);
      words.push({ key: "under", text, at: spot, size: 16, gold: lit });
    }
    this.words.step(words, eye, page[1]);
  }
  dispose() {
    for (const { ribbon } of this.#made.values()) ribbon.dispose();
    for (const p of this.#pins) {
      p.removeFromParent();
      (p.material.uniforms.map as T.IUniform<T.Texture>).value.dispose();
      p.material.dispose();
      p.geometry.dispose();
    }
    this.words.group.removeFromParent();
    this.words.dispose();
    this.group.removeFromParent();
    this.#ball.geometry.dispose();
    this.#ball.material.dispose();
    this.#blank.dispose();
  }
}
