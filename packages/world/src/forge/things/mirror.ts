import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LINE, METAL, TONES, turned } from "./metal";

/** The disc from its middle to its rim and round to the back: how far out, and how high towards whoever looks. */
const DISC = [
  [0, 0.03],
  [0.8, 0.03],
  [0.84, 0.035],
  [0.86, 0.06],
  [0.92, 0.07],
  [0.97, 0.05],
  [1, 0],
  [0.97, -0.05],
  [0.92, -0.06],
  [0.88, -0.055],
  [0.86, -0.045],
  [0, -0.045],
] as const;
/** Its foot, under the disc. */
const STEM = [
  [0, 0.06],
  [0.045, 0.05],
  [0.05, -0.02],
  [0.1, -0.05],
  [0.1, -0.09],
  [0.05, -0.12],
  [0.055, -0.34],
  [0.1, -0.38],
  [0.1, -0.42],
  [0.06, -0.45],
  [0.16, -0.53],
  [0.34, -0.58],
  [0.38, -0.61],
  [0.38, -0.65],
  [0.3, -0.66],
  [0, -0.66],
] as const;
/** How far its foot reaches under the middle of the disc. */
export const DEEP = 0.97 + 0.66;
/** How far out it is polished. */
const FACE = 0.845;
/** How far its face leans back, so that one sees a face in it and not a belt. */
const LEANS = 0.09;
/** One picture is so many points wide and high. */
const SHARP = 384;
/** The place, and whoever plays. */
const BOTH: readonly number[] = [0, 1];
const HALF = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const [OVER, ASIDE] = [new T.Matrix4().makeScale(1, 1, -1), new T.Matrix4().makeScale(-1, 1, 1)];

/**
 * What a flat mirror shows: the place as it is seen from behind the glass, and nothing that stands behind it. Only the
 * piece that the mirror covers is painted, so that a small picture is sharp. `turned` brings a point of the world onto it.
 */
export class Seen {
  readonly turned = { value: new T.Matrix4() };
  readonly place = { value: null as T.Texture | null };
  /** Whoever plays, on a picture of its own: characters are painted in other colours than the place (ways/mirror.ts). */
  readonly player = { value: null as T.Texture | null };
  readonly camera = new T.PerspectiveCamera();
  #targets: T.WebGLRenderTarget[] = [];
  /** How `turned` was when each of the two was painted. By it each stays where it is in the glass until the next time. */
  readonly when = [0, 1].map(() => ({ value: new T.Matrix4() })) as [T.IUniform, T.IUniform];
  #count = 0;
  #old = Number.POSITIVE_INFINITY;

