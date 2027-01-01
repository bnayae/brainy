import * as T from "three";
import { GOODS, type Thing } from "./pack";

const [ACROSS, DOWN] = GOODS;
/** Where a thing is in the painting of all of them: from u, from v, how wide and how high. */
export const pictureOf = ({ at: [column, row] }: Thing) =>
  [column / ACROSS, 1 - (row + 1) / DOWN, 1 / ACROSS, 1 / DOWN] as const;
/** A painting to cut from, before the graphics chip has it and the picture itself is let go of. */
export function held(map: T.Texture) {
  const image = map.image as ImageBitmap;
  const canvas = Object.assign(document.createElement("canvas"), {
    width: image.width,
    height: image.height,
  });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.translate(0, image.height);
  c.scale(1, -1);
  c.drawImage(image, 0, 0);
  return canvas;
}
/** A word of the language inside a Hebrew sentence keeps its own direction. */
export const own = (text: string) => `\u2066${text}\u2069`;

/** A thing that stands over its circle, lies down in it under whoever steps there, and goes to where it is given. */
export class Goods {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #on = { value: new T.Vector4() };
  readonly #show = { value: 0 };
  readonly #at: readonly [x: number, z: number];
  #to: readonly [x: number, y: number, z: number] | null = null;
  /** Since it was given, in seconds. */
  #t = 0;
  #beat: number;
  /** From 0, standing over its circle, to 1, lying in it. */
  #lies = 0;
  /** How wide it is, in metres. */
  size = 0.98;
  /** How much of it one sees while it isn't there yet. */
  dim = 0.25;
  /** How high its middle is over the ground. */
  high = 0.72;

  constructor(map: T.Texture, at: readonly [x: number, z: number]) {
    this.#at = at;
    this.#beat = at[0];
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: map }, on: this.#on, show: this.#show },
        vertexShader:
          "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform sampler2D map;uniform vec4 on;uniform float show;varying vec2 q;void main(){vec4 t=texture2D(map,on.xy+q*on.zw);gl_FragColor=vec4(t.rgb,t.a*show);}",
      }),
    );
    this.mesh.renderOrder = 21;
    this.mesh.visible = false;
  }
  lay(on: readonly [number, number, number, number]) {
    this.#on.value.set(...on);
    this.#show.value = 0;
    this.#to = null;
  }
  give(to: readonly [x: number, y: number, z: number]) {
    this.#to = to;
    this.#t = 0;
  }
  step(dt: number, { shown, off, inside }: { shown: boolean; off: boolean; inside: boolean }, calm: boolean) {
    const to = this.#to;
    if (to) this.#t += dt;
    this.#beat += calm ? 0 : dt;
    const k = calm ? 1 : 1 - Math.exp(-dt * 8);
    this.#lies += ((inside && !to ? 1 : 0) - this.#lies) * k;
    const show = to ? 1 : shown ? (off ? this.dim : 1) * (1 - this.#lies) : 0;
    this.#show.value += (show - this.#show.value) * k;
    this.mesh.visible = this.#show.value > 0.01;
    const go = to ? (calm ? 1 : T.MathUtils.smootherstep(this.#t, 0.1, 1.15)) : 0;
    const [x, z] = this.#at;
    const high = T.MathUtils.lerp(this.high, 0.2, this.#lies) + 0.035 * Math.sin(this.#beat * 2.1);
    const [tx, ty, tz] = to ?? [x, high, z];
    this.mesh.position.set(
      T.MathUtils.lerp(x, tx, go),
      T.MathUtils.lerp(high, ty, go) + Math.sin(go * Math.PI) * 1.1,
      T.MathUtils.lerp(z, tz, go),
    );
    this.mesh.scale.setScalar(this.size * T.MathUtils.lerp(1, 0.8, go) * (1 - 0.35 * this.#lies));
  }
}
