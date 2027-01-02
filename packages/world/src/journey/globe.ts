import * as T from "three";
import { Words } from "../physics/words";
import { ball, ballUniforms, MIDDLE, place, R } from "../town/globe/ball";
import type { LonLat } from "../town/globe/earth";
import type { Box } from "./labels";
import { along, type By, lineOf, measured } from "./lines";
import { HOUSE, Looks, MARK, Names, ON, PIN } from "./names";
import { type Look, Ribbon } from "./ribbon";
import { type Tint, Tints } from "./tints";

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
  /** The weather on it, as a small drawing that lies there. */
  mark?: Mark;
  /** What is written beside it, such as its length. */
  says?: string;
}
export type Mark = "snow" | "wind";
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
  /** Countries in colours of their own, to tell neighbours apart. */
  tints?: readonly Tint[];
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
  /** How far under the middle of its circle it is written, in metres of the floor and in pixels. */
  down?: readonly [metres: number, pixels: number];
}
type Made = { line: ReturnType<typeof measured>; ribbon: Ribbon };

const keyOf = ({ by, from, to, look }: Way) => `${look} ${by} ${from} ${to}`;
/** The words come when the globe has nearly turned to what it shows, in radians: while it turns they would run over each other. */
const STILL = 0.06;
/** How far the north leans to the right, as on the globe of the street. */
const LEANS = 14 * T.MathUtils.DEG2RAD;
/** In a square of 24. */
const MARKS: Record<Mark, string> = {
  snow: "M12 2.500v19M3.800 7.250l16.400 9.500M20.200 7.250l-16.400 9.500M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500M4 10.700l3.400-.9-.9-3.400M20 13.300l-3.400.9.9 3.400M20 10.700l-3.400-.9.9-3.400M4 13.300l3.400.9-.9 3.400",
  wind: "M2.500 9h11.500a3 3 0 1 0-3-3M2.500 13.500h15.500a3 3 0 1 1-3 3M2.500 18h7a2.300 2.300 0 1 1-2.200 3",
};
const HOME = "M4 11.500 12 4.500l8 7M6.200 10.500v8.800h11.600v-8.800M10 19.300v-5h4v5";

/** A small sign that is always as big on the page, and lies on no side of the globe that nobody sees. */
function pin(drawn: string | null): T.Mesh<T.PlaneGeometry, T.ShaderMaterial> {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  if (drawn) {
    x.scale(4, 4);
    const d = new Path2D(drawn);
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
  readonly #names = new Names(this.words);
  /** What the names were laid out for, and how much they are seen. */
  #for = "";
  #count = 0;
  #said = 0;
  #shut: readonly Box[] = [];
  readonly #ball;
  readonly #blank: T.DataTexture;
  readonly #made = new Map<string, Made>();
  readonly #pins: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[] = [];
  readonly #marks = new Map<Mark, T.Mesh<T.PlaneGeometry, T.ShaderMaterial>>();
  readonly #tints = new Tints();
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
    this.group.add(this.#ball, this.#tints.mesh);
    // Most of the time there are two or three of them, and never more.
    for (let i = 0; i < 5; i++) {
      const it = pin(i ? null : HOME);
      it.renderOrder = 7;
      it.visible = false;
      this.#pins.push(it);
    }
    for (const mark of ["snow", "wind"] as const) {
      const it = pin(MARKS[mark]);
      it.renderOrder = 6;
      it.visible = false;
      this.#marks.set(mark, it);
    }
  }
  /** What stands on it: the pins and the words, in the street itself. */
  get over(): T.Object3D[] {
    return [...this.#pins, ...this.#marks.values(), this.words.group];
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
    this.#tints.show(sight.tints ?? []);
    this.#count++;
  }
  /** Where the page has something over the picture, such as a button. Nothing is written there. */
  shut(boxes: readonly Box[]) {
    this.#shut = boxes;
    this.#count++;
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
    // The street turned it for this picture, and what is counted from it comes before it is drawn.
    eye.updateMatrixWorld();
    const k = this.#calm ? 1 : 1 - Math.exp(-dt * 2.6);
    const [lon, lat] = s.to;
    if (!this.#here || this.#calm) this.#here = [lon, lat];
    else {
      const by = ((((lon - this.#here[0] + 180) % 360) + 360) % 360) - 180;
      this.#here = [this.#here[0] + by * k, this.#here[1] + (lat - this.#here[1]) * k];
    }
    this.group.quaternion.copy(this.#pose(this.#here, out));
    this.group.updateMatrixWorld(true);
    this.#tints.step(dt, this.#calm);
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
    const up = new T.Vector3().setFromMatrixColumn(eye.matrixWorld, 1);
    for (const [i, it] of this.#pins.entries()) {
      // The first one is the house.
      const all = s.pins.filter((p) => !p.home);
      const p = i ? all[i - 1] : s.pins.find((q) => q.home);
      if (p) it.position.copy(this.group.localToWorld(place(p.at).multiplyScalar(R * 1.01)));
      const turned = it.position.clone().sub(MIDDLE).normalize();
      it.visible = !!p && turned.dot(eye.position.clone().sub(it.position).normalize()) > 0.08;
      if (!p || !it.visible) continue;
      it.scale.setScalar((p.home ? HOUSE : PIN) / metre);
      if (p.home) it.position.addScaledVector(up, 12 / metre);
    }
    for (const [mark, it] of this.#marks) {
      const w = s.ways.find((x) => x.mark === mark);
      it.visible = !!w;
      if (!w) continue;
      it.position.copy(this.group.localToWorld(along(this.#way(w).line, ON).multiplyScalar(R * 1.01)));
      const turned = it.position.clone().sub(MIDDLE).normalize();
      it.visible = turned.dot(eye.position.clone().sub(it.position).normalize()) > 0.08;
      it.scale.setScalar(MARK / metre);
    }
    const end = this.#pose([lon, lat], out);
    const left = this.group.quaternion.angleTo(end);
    if (left < STILL) {
      // Also when the camera only turns: what is at the edge of the page, or under a button, is something else then.
      const stands = new Looks(eye, page).page(MIDDLE).map((v) => Math.round(v / 2));
      const key = `${this.#count} ${page} ${stands}`;
      if (key !== this.#for) {
        this.#for = key;
        this.#names.lay(s, new Map(s.ways.map((w) => [w, this.#way(w).line])), end, eye, page, this.#shut);
      }
    }
    this.#said += ((left < STILL ? 1 : 0) - this.#said) * (this.#calm ? 1 : 1 - Math.exp(-dt * 9));
    this.#names.step(this.group, s.under ?? [], eye, page, this.#said);
  }
  dispose() {
    for (const { ribbon } of this.#made.values()) ribbon.dispose();
    for (const p of [...this.#pins, ...this.#marks.values()]) {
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
    this.#tints.dispose();
  }
}
