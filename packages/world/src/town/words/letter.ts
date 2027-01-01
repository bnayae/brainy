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
/** It lands so many times as big as the letters beside it, and in so many seconds it is as small as they are. */
const LANDS = 3.2;
const SETTLES = 0.55;
const LINES = `varying vec2 q;void main(){q=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
/** Something flat in the colour of the letter that looks at whoever plays. */
const flat = (fragmentShader: string) => {
  const m = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      uniforms: {
        t: { value: 0 },
        show: { value: 0 },
        ink: { value: new T.Color(ENDS).convertLinearToSRGB() },
      },
      vertexShader: LINES,
      fragmentShader: `uniform float t,show;uniform vec3 ink;varying vec2 q;${fragmentShader}`,
    }),
  );
  m.visible = false;
  return m;
};

/** A round letter s: half of a circle and a bit more, and the same again the other way. */
function shaped(): T.BufferGeometry {
  const [r, thick] = [0.24, 0.092];
  const line: [x: number, y: number, nx: number, ny: number][] = [];
  const arc = (y: number, from: number, to: number, way: number) => {
    for (let i = 0; i <= 18; i++) {
      const a = T.MathUtils.degToRad(from + ((to - from) * i) / 18);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      line.push([1.36 * r * c, y + r * s, c * way, s * way]);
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
  /**
   * The lines of a page under it and over it, as where one learns to write: a small letter stands on the line and comes
   * only to the middle one. And around its gap a soft light that beats.
   */
  readonly lines = flat(`void main(){float x=abs(q.x),p=fwidth(q.y);
 float ends=smoothstep(1.,.72,x);
 float low=smoothstep(.035+p,.035,abs(q.y+.62)),mid=smoothstep(.02+p,.02,abs(q.y-.04))*step(.45,fract(q.x*4.5)),top=smoothstep(.028+p,.028,abs(q.y-.7));
 float dark=smoothstep(.16,.02,min(abs(q.y+.62),min(abs(q.y-.04),abs(q.y-.7))))*.45;
 float a=max(low,max(mid*.9,top*.75))*ends*show;float b=max(a,dark*ends*show);gl_FragColor=vec4(vec3(1.,.98,.92)*a,b);}`);
  readonly light = flat(`void main(){vec2 d=abs(q*2.1)-vec2(.62,.72);
 float r=length(max(d,0.))+min(max(d.x,d.y),0.)-.28,p=fwidth(r),beat=.5+.5*sin(t*4.);
 float line=smoothstep(.1+p,.1-p,abs(r)),glow=exp(-max(r,0.)*4.5)*(.35+.5*beat)*smoothstep(1.,.75,max(abs(q.x),abs(q.y))),in_=smoothstep(p,-p,r)*.28;
 float a=max(line*(.75+.25*beat),max(glow,in_))*show;gl_FragColor=vec4(ink*a,a*.85);}`);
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
    // Only what is drawn with the words can stand before them.
    for (const { material } of this.#model.parts) material.transparent = true;
    this.#high = this.#model.lay(this.#shape, this.#map).y;
    this.mesh.add(this.#model.mesh);
    this.mesh.visible = false;
    this.lines.renderOrder = 4;
    this.light.renderOrder = 25;
    this.light.material.depthTest = false;
    this.light.frustumCulled = false;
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
  step(
    dt: number,
    gap: { at: T.Vector3; tall: number; wide: number },
    cam: T.PerspectiveCamera,
    calm: boolean,
  ): boolean {
    this.mesh.visible = this.#is !== "away";
    this.#around(dt, gap, cam, calm);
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
      tall = T.MathUtils.lerp(TALL * 0.86, gap.tall * LANDS, go);
      if (go === 1) {
        this.#goes("in");
        came = true;
      }
    } else {
      at.copy(gap.at);
      tall =
        gap.tall * T.MathUtils.lerp(LANDS, 1, calm ? 1 : T.MathUtils.smootherstep(this.#t, 0.12, SETTLES));
      if (this.#t > SETTLES) this.away();
    }
    this.#big = this.#is === "lies" || this.#is === "held" ? this.#big + (tall - this.#big) * k : tall;
    this.mesh.scale.setScalar(this.#big / this.#high);
    // It looks at whoever plays, so that it is always read as a letter.
    this.mesh.quaternion.copy(cam.quaternion);
    this.#model.mesh.rotation.y = turn;
    this.#front(this.#is === "flies" || this.#is === "in");
    return came;
  }
  #around(
    dt: number,
    gap: { at: T.Vector3; tall: number; wide: number },
    cam: T.PerspectiveCamera,
    calm: boolean,
  ) {
    const soft = (m: typeof this.lines, on: boolean) => {
      const { show, t } = m.material.uniforms as { show: { value: number }; t: { value: number } };
      show.value += ((on ? 1 : 0) - show.value) * (calm ? 1 : 1 - Math.exp(-dt * 9));
      if (!calm) t.value += dt;
      m.visible = show.value > 0.01;
      m.quaternion.copy(cam.quaternion);
    };
    soft(this.lines, this.#is === "lies");
    soft(this.light, this.#is === "lies" || this.#is === "held" || this.#is === "flies");
    if (this.#is === "lies") this.lines.position.copy(this.mesh.position);
    this.lines.scale.set(TALL * 1.75, TALL * 1.52, 1);
    this.light.position.copy(gap.at);
    this.light.scale.set(gap.wide * 3.1, gap.tall * 3.1, 1);
  }
  /** On its way to the sentence, and in it, it stands before the words. */
  #front(on: boolean) {
    for (const m of this.#model.parts) m.renderOrder = on ? 26 : 0;
  }
  dispose() {
    for (const m of [this.lines, this.light]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.#shape.dispose();
    this.#map.dispose();
  }
}
