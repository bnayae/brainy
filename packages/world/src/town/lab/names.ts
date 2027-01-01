import * as T from "three";
import { INK } from "./elements";

export type Called = "water" | "carbon" | "oxygen" | "nitrogen" | "gold" | "rust" | "H" | "O" | "C";
/** A name that is asked for: where, how wide the thing is, how much of the name is there, and how high the thing is. */
export interface Tag {
  /** One of these, or the sign of any element. */
  name: Called | (string & {});
  at: T.Vector3;
  far: number;
  show: number;
  up?: number;
  /** Not beside it but on it, or this much above its middle. */
  over?: number;
}
/** Each piece of a formula, and the element whose colour it has. */
const NAMES: Record<Called, [text: string, element: string][]> = {
  water: [
    ["H", "H"],
    ["2", "H"],
    ["O", "O"],
  ],
  carbon: [
    ["C", "C"],
    ["O", "O"],
    ["2", "O"],
  ],
  oxygen: [
    ["O", "O"],
    ["2", "O"],
  ],
  nitrogen: [
    ["N", "N"],
    ["2", "N"],
  ],
  gold: [["Au", "Au"]],
  H: [["H", "H"]],
  O: [["O", "O"]],
  C: [["C", "C"]],
  rust: [
    ["Fe", "Fe"],
    ["2", "Fe"],
    ["O", "O"],
    ["3", "O"],
  ],
};
const UP = new T.Vector3(0, 1, 0);
/** A name as a picture, and how much of the width of that picture it fills. */
const written = (name: string) => {
  const pieces = (NAMES as Record<string, [string, string][]>)[name] ?? [[name, name]];
  const w = 256,
    h = 96,
    c = Object.assign(document.createElement("canvas"), { width: w, height: h }),
    x = c.getContext("2d") as CanvasRenderingContext2D,
    size = 58,
    font = (t: string) => `600 ${/\d/.test(t) ? size * 0.62 : size}px "Rubik Variable", sans-serif`;
  let long = 0;
  for (const [t] of pieces) {
    x.font = font(t);
    long += x.measureText(t).width;
  }
  let q = (w - long) / 2;
  x.save();
  x.translate(w / 2, h / 2);
  x.scale(long * 0.86, h * 0.5);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, "rgba(8,12,22,.46)");
  g.addColorStop(0.55, "rgba(8,12,22,.22)");
  g.addColorStop(1, "rgba(8,12,22,0)");
  x.fillStyle = g;
  x.fillRect(-1, -1, 2, 2);
  x.restore();
  x.shadowColor = "rgba(8,12,22,.8)";
  x.shadowBlur = 9;
  for (const [t, k] of pieces) {
    x.font = font(t);
    x.fillStyle = INK[k] ?? "#fff";
    x.fillText(t, q, h / 2 + 20 + (/\d/.test(t) ? 10 : 0));
    q += x.measureText(t).width;
  }
  const t = new T.CanvasTexture(c);
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  return { map: t, fills: long / w };
};
/** A name beside a thing. No frame: white letters of the app over a soft shadow, each in the colour of its element. */
export class Name {
  readonly o: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #made: Partial<Record<string, ReturnType<typeof written>>> = {};
  constructor() {
    this.o = new T.Mesh(
      new T.PlaneGeometry(1, 96 / 256),
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { map: { value: null }, show: { value: 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*vec2(length(modelMatrix[0].xyz));gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform sampler2D map;uniform float show;varying vec2 q;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*show);}",
      }),
    );
    this.o.renderOrder = 12;
    this.o.frustumCulled = false;
    this.o.visible = false;
  }
  /**
   * Beside a thing: `at` is its middle, `far` how wide it is, `right` where the right of the picture is, and `tall` how
   * many pixels of the page the picture has. It is never smaller than can be read.
   */
  set(
    { name, at, far, show, up = far, over }: Tag,
    right: T.Vector3,
    cam: T.PerspectiveCamera,
    tall: number,
  ) {
    this.o.visible = show > 0.01;
    if (!this.o.visible) return;
    const made = this.#made[name] ?? written(name);
    this.#made[name] = made;
    const { map, fills } = made;
    const u = this.o.material.uniforms as { map: T.IUniform; show: T.IUniform };
    const d = at.distanceTo(cam.position),
      metre = tall / (2 * d * Math.tan((cam.fov * Math.PI) / 360)), // points of the screen to a metre there
      size = Math.min(Math.max(0.27, 15 / metre), Math.max(tall * 0.05, 15) / metre); // how high the letters stand
    u.map.value = map;
    u.show.value = show;
    this.o.scale.setScalar(size * (256 / 42));
    if (over !== undefined) return void this.o.position.copy(at).addScaledVector(UP, over);
    this.o.position.copy(at).addScaledVector(right, far + size * 1.25);
    // a name is always whole in the picture: where there is no room beside the thing it stands over it
    const half = this.o.scale.x * 0.5 * fills,
      end = new T.Vector3().copy(this.o.position).addScaledVector(right, half).project(cam).x;
    if (end > 0.95) {
      this.o.position.copy(at).addScaledVector(UP, up + size * 0.9);
      const over = new T.Vector3().copy(this.o.position).addScaledVector(right, half).project(cam).x - 0.95;
      if (over > 0)
        this.o.position.addScaledVector(right, -over * d * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect);
    }
  }
  dispose() {
    for (const made of Object.values(this.#made)) made?.map.dispose();
  }
}
