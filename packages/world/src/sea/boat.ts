import * as T from "three";
import { unpack } from "../street/load";
import { first, INK, PEN, shape } from "./paint";

/** What the boat is painted with in a place: how light falls there. `lit` and `mist` are what sea/paint.ts has. */
export interface Under {
  head: string;
  uniforms: Record<string, T.IUniform>;
}
/** Where one sits at the helm, in the boat, and where the lamp hangs. */
export const SEAT = [0.04, -0.02, 1.05] as const;
export const LAMP = [-0.3, 1, 1.62] as const;
/** How far the water is from the middle of the boat to its side, at thirteen places from the bow to the stern. */
const SIDES = "0.,.173,.274,.352,.415,.459,.476,.475,.446,.392,.315,.219,.113";
/** Nothing of the water is inside the boat. `b` is a point, seen from the boat. */
export const DRY = `bool dry(vec2 b){float t=(b.y+1.930)/.3325;if(t<0.||t>11.99||abs(b.x)>.5)return false;const float S[13]=float[13](${SIDES});int i=int(t);return abs(b.x)<mix(S[i],S[i+1],fract(t));}`;

interface Points {
  B0: number[];
  B1: number[];
  G0: number[];
  G1: number[];
  MZ: number;
}
/**
 * The boat of this world: one shape, one painting, and its own ink. Its sails can be gathered to the mast, and the mast laid
 * down along it, to pass under a bridge.
 */
export class Boat {
  readonly group = new T.Group();
  /** From 0, a full sail, to 1, gathered along the mast. */
  readonly gather = { value: 0 };
  /** From 0, upright, to 1, lying down. */
  readonly lower = { value: 0 };
  /** How much the sails shake, and the time of that. */
  readonly shake = { value: 0.12 };
  readonly time: T.IUniform<number>;

  constructor(file: ArrayBuffer, skin: T.Texture, under: Under, time: T.IUniform<number>) {
    this.time = time;
    const d = unpack(file) as unknown as {
      pos: Int16Array;
      normal: Int8Array;
      uv: Uint16Array;
      color: Uint8Array;
      part: Uint8Array;
      index: Uint16Array;
      inked: number;
      scale: number;
      move: [number, number, number];
      points: Points;
    };
    const g = shape(d);
    const u = {
      ...under.uniforms,
      skin: { value: skin },
      gather: this.gather,
      lower: this.lower,
      shake: this.shake,
      time,
      size: { value: new T.Vector4(...d.move, d.scale) },
    };
    const v = (p: number[]) => `vec3(${p.map((x) => x.toFixed(4)).join(",")})`;
    const { B0, B1, G0, G1, MZ } = d.points;
    const bend = `attribute vec4 paint,part;uniform vec4 size;uniform float gather,lower,shake,time;
const vec3 B0=${v(B0)},B1=${v(B1)},G0=${v(G0)},G1=${v(G1)};
vec3 about(vec3 p,vec3 k,float a){return p*cos(a)+cross(k,p)*sin(a)+k*dot(k,p)*(1.-cos(a));}
vec3 mast(float y){return vec3(0.,y,${MZ.toFixed(3)}+.018*y);}
void bend(inout vec3 p,inout vec3 n){float k=part.x;if(k<.5)return;float u=part.z/255.,v=part.w/255.;
 if(k>1.5&&k<3.5){vec3 o=k<2.5?B0:G0,d=(k<2.5?B1:G1)-o,x=normalize(cross(d,vec3(0.,1.,0.)));float a=gather*(k<2.5?1.50:.62);p=o+about(p-o,x,a);n=about(n,x,a);}
 else if(k<5.5&&k>3.5){vec3 w=k<4.5?normalize(cross(B1-B0,vec3(0.,1.,0.))):vec3(1.,0.,0.);p+=w*shake*(sin(u*8.5-v*5.-time*7.)*u+.35*sin(u*15.+v*8.-time*11.)*u)*(1.-gather);vec3 m=k<4.5?mast(mix(B0.y+.1,G0.y+.2,v)):mast(mix(1.1,2.5,v));m.z+=k<4.5?.07:-.07;float r=(.05+.014*sin(u*31.+v*9.))*sqrt(max(0.,sin(3.1416*(v*.94+.03)))),q=u*11.+v*2.;vec3 o=vec3(cos(q),0.,sin(q));p=mix(p,m+o*r,gather);n=normalize(mix(n,o,gather*.98));}
 else if(k>5.5)p=mix(p,mast(.3),smoothstep(0.,.35,gather));
 if(lower>0.){vec3 o=mast(.36);float a=lower*1.42;p=o+about(p-o,vec3(1.,0.,0.),a);n=about(n,vec3(1.,0.,0.),a);p=o+about(p-o,vec3(0.,1.,0.),lower*.11);p.x+=lower*.10;}}`;
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: u,
        vertexShader: `varying vec3 vN,vP;varying vec2 vU;varying vec4 vC;${bend}
void main(){vec3 p=position*size.w+size.xyz,n=normal;bend(p,n);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vU=uv;vC=paint;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform sampler2D skin;varying vec3 vN,vP;varying vec2 vU;varying vec4 vC;${under.head}
void main(){vec3 n=gl_FrontFacing?vN:-vN;gl_FragColor=vec4(mist(lit(texture2D(skin,vU).rgb*vC.rgb,n,vP,0.,vC.a),vP),1.);}`,
      }),
    );
    const ink = new T.Mesh(
      first(g, d.inked),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: u,
        vertexShader: `${PEN}${bend}
void main(){vec3 p=position*size.w+size.xyz,n=normal;bend(p,n);vec4 w=modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*pen(viewMatrix*w,normalMatrix*n,p,part.y*.00036);}`,
        fragmentShader: `void main(){gl_FragColor=${INK};}`,
      }),
    );
    for (const m of [mesh, ink]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
  }
  dispose() {
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    });
    this.group.removeFromParent();
  }
}
