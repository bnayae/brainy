import * as T from "three";
import { bytes, unpack } from "../../street/load";
import { picture } from "../../yard/picture";
import { unmirrored } from "../reflected";
import { SUN } from "./inked";
import { Shared } from "./shared";

// The small monkey with the pale face: its shape, its coat as it was drawn, and its bones (model/capuchin). How it moves is in
// monkey.ts. It is drawn in two goes: the coat, and the line of ink around it.

type Point = [x: number, y: number, z: number];
type Two = [x: number, y: number];
type Box = [x: number, y: number, wide: number, high: number];
interface File3D {
  /** Half of each point, and how thick the line is there. */
  positions: Int16Array;
  /** And half of how light it is. */
  normals: Int8Array;
  uvs: Uint16Array;
  bones: Uint8Array;
  weights: Uint8Array;
  index: Uint16Array;
  names: Record<string, number>;
  joints: Record<string, Point>;
  /** Where its face is in the picture, and where the three other faces are, one under the other. */
  face: Box;
  tile: Box;
  of: Two;
  /** So much of the picture is one unit of its body. */
  per: Two;
  eyes: [Two, Two];
  eye: Two;
}
export const capuchinFiles = {
  shape: new URL("../../../assets/town/times/monkey.bin", import.meta.url).href,
  coat: new URL("../../../assets/town/times/monkey.avif", import.meta.url).href,
};
/** A drawing that is laid on something, as it was drawn. */
export async function sheet(url: string) {
  const t = await picture(url, 2048, () => {}, new AbortController().signal);
  t.colorSpace = T.NoColorSpace;
  t.minFilter = T.LinearMipmapLinearFilter;
  return t;
}
/** What its face does: it smiles, its mouth is open, it is happy with its eyes shut, or it thinks. */
export const FACES = { smile: 0, open: 1, happy: 2, thinks: 3 } as const;
export type Face = keyof typeof FACES;
const BONES = 33;
/** So far its chin goes down when its mouth is open. */
export const GAPES = 0.03;

