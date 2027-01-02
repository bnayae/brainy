import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LINE, METAL, TONES, turned } from "./metal";

/** Its leaves, in three rings of eight: how far out, how far before the middle, how hollow, and by how much they are turned. */
const RINGS = [
  [1, 0, 0.1, 0],
  [0.68, 0.13, 0.2, Math.PI / 8],
  [0.4, 0.27, 0.28, 0],
] as const;
const LEAVES = 8;
const STEM = [
  [0, 0.02],
  [0.035, 0],
  [0.035, -0.9],
  [0.06, -0.95],
  [0.22, -1.04],
  [0.28, -1.08],
  [0.28, -1.14],
  [0, -1.15],
] as const;
/** How far its foot reaches under its middle. */
export const DEEP = 1.35;
/** How far it looks up. */
const UP = -0.16;

/** One ring. Each point knows where on its leaf it is: across, from -0.5 to 0.5, along, from 0 to 1, and which ring it is. */
function ring(n: number, few: boolean) {
  const [far, lift, hollow, off] = RINGS[n] ?? RINGS[0];
  const [round, along] = few ? [LEAVES * 6, 3] : [LEAVES * 12, 5];
  const wide = round / LEAVES;
  const [at, leaf, index]: [number[], number[], number[]] = [[], [], []];
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= round; i++) {
      const s = 0.02 + 0.98 * (j / along);
      // It begins between two leaves, so that no leaf has a seam.
      // And its points stand close where two leaves meet, because there they bend the most.
      const u = (i % wide) / wide;
      const on = 0.5 * u + 0.25 * (1 - Math.cos(Math.PI * u));
      const a = ((Math.floor(i / wide) + on) / LEAVES) * 2 * Math.PI + Math.PI / LEAVES;
      const f = Math.abs(Math.cos((LEAVES * (a + off)) / 2));
      const r = far * s * (1 - (0.4 - 0.4 * f ** 0.55) * s ** 3);
      at.push(
        r * Math.sin(a),
        r * Math.cos(a),
        lift + hollow * s ** 2.2 * far - 0.11 * far * (1 - f ** 0.8) * Math.sin(Math.PI * s * 0.62),
      );
      const across = (LEAVES * (a + off)) / (2 * Math.PI);
      leaf.push(across - Math.round(across), s, n);
      if (i === round || j === along) continue;
      const p = j * (round + 1) + i;
      index.push(p, p + 1, p + round + 1, p + 1, p + round + 2, p + round + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("leaf", new T.Float32BufferAttribute(leaf, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** What isn't a leaf: 3 is its middle, and 4 the stem. */
const plain = (g: T.BufferGeometry, kind: number) => {
  const n = g.getAttribute("position").count;
  const leaf = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) leaf[i * 3 + 2] = kind;
  g.setAttribute("leaf", new T.BufferAttribute(leaf, 3));
  g.deleteAttribute("uv");
  return g;
};
/** The leaves fold towards the middle while it is closed, and the inner ones the most. */
const OPENS = `uniform float open,bare;attribute vec3 leaf;
 void folds(inout vec3 p,inout vec3 n){if(leaf.z>3.5&&bare>.5){p=vec3(0.);return;}if(leaf.z>2.5)return;
 float k=clamp(open*1.25-leaf.z*.12,0.,1.),f=(1.-k)*(1.05+.12*leaf.z)*smoothstep(.0,.5,leaf.y);float r=length(p.xy);vec2 d=p.xy/max(r,1e-4);
 vec2 q=vec2(r*cos(f)-p.z*sin(f)*.35,p.z*cos(f)+r*sin(f));p=vec3(d*max(q.x,.03*r),q.y);
 float nr=dot(n.xy,d);vec2 side=n.xy-d*nr;n=vec3(d*(nr*cos(f)-n.z*sin(f))+side,nr*sin(f)+n.z*cos(f));}`;

/** A flower of metal. Blows open it, and with the years it may grow dark. Its middle is the middle of the flower, and it faces +z. */
export class Flower {
  readonly group = new T.Group();
  readonly #u = {
    tint: { value: new T.Vector3(...TONES.brass) },
    hot: { value: 0 },
    open: { value: 1 },
    /** Hanging, without a stem. */
    bare: { value: 0 },
    age: { value: 0 },
    /** How many of its outer leaves broke off. */
    gone: { value: 0 },
  };
  readonly #parts: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[];

  /** `far`: one that is seen only from further away, with fewer corners. */
  constructor(far = false) {
    const middle = plain(new T.SphereGeometry(0.15, far ? 8 : 12, far ? 5 : 8).translate(0, 0, 0.36), 3);
    const stem = plain((far ? turned(STEM, 8, 11) : turned(STEM, 14, 16)).translate(0, -0.2, -0.1), 4);
    const g = mergeGeometries([ring(0, far), ring(1, far), ring(2, far), middle, stem]);
    const breaks = `float a_=floor(atan(p.x,p.y)*${(LEAVES / 2 / Math.PI).toFixed(5)}+.5);a_=mod(a_*3.,8.);if(leaf_.z<.5&&a_<gone&&leaf_.y>.45+.05*sin(leaf_.x*30.))discard;`;
    const body = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: this.#u,
        vertexShader: `${OPENS}varying vec3 p,n0,eye,leaf_;void main(){vec3 q=position,n=normal;folds(q,n);p=position;leaf_=leaf;n0=(modelViewMatrix*vec4(n,0.)).xyz;vec4 v=modelViewMatrix*vec4(q,1.);eye=v.xyz;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `uniform vec3 tint;uniform float hot,age,gone;varying vec3 p,n0,eye,leaf_;${METAL}
 void main(){${breaks}vec3 w=normalize(n0),f=normalize(-eye),s=normalize(cross(vec3(0.,1.,0.),f)),t=cross(f,s),n=vec3(dot(w,s),dot(w,t),dot(w,f));if(n.z<0.)n=-n;
 float isLeaf=step(leaf_.z,2.5),v=leaf_.y,u=abs(leaf_.x),spots=cloud(p.xy*5.+leaf_.z*3.)*.5+.5;
 vec3 old=mix(vec3(.50,.33,.21),vec3(.42,.66,.56),ease(.45,.75,spots+.35*(1.-v)*isLeaf+.25*ease(.06,.0,u)*isLeaf-.1));
 float grows=ease(0.,1.,age*1.7-spots*.7);vec3 base=mix(tint,old,grows*.92);
 vec3 c=metal(n,base,1.-.75*grows,cloud(vec2(leaf_.x*9.,v*3.)+leaf_.z*7.)*isLeaf);
 /* The veins of a leaf, and the shade that the ring before it throws. */
 float vein=0.;for(int i=0;i<2;i++){float k=i==0?0.:.16;vein=max(vein,(1.-ease(.008,.030,abs(u-k*(1.-.5*v))))*ease(.2,.35,v)*(1.-ease(.75-.5*k,.93-.5*k,v)));}
 c*=1.-.45*vein*isLeaf;float inner=leaf_.z<.5?.66:leaf_.z<1.5?.55:.35;c*=mix(1.,.60+.45*ease(inner-.08,inner+.30,v),isLeaf);
 c=mix(c,${LINE},isLeaf*.75*ease(.972,.99,v));
 float l=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(1.,.3,.05),vec3(1.,.8,.4),hot)*mix(.24+1.15*l,1.,hot*hot),min(1.,hot*1.5));
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
    // Leaves are thin, so their line is not around them but behind: the same flower, a little larger and further.
    const line = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: this.#u,
        vertexShader: `${OPENS}varying vec3 p,leaf_;void main(){vec3 q=position,n=normal;folds(q,n);p=position;leaf_=leaf;vec4 v=modelViewMatrix*vec4(q,1.);vec2 o=leaf.z<2.5?(modelViewMatrix*vec4(position.xy,0.,0.)).xy:(modelViewMatrix*vec4(n,0.)).xy;v.xy+=o/max(length(o),1e-4)*.006;v.z-=.012;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `uniform float gone;varying vec3 p,leaf_;void main(){${breaks}gl_FragColor=vec4(${LINE},1.);}`,
      }),
    );
    this.#parts = [body, line];
    for (const m of this.#parts) m.frustumCulled = false;
    const leans = new T.Group();
    leans.rotation.x = UP;
    leans.add(body, line);
    this.group.add(leans);
    this.group.visible = false;
  }
  /** How far it opened, from 0 to 1. */
  open(much: number) {
    this.#u.open.value = much;
  }
  /** So many of its leaves broke. */
  breaks(leaves: number) {
    this.#u.gone.value = leaves;
  }
  /** The years went over it: from 0, as it was made, to 1. */
  age(much: number) {
    this.#u.age.value = much;
  }
  /** It hangs on a thread, without a stem. */
  set bare(on: boolean) {
    this.#u.bare.value = Number(on);
  }
  set hot(much: number) {
    this.#u.hot.value = much;
  }
  tint(tone: readonly [number, number, number]) {
    this.#u.tint.value.set(...tone);
  }
  dispose() {
    for (const m of this.#parts) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