  constructor() {
    this.camera.matrixAutoUpdate = this.camera.matrixWorldAutoUpdate = false;
  }
  /** Looks into a round mirror: where its middle and its axes are, and how big it is. False: it can't be seen from there. */
  aim(mirror: T.Matrix4, radius: number, eye: T.PerspectiveCamera): boolean {
    const flat = new T.Matrix4().extractRotation(mirror).copyPosition(mirror);
    const m = this.camera;
    m.matrixWorld
      .copy(flat)
      .multiply(OVER)
      .multiply(flat.clone().invert())
      .multiply(eye.matrixWorld)
      .multiply(ASIDE);
    m.matrixWorldInverse.copy(m.matrixWorld).invert();
    m.projectionMatrix.copy(eye.projectionMatrix);
    const all = m.projectionMatrix.clone().multiply(m.matrixWorldInverse);
    const box = new T.Box2();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI;
      const p = new T.Vector4(Math.cos(a) * radius, Math.sin(a) * radius, 0, 1)
        .applyMatrix4(flat)
        .applyMatrix4(all);
      if (p.w <= 0.01) return false;
      box.expandByPoint(new T.Vector2(p.x / p.w, p.y / p.w));
    }
    if (box.max.x < -1 || box.min.x > 1 || box.max.y < -1 || box.min.y > 1) return false;
    const [mid, wide] = [box.getCenter(new T.Vector2()), box.getSize(new T.Vector2()).multiplyScalar(0.54)];
    m.projectionMatrix.premultiply(
      new T.Matrix4().set(
        1 / wide.x,
        0,
        0,
        -mid.x / wide.x,
        0,
        1 / wide.y,
        0,
        -mid.y / wide.y,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      ),
    );
    // Nothing nearer than the mirror itself is in the picture (Lengyel, Oblique View Frustum Depth Projection).
    const at = new T.Vector3().setFromMatrixPosition(flat);
    const faces = new T.Vector3(0, 0, 1).transformDirection(flat);
    if (faces.dot(new T.Vector3().setFromMatrixPosition(eye.matrixWorld).sub(at)) < 0) faces.negate();
    const plane = new T.Plane().setFromNormalAndCoplanarPoint(faces, at.addScaledVector(faces, 0.1));
    plane.applyMatrix4(m.matrixWorldInverse);
    const e = m.projectionMatrix.elements as unknown as number[] & {
      0: number;
      5: number;
      8: number;
      9: number;
    };
    const q = new T.Vector4(
      (Math.sign(plane.normal.x) + e[8]) / e[0],
      (Math.sign(plane.normal.y) + e[9]) / e[5],
      -1,
      (1 + (e[10] ?? 0)) / (e[14] ?? 1),
    );
    const c = new T.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    c.multiplyScalar(2 / c.dot(q));
    [e[2], e[6], e[10], e[14]] = [c.x, c.y, c.z + 1, c.w];
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    this.turned.value.copy(HALF).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    return true;
  }
  /**
   * Which of them are painted now. A mirror shows the whole place once more, so each picture of the game would cost twice.
   * Whoever plays moves, and is painted in every third picture. The place stands still: it is painted again when one looks
   * from elsewhere, and now and then, for the fire in it.
   */
  due(): readonly number[] {
    if (!this.#targets.length || this.#old > 1e6) return BOTH;
    this.#count = (this.#count + 1) % 3;
    this.#old++;
    if (this.#count === 1) return [1];
    const was = this.when[0].value.elements;
    const moved = this.turned.value.elements.some((v, i) => Math.abs(v - (was[i] ?? 0)) > 0.004);
    return this.#count === 2 && (moved || this.#old > 45) ? [0] : [];
  }
  /** Nobody sees it now. What is in it is too old when somebody does again. */
  forget() {
    this.#old = Number.POSITIVE_INFINITY;
  }
  /** Paints what it was aimed at. `which`: 0 is the place, and 1 whoever plays. `without`: what isn't in the picture, such as the mirror. `alone`: nor is whoever plays. */
  paint(gl: T.WebGLRenderer, scene: T.Scene, without: T.Object3D, alone = false, which = BOTH) {
    if (!this.#targets.length) {
      const o = { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter };
      this.#targets = [0, 1].map(() => new T.WebGLRenderTarget(SHARP, SHARP, o));
      [this.place.value, this.player.value] = this.#targets.map((t) => t.texture) as [T.Texture, T.Texture];
    }
    const was = without.visible;
    const alpha = gl.getClearAlpha();
    without.visible = false;
    for (const [i, target] of this.#targets.entries()) {
      if (!which.includes(i)) continue;
      if (!i) this.#old = 0;
      this.when[i as 0 | 1].value.copy(this.turned.value);
      this.camera.layers.set(i);
      gl.setClearAlpha(i ? 0 : 1);
      gl.setRenderTarget(target);
      gl.clear();
      if (!i || !alone) gl.render(scene, this.camera);
    }
    gl.setRenderTarget(null);
    gl.setClearAlpha(alpha);
    without.visible = was;
  }
  dispose() {
    for (const t of this.#targets) t.dispose();
  }
}

/** A round mirror of polished bronze on a foot. Its middle is the middle of the disc, and it faces +z. */
export class Mirror {
  readonly group = new T.Group();
  readonly seen = new Seen();
  readonly #disc = new T.Group();
  readonly #u = {
    tint: { value: new T.Vector3(...TONES.mirror) },
    hot: { value: 0 },
    /** How far it was polished: three times over all of it. */
    done: { value: 0 },
    /** How much of it cracked. */
    crack: { value: 0 },
    /** Half of it is of the bronze of the giant. */
    half_: { value: 0 },
    /** How red everything looks in it: with little tin it is a mirror of copper. */
    red: { value: 0 },
    turned0: this.seen.when[0],
    turned1: this.seen.when[1],
    place: this.seen.place,
    player: this.seen.player,
  };
  readonly #cloth: T.Mesh;
  readonly #parts: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[];

  /** `far`: one that is seen only from further away, with fewer corners. */
  constructor(far = false) {
    const disc = (far ? turned(DISC, 36, 9, 0.1) : turned(DISC, 64, 18, 0.1)).rotateX(Math.PI / 2);
    const stem = (far ? turned(STEM, 10, 13) : turned(STEM, 24, 28)).translate(0, -0.97, 0);
    // Which of them a point belongs to: the disc is 1, and the foot is 0.
    for (const [g, part] of [
      [disc, 1],
      [stem, 0],
    ] as const)
      g.setAttribute(
        "part",
        new T.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(part), 1),
      );
    const g = mergeGeometries([disc, stem]);
    const body = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader:
          "attribute float part;varying vec3 p,n0,eye,at;varying float is;void main(){p=position;is=part;n0=(modelViewMatrix*vec4(normal,0.)).xyz;vec4 w=modelMatrix*vec4(p,1.);at=w.xyz;vec4 v=viewMatrix*w;eye=v.xyz;gl_Position=projectionMatrix*v;}",
        fragmentShader: `uniform vec3 tint;uniform float hot,red,done,crack,half_;uniform sampler2D place,player;uniform mat4 turned0,turned1;varying vec3 p,n0,eye,at;varying float is;${METAL}
 vec3 look(float dull){vec4 q=turned0*vec4(at,1.),o=turned1*vec4(at,1.);vec3 a=texture2D(place,q.xy/q.w,dull).rgb;vec4 h=texture2D(player,o.xy/o.w,dull);vec3 m=h.rgb/max(h.a,.004);m=mix(m*12.92,1.055*pow(max(m,0.),vec3(1./2.4))-.055,step(.0031,m));return mix(a,m,clamp(h.a,0.,1.));}
 /* Three bent lines from the rim that meet a little beside the middle. */
 float cracks(vec2 q){q-=vec2(.12,-.1);float l=0.;for(int i=0;i<5;i++){float a=float(i)*1.31+.3,c=cos(a),s=sin(a);vec2 t=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);float b=.06*(abs(fract(t.x*2.3+float(i)*.37)-.5)*4.-1.);l=max(l,step(0.,t.x)*step(t.x,crack*1.15)*(1.-ease(.004,.016,abs(t.y-b*min(1.,t.x*4.)))));}return l;}
 void main(){vec3 w=normalize(n0),f=normalize(-eye),s=normalize(cross(vec3(0.,1.,0.),f)),t=cross(f,s),n=vec3(dot(w,s),dot(w,t),dot(w,f));n.z=abs(n.z);
 float r=length(p.xy),disc=step(.5,is),front=step(0.,p.z)*disc,face=disc*(1.-step(${FACE},r));
 float other=half_*disc*step(0.,-p.x*(front*2.-1.));vec3 of=mix(tint,vec3(${TONES.bronze.join()}),other);
 float grain=cloud(vec2(atan(p.y,p.x)*6.,r*40.))*.6+cloud(p.xy*9.)*.5;
 vec3 c=metal(n,of,1.,grain*mix(1.,.5,disc));
 /* The beads on its rim, and the rings on its back. */
 float a=atan(p.y,p.x)*9.549,b=length(vec2((fract(a)-.5)*.105,r-.915));
 c=mix(c,c*1.1+.04,front*(1.-ease(.02,.034,b)));float ink=front*max(.5*(1.-ease(.003,.012,abs(b-.036))),1.-ease(.004,.016,abs(r-${FACE})));
 ink=max(ink,disc*(1.-front)*(.6*(1.-ease(.004,.014,abs(r-.62)))+.6*(1.-ease(.004,.014,abs(r-.56)))+.6*(1.-ease(.004,.014,abs(r-.12)))));
 if(face>.5){float n_=floor(done),k=fract(done),g=min(1.,(n_+1.-ease(k*1.02-.12,k*1.02,r)*1.)/3.);g=done>=3.?1.:k<=0.?n_/3.:g;g*=front;
  vec3 near=look((1.-g)*5.2*(1.-.15*grain));float l=dot(near,vec3(.3,.59,.11));
  vec3 m=mix(vec3(l),near,.80)*mix(vec3(.97,.98,.97),vec3(.98,.66,.40),max(other,red))+mix(.085,.03,max(other,red));
  vec3 dull=of*(.40+.10*ease(-.9,.9,p.y+p.x*.3)+.05*grain)*mix(vec3(1.),.45+1.1*near,.75);
  m=mix(dull,m,ease(0.,.95,g));
  float x=p.x*.8-p.y*.6*(front*2.-1.);m+=g*((1.-ease(0.,.11,abs(x+.30)))*.17+(1.-ease(0.,.03,abs(x+.08)))*.15);
  m*=1.-.38*ease(.66,${FACE},r);float cut=cracks(p.xy);m=mix(m,${LINE},cut*.9);
  m=mix(m,vec3(1.,.95,.85),half_*(1.-ease(.003,.009,abs(p.x)))*.8);c=m;}
 c=mix(c,${LINE},ink*.85);
 float l=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(1.,.3,.05),vec3(1.,.8,.4),hot)*mix(.24+1.15*l,1.,hot*hot),min(1.,hot*1.5));
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
    const line = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader:
          "void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec2 n=(modelViewMatrix*vec4(normal,0.)).xy;v.xy+=n/max(length(n),1e-4)*.006;v.z-=.004;gl_Position=projectionMatrix*v;}",
        fragmentShader: `void main(){gl_FragColor=vec4(${LINE},1.);}`,
      }),
    );
    this.#parts = [body, line];
    this.#cloth = new T.Mesh(
      new T.SphereGeometry(1, 32, 12),
      new T.ShaderMaterial({
        vertexShader:
          "varying vec3 n,p;void main(){p=position;float a=atan(p.y,p.x),r=1.-.17*cos(a*4.)+.04*sin(a*7.+1.);vec3 q=vec3(p.xy*r,p.z*(1.+.25*sin(p.x*5.+p.y*3.)));n=(modelViewMatrix*vec4(normal*vec3(1.,1.,2.2)+vec3(.35*sin(p.y*9.+p.x*3.),.35*sin(p.x*8.),0.),0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}",
        fragmentShader: `varying vec3 n,p;${METAL}void main(){vec3 w=normalize(n);float l=.5+.38*w.y-.12*w.x;l=mix(l,floor(l*5.)/5.,.6);float w1=abs(sin(p.x*3.4+1.1*sin(p.y*2.6)+.6)),w2=abs(sin(p.y*3.1-1.3*sin(p.x*2.2)+1.9));vec3 c=vec3(.93,.86,.74)*(.42+.62*l)*(.80+.20*ease(0.,.5,w1))*(.86+.14*ease(0.,.5,w2));c=mix(c,${LINE},.6*max(1.-ease(.02,.07,w1)*1.,(1.-ease(.01,.05,w2))*.7)*step(.1,p.z));float e=abs(abs(p.x)-.60);c=mix(c,vec3(.66,.25,.17)*(.55+.6*l),1.-smoothstep(.07,.09,e));c=mix(c,${LINE},.85*(1.-smoothstep(.10,.30,abs(w.z))));gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.#cloth.scale.set(0.42, 0.34, 0.06);
    this.#cloth.visible = false;
    this.#disc.rotation.x = -LEANS;
    this.#disc.add(body, this.#cloth);
    this.#disc.add(line);
    this.group.add(this.#disc);
    this.group.visible = false;
  }
  /** From 0, as it comes out of the mould, to 3, when it was polished all over three times. `cloth`: it is being done now. */
  polish(done: number, cloth = false) {
    this.#u.done.value = done;
    this.#cloth.visible = cloth;
    const k = done % 1;
    const a = k * 2 * Math.PI * 3;
    const r = 0.56 * Math.sqrt(k);
    this.#cloth.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.09);
    this.#cloth.rotation.z = a * 0.4;
  }
  crack(much: number) {
    this.#u.crack.value = much;
  }
  set red(much: number) {
    this.#u.red.value = much;
  }
  set half(on: boolean) {
    this.#u.half_.value = Number(on);
  }
  set hot(much: number) {
    this.#u.hot.value = much;
  }
  tint(tone: readonly [number, number, number]) {
    this.#u.tint.value.set(...tone);
  }
  /** Before the place is drawn: what one sees in it from there. */
  paint(gl: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera): boolean {
    if (!this.group.visible || !this.aim(eye)) {
      this.seen.forget();
      return false;
    }
    const which = this.seen.due();
    if (which.length) this.seen.paint(gl, scene, this.group, false, which);
    return which.length > 0;
  }
  /** The same, once: as it is seen from there, and it stays so for whoever walks by. */
  keep(gl: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera): boolean {
    if (this.#kept || !this.group.visible || !this.aim(eye)) return false;
    this.seen.paint(gl, scene, this.group, true);
    this.#kept = true;
    return true;
  }
  #kept = false;
  aim(eye: T.PerspectiveCamera) {
    this.group.updateWorldMatrix(true, true);
    return this.seen.aim(this.#disc.matrixWorld, FACE * this.group.scale.x, eye);
  }
  dispose() {
    this.seen.dispose();
    for (const m of [...this.#parts, this.#cloth]) {
      (m as T.Mesh).geometry.dispose();
      (m.material as T.Material).dispose();
    }
  }
}
