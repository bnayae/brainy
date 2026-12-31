import * as T from "three";
import { Far, out } from "./far";
import { at, block, chance, colour, contact, framed, type Kit, type Look, soft } from "./kit";
import { mirrored } from "./pictures";
import type { Show, Way, WayKind } from "./way";

/**
 * To the neighbourhood of geometry: a standing mirror. Its glass is made of triangles that are all the same, and each one
 * turns over together with its twin on the other side of the axis.
 */
const FOOT = 0.2;
/** The outline of the mirror, half as wide as `w`, and `h` high. */
const gem = (w: number, h: number, y = 0): [number, number][] => [
  [-w * 0.62, y],
  [w * 0.62, y],
  [w, y + h * 0.2],
  [w, y + h * 0.76],
  [0, y + h],
  [-w, y + h * 0.76],
  [-w, y + h * 0.2],
];

class Mirror implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #open = { value: 0 };
  /** The player in the mirror, and how a point of the glass gets onto that picture. */
  readonly #mine: T.IUniform<T.Texture | null> = { value: null };
  readonly #turned = { value: new T.Matrix4() };
  readonly #awake = { value: 0 };
  #target: T.WebGLRenderTarget | null = null;
  readonly #eye = new T.PerspectiveCamera();
  /** What lies before it, as it looks from the glass. */
  readonly shows;
  readonly #spill;
  readonly #dust;

  constructor(kit: Kit, far: Far, place: T.Matrix4) {
    const wood: Look = { map: kit.picture("wood"), size: [0.8, 0.8], turn: true, tint: "#b89a9c" };
    const stone: Look = { map: kit.picture("slab"), size: [1.3, 0.24], tint: "#c9c4d4" };
    const brass: Look = { tint: "#b98450", metal: 0.85 };
    const it = kit
      .solid()
      .add(block(2.75, 0.12, 0.95), stone, [0, 0.06, 0])
      .add(framed(gem(1, 2.62), gem(0.82, 2.28, 0.15), 0.12, 0.014), wood, [0, FOOT, -0.06])
      .add(
        framed(gem(0.86, 2.36, 0.115), gem(0.8, 2.24, 0.175), 0.15, 0.008),
        brass,
        [0, FOOT, -0.065],
        0.006,
      )
      // A triangle with equal sides stands on top, and the axis runs through it.
      .add(
        framed(
          [
            [-0.2, 0],
            [0.2, 0],
            [0, 0.346],
          ],
          [
            [-0.1, 0.055],
            [0.1, 0.055],
            [0, 0.23],
          ],
          0.05,
          0.014,
        ),
        brass,
        [0, 2.86, -0.025],
        0.007,
      )
      .add(block(0.026, 0.3, 0.05, 0.008), brass, [0, 3, 0], 0.005);
    // It hangs between two posts.
    const leg: [number, number][] = [
      [-0.42, 0],
      [0.42, 0],
      [0.34, 0.09],
      [0.06, 0.2],
      [-0.06, 0.2],
      [-0.34, 0.09],
    ];
    for (const x of [-1, 1])
      it.add(block(0.1, 1.78, 0.12, 0.02), wood, [x * 1.14, 1.05, 0])
        .add(new T.SphereGeometry(0.075, 16, 12), brass, [x * 1.14, 2.02, 0], 0.007)
        .add(
          new T.CylinderGeometry(0.035, 0.035, 0.16, 12),
          brass,
          [x * 1.06, 1.45, 0, 0, 0, Math.PI / 2],
          0.006,
        )
        .add(framed(leg, null, 0.1, 0.014).rotateY(Math.PI / 2), wood, [x * 1.14 - 0.05, 0.11, 0]);

    // The square is one picture, taken from here and turned over. Whoever stands before it is drawn into it live.
    this.shows = { url: mirrored, far: new Far(place, SEEN, 0, "#5a4a66") };
    const behind = out(this.shows.far);
    const glass = kit.pane(
      new T.ShapeGeometry(new T.Shape(gem(0.82, 2.28, 0.15).map(([a, b]) => new T.Vector2(a, b)))),
      `${Far.glsl}${behind.glsl}vec3 self(vec2 o){vec4 q=turned*vec4(vP,1.);vec4 m=texture2D(mine,q.xy/q.w+o);vec3 her=mix(m.rgb*12.92,1.055*pow(max(m.rgb,0.),vec3(1./2.4))-.055,step(.0031,m.rgb));return mix(seeOut(o),her,m.a*awake);}
void main(){vec2 p=vec2(abs(vO.x),vO.y);float S=.34;vec2 q=vec2(p.x/S,p.y/(S*.8660254));float row=floor(q.y),fy=fract(q.y),x=q.x+.5*mod(row,2.),up=1.,cx=floor(x),fx=fract(x);
 if(abs(fx-.5)*2.>1.-fy){up=0.;cx=floor(x+.5)+40.;fx=fract(x+.5);}
 float y=up>.5?fy:1.-fy,e=min(y*.866,((1.-y)*.5-abs(fx-.5))*.866)*S,key=hash(vec2(cx+3.,row+11.))*.55+.45*(p.x/.82),k=clamp((load*1.12-key)/.12,0.,1.);
 vec2 w=.0016*open*vec2(sin(vO.y*26.-time*7.),cos(vO.x*24.-time*6.))*exp(-abs(fract(time*.6)*1.8-length(vO.xy-vec2(0.,1.25)))*5.);
 vec3 a=self(w)*vec3(.86,.90,1.)+vec3(.015,.02,.04);a+=smoothstep(.02,.0,abs(fract(vO.x*.5+vO.y*.36+.1)-.5)-.055)*.10;
 vec3 c=mix(a,see(w+(1.-k)*.03*vec2(sign(vO.x),.4)),smoothstep(.5,.52,k));c+=glow*sin(k*3.14159)*.34;
 float line=smoothstep(.007,.002,e)*step(.001,k)*(1.-.85*smoothstep(.9,1.,k)*smoothstep(.7,1.,load))*(1.-open);c=mix(c,mix(glow,vec3(1.),.6),line*.9);
 c=mix(c,vec3(1.),smoothstep(.006,.0015,abs(vO.x))*near*(1.-open)*.9);c+=glow*exp(-abs(vO.x)*30.)*near*.35*(1.-open)*(.7+.3*sin(time*3.));gl_FragColor=vec4(c,1.);}`,
      {
        ...far.uniforms,
        near: this.#near,
        load: this.#load,
        open: this.#open,
        ...behind.uniforms,
        mine: this.#mine,
        turned: this.#turned,
        awake: this.#awake,
        glow: { value: colour("#bfe3ff") },
      },
    );
    this.#spill = kit.spill(0.9, 4, "#cfe6ff");
    this.#spill.mesh.position.z = 0.5;
    this.#dust = kit.sparks(
      46,
      (i, t) => {
        const q = (t * 0.25 + chance(i)) % 1;
        const much = this.#near.value * Math.sin(q * Math.PI) * (0.25 + 0.75 * this.#load.value);
        return [(chance(i, 2) - 0.5) * 1.9, 0.3 + chance(i, 3) * 2.2 + q * 0.3, 0.1 + q * 0.9, much];
      },
      "#d8ecff",
      0.035,
    );
    this.group.add(
      it.build(),
      at(glass, 0, FOOT, 0.02),
      at(contact(3.4, 1.7), 0, 0.012, 0.1),
      this.#spill.mesh,
      this.#dust.mesh,
    );
  }
  look(gl: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera) {
    const { width, height } = gl.getDrawingBufferSize(size).multiplyScalar(0.5).floor();
    this.#target ??= new T.WebGLRenderTarget(1, 1, { samples: 2 });
    this.#target.setSize(width, height);
    // The camera on the other side of the glass. It is turned over twice, so the triangles keep facing the right way.
    const m = this.#eye;
    const w = this.group.matrixWorld;
    m.matrixAutoUpdate = false;
    m.matrixWorldAutoUpdate = false;
    m.matrixWorld
      .copy(w)
      .multiply(OVER)
      .multiply(back.copy(w).invert())
      .multiply(eye.matrixWorld)
      .multiply(ASIDE);
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(eye.projectionMatrix);
    m.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
    m.layers.set(1);
    this.#turned.value.copy(HALF).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const alpha = gl.getClearAlpha();
    gl.setClearAlpha(0);
    gl.setRenderTarget(this.#target);
    gl.clear();
    gl.render(scene, m);
    gl.setRenderTarget(null);
    gl.setClearAlpha(alpha);
    this.#mine.value = this.#target.texture;
    this.#awake.value = 1;
  }
  forget() {
    this.#target?.dispose();
    this.#target = null;
    this.#mine.value = null;
    this.#awake.value = 0;
  }
  step({ t, dt, near, load, open, calm, pixels }: Show) {
    this.shows.far.step(dt);
    this.#near.value = near;
    this.#load.value = load;
    this.#open.value = calm ? 0 : open;
    this.#spill.power = 0.08 * near + 0.5 * load;
    this.#dust.step(t, pixels, !calm && near > 0.02);
  }
}

