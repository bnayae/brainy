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
export const LIGHT = new T.Vector3(-0.45, 0.75, 0.55).normalize();
/** How wide the line of ink is around them, in shares of half the picture's height. */
export const INK = 0.0042;
const UP = new T.Vector3(0, 1, 0);
const place = new T.Matrix4();
const back = new T.Matrix4();
const spin = new T.Quaternion();
/** Where a point of it is for the camera, also when it is one of some. */
const HERE =
  "mat4 m=modelViewMatrix;\n#ifdef USE_INSTANCING\nm=m*instanceMatrix;\n#endif\nvec3 N=normalize(mat3(m)*normal);";
/** How a model is painted, in the two tones of the characters, and the line of ink around it. */
export const solid = {
  vertex: `varying vec2 q;varying vec3 n,e;void main(){${HERE}q=uv;n=N;vec4 p=m*vec4(position,1.);e=-p.xyz;gl_Position=projectionMatrix*p;}`,
  fragment: `uniform sampler2D map;uniform vec3 light;uniform float pale,dark;varying vec2 q;varying vec3 n,e;
void main(){vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),E=normalize(e),c=texture2D(map,q).rgb;
 float l=dot(N,light),a=smoothstep(-.06,.1,l),b=smoothstep(.62,.74,l);
 vec3 k=mix(c*vec3(.6,.5,.62)+vec3(.015,0.,.03),c*vec3(1.05,.99,.9),a);
 k=mix(k,min(vec3(1.),c*vec3(1.16,1.1,.98)+.03),b);
 k+=vec3(1.,.78,.5)*smoothstep(.7,.86,1.-max(0.,dot(N,E)))*smoothstep(-.3,.3,N.x+N.y*.4)*.16;
 k+=vec3(1.,.95,.85)*smoothstep(.965,.985,dot(N,normalize(light+E)))*.16;
 k*=mix(vec3(1.),vec3(.5,.54,.64),dark);
 gl_FragColor=vec4(mix(k,vec3(dot(k,vec3(.3,.59,.11)))*.5+vec3(.34,.31,.28),pale),1.);}`,
};
export const ink = {
  vertex: `uniform float wide;void main(){${HERE}vec4 p=projectionMatrix*m*vec4(position,1.);p.xy+=normalize(N.xy+1e-5)*wide*p.w*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.);p.z+=.0006*p.w;gl_Position=p;}`,
  fragment: "void main(){gl_FragColor=vec4(.17,.1,.08,1.);}",
};
/** A thing of a shelf as a model, in the two tones and the ink of the characters. It hangs by its middle, one metre big. */
export class Model {
  readonly mesh = new T.Group();
  readonly #body: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #ink: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #map = { value: null as T.Texture | null };
  /** How pale it is, from 0 to 1. */
  readonly pale = { value: 0 };
  /** How dark it is, like a cloud with rain in it. */
  readonly dark = { value: 0 };

  constructor() {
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
        uniforms: { map: this.#map, pale: this.pale, dark: this.dark, light: { value: LIGHT } },
        vertexShader: solid.vertex,
        fragmentShader: solid.fragment,
      }),
    );
    this.#ink = new T.Mesh(
      none,
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { wide: { value: INK } },
        vertexShader: ink.vertex,
        fragmentShader: ink.fragment,
      }),
    );
    this.mesh.add(this.#body, this.#ink);
  }
  get parts() {
    return [this.#body, this.#ink];
  }
  /** Answers with how big it is, so that whatever its shape is it can fill as much of its place. */
  lay(shape: T.BufferGeometry, map: T.Texture): T.Vector3 {
    this.#map.value = map;
    this.#body.geometry = shape;
    this.#ink.geometry = shape;
    const box = shape.boundingBox as T.Box3;
    for (const m of [this.#body, this.#ink]) box.getCenter(m.position).negate();
    return box.getSize(new T.Vector3());
  }
}
/** The same thing in some places at once, in one go. */
export class Many {
  readonly mesh = new T.Group();
  readonly #model = new Model();
  readonly #all: T.InstancedMesh[];
  readonly #middle = new T.Vector3();
  #fits = 1;
  /** How high it is, when its biggest side is 1. */
  tall = 1;

  constructor(n: number) {
    this.#all = this.#model.parts.map((m) => {
      const o = new T.InstancedMesh(m.geometry, m.material, n);
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      o.frustumCulled = false;
      return o;
    });
    this.mesh.add(...this.#all);
    for (let i = 0; i < n; i++) this.put(i, [0, 0, 0], 0, 0);
  }
  lay(shape: T.BufferGeometry, map: T.Texture) {
    const { x, y, z } = this.#model.lay(shape, map);
    (shape.boundingBox as T.Box3).getCenter(this.#middle);
    this.#fits = 1 / Math.max(x, y, z);
    this.tall = y * this.#fits;
    for (const o of this.#all) o.geometry = shape;
  }
  /** `at`: its middle. `size`: of its biggest side, in metres. */
  put(i: number, at: readonly [x: number, y: number, z: number], turn: number, size: number) {
    const k = size * this.#fits;
    place.compose(new T.Vector3(...at), spin.setFromAxisAngle(UP, turn), new T.Vector3(k, k, k));
    place.multiply(back.makeTranslation(-this.#middle.x, -this.#middle.y, -this.#middle.z));
    for (const o of this.#all) o.setMatrixAt(i, place);
  }
  /** All of them stand in their places, so pale. */
  done(pale = 0) {
    this.#model.pale.value = pale;
    for (const o of this.#all) o.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    for (const o of this.#all) o.dispose();
  }
}
/** A good as a model. In the circle it lies flat on its back, like a picture of itself. */
export class Solid extends Good {
  readonly mesh = new T.Group();
  readonly #model = new Model();
  #fits = 1;

  constructor(at: readonly [x: number, z: number]) {
    super(at);
    this.mesh.add(this.#model.mesh);
    this.mesh.visible = false;
  }
  lay(shape: T.BufferGeometry, map: T.Texture) {
    const { x, y, z } = this.#model.lay(shape, map);
    this.#fits = 0.96 / Math.max(x, y, 0.8 * z);
    this.anew();
  }
  protected put(
    [x, y, z]: readonly [number, number, number],
    size: number,
    { show, lies, go, beat }: { show: number; lies: number; go: number; beat: number },
  ) {
    this.mesh.visible = show > 0.02;
    // What was wrong goes pale and steps back. It doesn't turn to glass, because one would see into it.
    this.#model.pale.value = 1 - T.MathUtils.smoothstep(show, this.dim, 1);
    const k = size * this.#fits * T.MathUtils.lerp(0.55, 1, Math.min(1, show)) * Math.min(1, show * 4);
    this.mesh.position.set(x, T.MathUtils.lerp(y, 0.06, lies), z);
    this.mesh.rotation.x = (-Math.PI / 2) * lies;
    this.#model.mesh.rotation.y = 0.42 * Math.sin(beat * 0.9) * (1 - lies) + go * 2 * Math.PI;
    this.mesh.scale.set(k * (1 + 0.25 * lies), k * (1 + 0.25 * lies), k * T.MathUtils.lerp(1, 0.06, lies));
  }
}
