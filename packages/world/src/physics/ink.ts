import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { type Hour, paint } from "./light";

/**
 * What is painted as the houses of the city are: two tones with one edge between them, and lines of ink around it and in
 * it. Each part of a thing says which way its boards run, and has a number of its own, so that no two are quite alike.
 */
const INK = "vec3(.055,.040,.085)";
const HEAD = "varying vec3 vO,vM;varying vec2 vPart;";
const VERTEX = (moves: string) => `attribute vec2 part;varying vec2 vU,vPart;varying vec3 vP,vN,vO,vM;
void main(){vU=uv;vO=position;vM=normal;vPart=part;vec3 p=position;${moves}vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
/** From where the bright way lights what stands beside it. `s_`: in the light or in the shade, with one edge. */
const TONES = (
  from: string,
) => `float b_=vn(vO.xy*6.+vO.z*4.)*.6+vn(vO.zy*17.+vO.x*9.)*.4,s_=smoothstep(.0,.06,dot(n,normalize(${from}))+(b_-.5)*.34-.14);
 c*=mix(vec3(.60,.52,.78),vec3(1.10,1.05,1.),s_);open=vec2(mix(.10,1.,s_),.92);n=normalize(sun+vec3(0.,.25,0.));`;

interface Painted {
  uniforms?: Record<string, T.IUniform>;
  /** What it declares for `code` and for `moves`. */
  head?: string;
  /** Changes `p`, where a point is. The ink around it goes along. */
  moves?: string;
  /** Where the light comes from, when it is another light than that of the bright way. */
  from?: string;
  /** Added in the end, over the light and under the ink. */
  glow?: string;
}
/** `code` changes `c`, and `ink`, from 0 to 1: where a line is drawn on it. */
export const inked = (
  now: Hour,
  code: string,
  { uniforms, head = "", moves = "", glow = "", from = "vec3(vP.x<0.?.50:-.50,.66,.56)" }: Painted = {},
) =>
  paint(now, `float ink=0.;${code}${TONES(from)}`, {
    uniforms,
    vertex: `uniform float time;${head}${VERTEX(moves)}`,
    head: `${HEAD}${head}`,
    after: `${glow}c=mix(c,${INK},clamp(ink,0.,1.)*.92);`,
  });

/** One part of a thing: `way`, along which its boards run (0 is x, 1 is y and 2 is z), and a number of its own. */
export function part(g: T.BufferGeometry, way: 0 | 1 | 2 = 0, who = 0): T.BufferGeometry {
  const one = g.index ? g.toNonIndexed() : g;
  const { count } = one.getAttribute("position");
  one.setAttribute(
    "part",
    new T.Float32BufferAttribute(
      Array.from({ length: count * 2 }, (_, i) => (i % 2 ? who : way)),
      2,
    ),
  );
  return one;
}
/** The ink around a thing: itself, a little bigger, seen from behind. `wide`: in metres, from seven metres away. */
export function outline(
  g: T.BufferGeometry,
  wide: number,
  { uniforms, head = "", moves = "" }: Painted = {},
) {
  const bare = new T.BufferGeometry();
  bare.setAttribute("position", g.getAttribute("position").clone());
  if (g.index) bare.setIndex(g.index.clone());
  const one = mergeVertices(bare, 1e-4);
  one.computeVertexNormals();
  const mesh = new T.Mesh(
    one,
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { ...uniforms },
      vertexShader: `uniform float time;${head}varying float far;void main(){vec3 vO=position,p=position;${moves}vec4 w=modelMatrix*vec4(p,1.);vec4 e=viewMatrix*w;e.xyz+=normalize(mat3(viewMatrix)*mat3(modelMatrix)*normal)*${wide.toFixed(4)}*clamp(-e.z/7.,.4,2.4);far=-e.z;gl_Position=projectionMatrix*e;}`,
      fragmentShader: `varying float far;void main(){gl_FragColor=vec4(mix(${INK},vec3(.40,.34,.48),clamp((far-14.)*.03,0.,.7)),1.);}`,
    }),
  );
  mesh.name = "ink";
  return mesh;
}

/** Worn boards: streaks and knots in ink, and the rings where they are cut. */
export const BOARDS = `vec3 w_=abs(vM);float m_=vPart.x;vec2 q=m_<.5?vec2(vO.x,w_.y>.6?vO.z:vO.y):m_<1.5?vec2(vO.y,w_.x>.6?vO.z:vO.x):vec2(vO.z,w_.y>.6?vO.x:vO.y);
 float cut=m_<.5?w_.x:m_<1.5?w_.y:w_.z;q+=vec2(vPart.y*3.7,vPart.y*1.9);q.y+=.006*sin(q.x*9.+vPart.y);
 float g=vn(vec2(q.x*2.6,q.y*64.)),r=vn(vec2(q.x*1.1,q.y*17.)+5.);c=mix(vec3(.34,.25,.20),vec3(.68,.53,.39),clamp(g*.45+r*.75-.12,0.,1.))*(.82+.34*fract(vPart.y*.618));
 c=mix(c,vec3(.66,.60,.55),.6*smoothstep(.42,.72,vn(q*vec2(2.2,7.)+9.)));
 ink=.85*smoothstep(.74,.79,vn(vec2(q.x*1.9,q.y*46.)+2.))*smoothstep(.34,.52,vn(q*vec2(1.7,9.)+3.));
 vec2 k_=vec2(fract(q.x*1.35)-.5,q.y*9.);k_.y=fract(k_.y*.5)*2.-1.;float e_=length(vec2(k_.x*13.,k_.y*2.1)),on=step(.55,hash(floor(vec2(q.x*1.35,q.y*4.5))+vPart.y));
 ink=max(ink,on*max(1.-smoothstep(.10,.22,e_),.75*smoothstep(.12,.03,abs(e_-.55))));
 if(cut>.6){float e=length(m_<.5?vec2(vO.y*9.-2.7,vO.z*9.):m_<1.5?vO.xz*9.:vec2(vO.x*9.,vO.y*9.));c=mix(vec3(.60,.44,.30),vec3(.80,.63,.44),vn(vec2(e*9.,2.)));ink=.6*smoothstep(.72,.80,vn(vec2(e*13.,vPart.y)));}`;
/** Metal that was hammered and is old: one band of light, and a few scratches. */
export const metal = (dark: string, light: string) =>
  `vec3 v_=reflect(normalize(vP-cameraPosition),n);float h_=vn(vO.xy*23.+vO.z*19.);c=mix(vec3(${dark}),vec3(${light}),smoothstep(.02,.12,v_.y+(h_-.5)*.5));c+=.34*vec3(1.,.9,.7)*smoothstep(.74,.78,v_.y+(h_-.5)*.2);c*=.86+.26*h_;ink=.45*smoothstep(.80,.84,vn(vO.xy*vec2(9.,61.)+vO.z*40.));`;
/** Four boards on each side, with iron at the corners. Inside it is dark. */
export const crate = (
  wide: number,
  tall: number,
  deep: number,
) => `vec3 w_=abs(vM);vec2 q=w_.x>.6?vO.zy:w_.z>.6?vO.xy:vO.xz;float half_=w_.x>.6?${(deep / 2).toFixed(2)}:${(wide / 2).toFixed(2)};
 if(w_.y<.6){float y=(q.y+${(tall / 2).toFixed(2)})/${(tall / 4).toFixed(4)},i=floor(y),f=fract(y);q.x+=i*2.3+w_.x*5.;q.y+=.004*sin(q.x*11.);
  float g=vn(vec2(q.x*3.,q.y*66.)+i),r=vn(vec2(q.x*1.3,q.y*15.)+i*4.);c=mix(vec3(.40,.25,.16),vec3(.80,.56,.34),clamp(g*.45+r*.75-.1,0.,1.))*(.80+.36*hash(vec2(i,w_.x+3.)));c=mix(c,vec3(.64,.57,.51),.38*smoothstep(.55,.85,vn(q*vec2(2.4,9.)+2.)));
  ink=.85*smoothstep(.73,.78,vn(vec2(q.x*2.1,q.y*49.)+2.))*smoothstep(.34,.52,vn(q*vec2(2.,9.)+i));
  float gap=min(f,1.-f)+.05*(vn(vec2(q.x*9.,i))-.5);ink=max(ink,smoothstep(.085,.045,gap));
  float x=half_-abs(w_.x>.6?vO.z:vO.x),band=step(x,.062);vec2 nail=vec2(x-.031,(f-.5)*${(tall / 4).toFixed(4)});
  c=mix(c,mix(vec3(.20,.21,.27),vec3(.44,.45,.53),smoothstep(.45,.55,vn(vO.xy*13.+vO.z*9.))),band);ink=mix(ink,smoothstep(.016,.011,abs(length(nail)-.011)),band);c+=band*vec3(.5,.45,.4)*smoothstep(.009,.005,length(nail-vec2(.003,.004)));ink=max(ink,smoothstep(.007,.003,abs(x-.062)));}
 else{vec2 o=vec2(${(wide / 2).toFixed(2)},${(deep / 2).toFixed(2)})-abs(vO.xz);float e=min(o.x,o.y);c=e>.042?vec3(.13,.08,.07):vec3(.66,.46,.30);ink=smoothstep(.010,.004,abs(e-.042));}`;
/** Stones that something is loaded with. */
export const ROCK =
  "c=mix(vec3(.36,.35,.42),vec3(.66,.63,.66),vn(vO.xy*3.+vO.z*2.));ink=.6*smoothstep(.72,.78,vn(vO.xy*vec2(5.,9.)+vO.z*6.));";

/** Small pieces of one paint, drawn in one go. */
export const one = (all: T.BufferGeometry[]) => mergeGeometries(all) as T.BufferGeometry;
export const at = (g: T.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);

/** All the ink around the parts of a thing. From so far that a line is thinner than a point of the screen it isn't drawn. */
export class Inks {
  readonly #lines: T.Object3D[] = [];
  constructor(thing: T.Object3D) {
    thing.traverse((o) => {
      if (o.name === "ink") this.#lines.push(o);
    });
  }
  seen(eye: T.Vector3, { x, z }: { x: number; z: number }) {
    const near = Math.hypot(eye.x - x, eye.z - z) < 12;
    for (const line of this.#lines) line.visible = near;
  }
}