const HALF = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const [OVER, ASIDE] = [new T.Matrix4().makeScale(1, 1, -1), new T.Matrix4().makeScale(-1, 1, 1)];
const back = new T.Matrix4();
const size = new T.Vector2();
/** Where the picture of the square was taken from (packages/world/model/arrivals.ts). */
const SEEN = { high: 1.5, back: 0, tilt: 0, deep: 14, tall: 0.9, wide: 1.28 };

export const kind: WayKind = {
  pictures: ["wood", "slab"],
  light: "#bfe3ff",
  hole: [1.45, 0.8],
  stand: [-0.72, 2.1],
  tall: { from: [-0.14, 2.05, 6.6], to: [0, 1.5, 0], fov: 60 },
  wide: { from: [-0.4, 1.85, 5.4], to: [0, 1.5, -0.5], fov: 46 },
  beyond: 3.4,
  least: 4,
  stops: [[0, 0, 1.38, 0.48, 2.9]],
  sign: [0, 0, -0.5],
  step: (k, [x, z]) => {
    const far = z + (-3.4 - z) * k;
    return {
      x: x * (1 - soft(0, 0.45, k)),
      // Over the stone at its foot, and over the frame.
      y: 0.36 * soft(0.75, 0.35, far) * soft(-0.9, -0.35, far),
      z: far,
    };
  },
  build: (kit, far, place) => new Mirror(kit, far, place),
};
