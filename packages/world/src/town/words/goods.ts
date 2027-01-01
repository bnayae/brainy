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
abstract class Good {
  #at: readonly [x: number, z: number];
  #to: readonly [x: number, y: number, z: number] | null = null;
  /** Since it was given, in seconds. */
  #t = 0;
  #beat: number;
  /** From 0, standing over its circle, to 1, lying in it. */
  #lies = 0;
  #show = 0;
  /** How wide it is, in metres. */
  size = 0.98;
  /** It stands on the ground and doesn't float. */
  still = false;
  /** How much of it one sees while it isn't there yet. */
  dim = 0.25;
  /** How high its middle is over the ground. */
  high = 0.72;

  constructor(at: readonly [x: number, z: number]) {
    this.#at = at;
    this.#beat = at[0];
  }
  /** `show`: how much of it is there. `beat`: seconds that it is alive. */
  protected abstract put(
    at: readonly [x: number, y: number, z: number],
    size: number,
    now: { show: number; lies: number; go: number; beat: number },
  ): void;
  protected anew() {
    this.#show = 0;
    this.#lies = 0;
    this.#to = null;
  }
  /** Its circle is somewhere else from now on. */
  stand(x: number, z: number) {
    this.#at = [x, z];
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
    this.#show += ((to ? 1 : shown ? (off ? this.dim : 1) : 0) - this.#show) * k;
    const go = to ? (calm ? 1 : T.MathUtils.smootherstep(this.#t, 0.1, 1.15)) : 0;
    const [x, z] = this.#at;
    const high =
      T.MathUtils.lerp(this.high, 0.2, this.#lies) + (this.still ? 0 : 0.035 * Math.sin(this.#beat * 2.1));
    const [tx, ty, tz] = to ?? [x, high, z];
    const at = [
      T.MathUtils.lerp(x, tx, go),
      T.MathUtils.lerp(high, ty, go) + Math.sin(go * Math.PI) * 1.1,
      T.MathUtils.lerp(z, tz, go),
    ] as const;
    this.put(at, this.size * T.MathUtils.lerp(1, 0.8, go), {
      show: this.#show,
      lies: this.#lies,
      go,
      beat: this.#beat,
    });
  }
}
/** As a picture that looks at whoever plays. In the circle its picture is painted instead (`Choice.lies`). */
export class Goods extends Good {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #on = { value: new T.Vector4() };
  readonly #seen = { value: 0 };

  constructor(map: T.Texture | null, at: readonly [x: number, z: number]) {
    super(at);
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: map }, on: this.#on, show: this.#seen },
        vertexShader:
          "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform sampler2D map;uniform vec4 on;uniform float show;varying vec2 q;void main(){vec4 t=texture2D(map,on.xy+q*on.zw);gl_FragColor=vec4(t.rgb,t.a*show);}",
      }),
    );
    this.mesh.renderOrder = 21;
    this.mesh.visible = false;
  }
  /** `map`: from another painting than before. */
  lay(on: readonly [number, number, number, number], map?: T.Texture) {
    this.#on.value.set(...on);
    if (map) (this.mesh.material.uniforms.map as { value: T.Texture }).value = map;
    this.anew();
  }
  protected put(
    at: readonly [number, number, number],
    size: number,
    { show, lies }: { show: number; lies: number },
  ) {
    this.#seen.value = show * (1 - lies);
    this.mesh.visible = this.#seen.value > 0.01;
    this.mesh.position.set(...at);
    this.mesh.scale.setScalar(size * (1 - 0.35 * lies));
  }
}

/** The sun of the things is to the left over whoever looks, as in the street. */
const LIGHT = new T.Vector3(-0.45, 0.75, 0.55).normalize();
/** How wide the line of ink is around them, in shares of half the picture's height. */
const INK = 0.0042;
/**
 * The same as a model, in the two tones and the ink of the characters. In the circle it lies flat on its back, like a
 * picture of itself.
 */