const boned = `attribute vec4 bone,weight,shape;uniform mat4 bones[${BONES}];
mat4 held(){return bones[int(bone.x)]*weight.x+bones[int(bone.y)]*weight.y+bones[int(bone.z)]*weight.z+bones[int(bone.w)]*weight.w;}`;
const COAT = {
  vertexShader: `${boned}
attribute vec4 facing;uniform float jaw,down;varying vec2 u;varying vec3 n,e;varying float t;
void main(){u=uv;t=facing.w*2.;mat4 m=modelMatrix*held();n=mat3(m)*facing.xyz;vec4 w=m*vec4(shape.xyz*2.,1.);e=cameraPosition-w.xyz;
float chin=(bone.x==jaw?weight.x:0.)+(bone.y==jaw?weight.y:0.);gl_Position=projectionMatrix*viewMatrix*w;chinOf=chin*down;}`.replace(
    "varying float t;",
    "varying float t,chinOf;",
  ),
  fragmentShader: `uniform sampler2D map;uniform vec3 sun;uniform vec4 face,tile;uniform vec2 of,per,eyes[2],eye,does,gaze;uniform float warm;
varying vec2 u;varying vec3 n,e;varying float t,chinOf;
// The picture counts from below, and its places from above.
vec3 ofMap(vec2 p,vec2 x,vec2 y){return texture2DGradEXT(map,vec2(p.x,1.-p.y),vec2(x.x,-x.y),vec2(y.x,-y.y)).rgb;}
vec3 at(float i,vec2 q,vec2 x,vec2 y){
// The mouth that is open is further down, and the chin went there with it.
if(i<.5)return ofMap(u,x,y);
if(i<1.5)q.y+=chinOf/tile.w;
q=clamp(q,vec2(.004),vec2(.996,i>2.5?.86:.996));return ofMap(tile.xy+(q+vec2(0.,i-1.))*tile.zw,x,y);}
void main(){vec2 x=dFdx(u),y=dFdy(u),q=(u-of)/tile.zw;vec3 c;
// From afar only what is large is seen: a light face, and two dark eyes in it.
float far=smoothstep(.10,.34,max(length(x),length(y))/per.x/.0158);bool inside=u.x>face.x&&u.y<face.y+face.w&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&u.x<face.x+face.z;
if(inside){float low=smoothstep(.42,.50,q.y);c=mix(at(does.x,q,x,y),at(does.y,q,x,y),low);c=mix(c,c*1.1+.05,far*.9);
if(does.x<1.5)for(int i=0;i<2;i++){vec2 d=(u-eyes[i])/eye;float r=length(d);if(r<1.+far*.5){
vec2 p=(u-eyes[i])/per/(.0158*(1.+.3*far))-gaze*(1.-.5*far);p.y=-p.y;float a=length(p),w=fwidth(a)+.03;
vec3 iris=mix(vec3(.43,.19,.07),vec3(.86,.53,.20),smoothstep(.35,-.75,p.y));iris=mix(iris,vec3(.16,.07,.05),smoothstep(.70,.95,a));
iris=mix(iris,vec3(.07,.035,.035),max(far,smoothstep(.47+w,.47-w,a)));
iris=mix(iris,vec3(1.,.98,.94),smoothstep(.20+.14*far+w,.20+.14*far-w,length(p-vec2(-.33,.40))));iris=mix(iris,vec3(1.,.9,.75),.6*smoothstep(.11+w,.11-w,length(p-vec2(.36,-.36))));
c=mix(c,iris,smoothstep(1.+w,1.-w,a)*smoothstep(.93+far*.5,.86+far*.4,r));}}
}else c=ofMap(u,x,y);
c*=t*vec3(1.22,1.18,1.14);vec3 m=normalize(n)*(gl_FrontFacing?1.:-1.),v=normalize(e);float l=dot(m,sun)*.5+.5;
// The drawing has its own light and shade. The street gives it one side in the sun and one in the evening.
vec3 d=c*vec3(.66,.56,.64),h=mix(c*1.08,vec3(1.,.95,.84),.10);c=mix(d,c,smoothstep(.24,.50,l));c=mix(c,h,smoothstep(.76,.95,l));
float r=1.-max(0.,dot(m,v));c+=(c*.9+.06)*vec3(1.,.62,.30)*warm*smoothstep(.55,.85,r)*smoothstep(-.2,.6,m.y*.6-m.z*.5+abs(m.x)*.4);
gl_FragColor=vec4(c,1.);}`,
};
const LINE = {
  vertexShader: `${boned}
attribute vec4 facing;uniform float thick;void main(){mat4 m=modelMatrix*held();vec4 w=m*vec4(shape.xyz*2.,1.);
w.xyz+=normalize(mat3(m)*facing.xyz)*thick*shape.w*distance(cameraPosition,w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: "void main(){gl_FragColor=vec4(.17,.09,.10,1.);}",
};

export interface Rig {
  readonly group: T.Group;
  readonly bones: readonly T.Matrix4[];
  readonly names: Readonly<Record<string, number>>;
  readonly does: { value: T.Vector2 };
  readonly gaze: { value: T.Vector2 };
  dispose(): void;
}
interface Made {
  shape: T.BufferGeometry;
  coat: T.Texture;
  file: File3D;
}
/** Every stand has its monkey, and all of them have one shape and one coat. */
export const capuchins = new Shared<Made>(
  async () => {
    const [b, coat] = await Promise.all([bytes(capuchinFiles.shape), sheet(capuchinFiles.coat)]);
    const file = unpack(b) as unknown as File3D;
    const shape = new T.BufferGeometry();
    for (const [name, a] of Object.entries({
      shape: new T.BufferAttribute(file.positions, 4, true),
      facing: new T.BufferAttribute(file.normals, 4, true),
      uv: new T.BufferAttribute(file.uvs, 2, true),
      bone: new T.BufferAttribute(file.bones, 4),
      weight: new T.BufferAttribute(file.weights, 4, true),
    }))
      shape.setAttribute(name, a);
    shape.setIndex(new T.BufferAttribute(file.index, 1));
    shape.boundingSphere = new T.Sphere(new T.Vector3(0, 0.3, 0), 1.3);
    return { shape, coat, file };
  },
  ({ shape, coat }) => {
    shape.dispose();
    coat.dispose();
  },
);
export function rigged({ file: f, shape, coat }: Made): Rig {
  const bones = Array.from({ length: BONES }, () => new T.Matrix4());
  const does = { value: new T.Vector2(0, 0) };
  const gaze = { value: new T.Vector2(0, 0) };
  const held = { value: bones };
  const skin = new T.ShaderMaterial({
    ...COAT,
    uniforms: {
      bones: held,
      does,
      gaze,
      map: { value: coat },
      sun: { value: SUN },
      face: { value: new T.Vector4(...f.face) },
      tile: { value: new T.Vector4(...f.tile) },
      of: { value: new T.Vector2(...f.of) },
      per: { value: new T.Vector2(...f.per) },
      eyes: { value: f.eyes.map((e) => new T.Vector2(...e)) },
      eye: { value: new T.Vector2(...f.eye) },
      jaw: { value: f.names.jaw },
      down: { value: GAPES * f.per[1] },
      warm: { value: 0.5 },
    },
  });
  const line = new T.ShaderMaterial({
    ...LINE,
    side: T.BackSide,
    uniforms: { bones: held, thick: { value: 0.0015 } },
  });
  const group = new T.Group();
  group.add(new T.Mesh(shape, skin), unmirrored(new T.Mesh(shape, line)));
  for (const o of group.children) o.frustumCulled = false;
  return {
    group,
    bones,
    names: f.names,
    does,
    gaze,
    dispose() {
      skin.dispose();
      line.dispose();
    },
  };
}
