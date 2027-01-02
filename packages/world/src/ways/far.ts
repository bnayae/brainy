import * as T from "three";
import { colour, type Kit } from "./kit";
import { type Arrival, FAR } from "./way";

/**
 * The street behind a way through. It is one picture, taken from where the camera stands once one has arrived, and it has
 * a depth of its own: what is low lies on the ground of that street, and the rest stands as far away as its houses. So it
 * moves as it should while one walks up, and at the end it is exactly what the street itself shows. Beyond its edge its
 * colours go on, softly.
 */
const SEE = `
vec2 where(vec3 p){vec3 e=(seen*vec4(cameraPosition,1.)).xyz,d=normalize(mat3(seen)*(p-cameraPosition));
 float t=d.z<-.001?(-deep-e.z)/d.z:90.;if(d.y<-.001)t=min(t,-e.y/d.y);vec3 v=e+d*clamp(t,0.,90.)-vec3(0.,eye.x,eye.y);
 float s=sin(eye.z),c=cos(eye.z);float ahead=max(.35,-v.y*s-v.z*c);return .5+.5*vec2(v.x,v.y*c-v.z*s)/(ahead*wide);}
vec3 look(vec2 u){vec2 k=clamp(u,0.,1.),out_=u-k;vec3 c=texture2D(view,k-out_*.3,min(6.,length(out_)*45.)).rgb;return mix(light*(.5+.25*vn(u*5.+time*.3)),c,come);}
vec3 see(vec2 off){return look(where(vP)+off);}
`;

/** The camera of the town: how low it is right behind the player, and how high the point is that it looks at. */
const [LOW, LOOK] = [1.55, 2.07];

/** Where the camera stands behind whoever arrived, and how far down it looks. On a wide screen it follows more closely. */
export function behind(a: Arrival, upright: boolean) {
  const near = upright ? 1 : FAR.wide / FAR.tall;
  const [high, back] = [LOW + (a.high - LOW) * near, a.back * near];
  return { high, back, tilt: upright ? a.tilt : Math.atan2(high - LOOK, back + 2) };
}

export class Far {
  /** What the shader of an opening needs to show it: \`see(offset)\`, and \`look(where(point))\`. */
  readonly uniforms: Record<string, T.IUniform>;
  static readonly glsl = SEE;
  readonly #arrival: Arrival;
  readonly #place = new T.Matrix4();

  /** `place`: from the way through to the world. One ends `beyond` metres behind it. */
  constructor(place: T.Matrix4, arrival: Arrival, beyond: number, light: string) {
    this.#arrival = arrival;
    this.#place.copy(place).multiply(new T.Matrix4().makeTranslation(0, 0, -beyond));
    this.uniforms = {
      view: { value: null },
      come: { value: 0 },
      light: { value: colour(light) },
      seen: { value: this.#place.clone().invert() },
      eye: { value: new T.Vector3(arrival.high, arrival.back, arrival.tilt) },
      deep: { value: arrival.deep },
      wide: { value: new T.Vector2(arrival.wide * arrival.tall, arrival.tall) },
    };
  }
  show(view: T.Texture) {
    (this.uniforms.view as T.IUniform).value = view;
  }
  /** Lets go of the picture. Only light is left. */
  forget() {
    const { view, come } = this.uniforms as { view: T.IUniform<T.Texture | null>; come: T.IUniform<number> };
    view.value?.dispose();
    view.value = null;
    come.value = 0;
  }
  step(dt: number) {
    const come = this.uniforms.come as T.IUniform<number>;
    if (this.uniforms.view?.value) come.value = Math.min(1, come.value + dt * 2.5);
  }
  /** Where the camera ends up: exactly where the picture was taken. */
  eye(out: T.PerspectiveCamera, upright: boolean) {
    const { high, back, tilt } = behind(this.#arrival, upright);
    out.matrixAutoUpdate = true;
    new T.Matrix4()
      .multiplyMatrices(this.#place, new T.Matrix4().makeRotationX(-tilt).setPosition(0, high, back))
      .decompose(out.position, out.quaternion, out.scale);
  }
}

/** The same once more under other names, for a shader that shows two of them: `seeOut` instead of `see`, and so on. */
export function out(far: Far): { glsl: string; uniforms: Record<string, T.IUniform> } {
  const own = /\b(view|come|light|seen|eye|deep|wide|where|look|see)\b/g;
  return {
    glsl: SEE.replace(own, "$1Out"),
    uniforms: Object.fromEntries(Object.entries(far.uniforms).map(([k, u]) => [`${k}Out`, u])),
  };
}

/** The new street opens over the whole picture, from the opening out. */
export class Iris {
  readonly #scene = new T.Scene();
  readonly #mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u: Record<"middle" | "r" | "shape" | "back", T.IUniform>;

  constructor(kit: Kit, far: Far, rim: string) {
    this.#u = {
      middle: { value: new T.Vector2() },
      r: { value: 0 },
      shape: { value: 1 },
      back: { value: new T.Matrix4() },
    };
    this.#mesh = kit.pane(
      new T.PlaneGeometry(2, 2),
      `${Far.glsl}void main(){vec2 d=(vU-middle)*vec2(shape,1.);float l=length(d)+.05*r*(vn(vec2(atan(d.y,d.x)*3.,time*1.4))-.5);float in_=1.-smoothstep(r-.004,r,l),edge=exp(-abs(l-r)*26.)*smoothstep(2.2,.6,r);gl_FragColor=vec4(mix(see(vec2(0.)),mix(rim,vec3(1.),.5),edge*.75),max(in_,edge*.8));}`,
      { ...far.uniforms, ...this.#u, rim: { value: colour(rim) } },
      {
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader:
          "uniform mat4 back;varying vec3 vP,vO,vN;varying vec2 vU;void main(){vU=uv;vO=vN=vec3(0.);vec4 w=back*vec4(position.xy,.5,1.);vP=w.xyz/w.w;gl_Position=vec4(position.xy,0.,1.);}",
      },
    );
    this.#mesh.frustumCulled = false;
    this.#scene.add(this.#mesh);
  }
  get scene() {
    return this.#scene;
  }
  /** `much` from 0 to 1. `at` is the middle of the opening in the world, and `wide` how far its edge is from there. */
  draw(gl: T.WebGLRenderer, eye: T.PerspectiveCamera, at: T.Vector3, wide: number, much: number) {
    if (much <= 0) return;
    const m = at.clone().project(eye);
    const far = Math.max(0.3, eye.position.distanceTo(at));
    const from = (wide / far / Math.tan((eye.fov * Math.PI) / 360)) * 0.5;
    this.#u.middle.value.set(m.x * 0.5 + 0.5, m.y * 0.5 + 0.5);
    this.#u.shape.value = eye.aspect;
    const all = Math.max(1, eye.aspect) * 1.7;
    this.#u.r.value = from + (all - from) * much * much;
    this.#u.back.value.multiplyMatrices(eye.matrixWorld, eye.projectionMatrixInverse);
    gl.render(this.#scene, eye);
  }
  dispose() {
    this.#mesh.geometry.dispose();
    this.#mesh.material.dispose();
  }
}