export class Solid extends Good {
  readonly mesh = new T.Group();
  readonly #turn = new T.Group();
  readonly #body: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #ink: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #map = { value: null as T.Texture | null };
  readonly #pale = { value: 0 };
  /** It fills as much of its place whatever its shape is. */
  #fits = 1;

  constructor(at: readonly [x: number, z: number]) {
    super(at);
    // Until it is given a shape it is one point, so that the graphics chip knows its programs from the beginning.
    const none = new T.BufferGeometry();
    for (const [name, n] of [
      ["position", 3],
      ["normal", 3],
      ["uv", 2],
    ] as const)
      none.setAttribute(name, new T.Float32BufferAttribute(new Float32Array(n * 3), n));
    this.#body = new T.Mesh(
      none,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { map: this.#map, pale: this.#pale, light: { value: LIGHT } },
        vertexShader:
          "varying vec2 q;varying vec3 n,e;void main(){q=uv;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);e=-p.xyz;gl_Position=projectionMatrix*p;}",
        fragmentShader: `uniform sampler2D map;uniform vec3 light;uniform float pale;varying vec2 q;varying vec3 n,e;
void main(){vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),E=normalize(e),c=texture2D(map,q).rgb;
 float l=dot(N,light),a=smoothstep(-.06,.1,l),b=smoothstep(.62,.74,l);
 vec3 k=mix(c*vec3(.6,.5,.62)+vec3(.015,0.,.03),c*vec3(1.05,.99,.9),a);
 k=mix(k,min(vec3(1.),c*vec3(1.16,1.1,.98)+.03),b);
 k+=vec3(1.,.78,.5)*smoothstep(.7,.86,1.-max(0.,dot(N,E)))*smoothstep(-.3,.3,N.x+N.y*.4)*.16;
 k+=vec3(1.,.95,.85)*smoothstep(.965,.985,dot(N,normalize(light+E)))*.16;
 gl_FragColor=vec4(mix(k,vec3(dot(k,vec3(.3,.59,.11)))*.5+vec3(.34,.31,.28),pale),1.);}`,
      }),
    );
    this.#ink = new T.Mesh(
      none,
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { wide: { value: INK } },
        vertexShader:
          "uniform float wide;void main(){vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);p.xy+=normalize(n.xy+1e-5)*wide*p.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.);p.z+=.0006*p.w;gl_Position=p;}",
        fragmentShader: "void main(){gl_FragColor=vec4(.17,.1,.08,1.);}",
      }),
    );
    this.#turn.add(this.#body, this.#ink);
    this.mesh.add(this.#turn);
    this.mesh.visible = false;
  }
  lay(shape: T.BufferGeometry, map: T.Texture) {
    this.#map.value = map;
    this.#body.geometry = shape;
    this.#ink.geometry = shape;
    const { min, max } = shape.boundingBox as T.Box3;
    this.#fits = 0.96 / Math.max(max.x - min.x, max.y - min.y, 0.8 * (max.z - min.z));
    for (const m of [this.#body, this.#ink])
      m.position.set(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2);
    this.anew();
  }
  protected put(
    [x, y, z]: readonly [number, number, number],
    size: number,
    { show, lies, go, beat }: { show: number; lies: number; go: number; beat: number },
  ) {
    this.mesh.visible = show > 0.02;
    // What was wrong goes pale and steps back. It doesn't turn to glass, because one would see into it.
    this.#pale.value = 1 - T.MathUtils.smoothstep(show, this.dim, 1);
    const k = size * this.#fits * T.MathUtils.lerp(0.55, 1, Math.min(1, show)) * Math.min(1, show * 4);
    this.mesh.position.set(x, T.MathUtils.lerp(y, 0.06, lies), z);
    this.mesh.rotation.x = (-Math.PI / 2) * lies;
    this.#turn.rotation.y = 0.42 * Math.sin(beat * 0.9) * (1 - lies) + go * 2 * Math.PI;
    this.mesh.scale.set(k * (1 + 0.25 * lies), k * (1 + 0.25 * lies), k * T.MathUtils.lerp(1, 0.06, lies));
  }
}
