import * as T from "three";
import type { Country, LonLat } from "./earth";
import { towards } from "./earth";

/** Where the globe stands in the street, how big it is, and how it leans: like the earth, 23.44 degrees. */
export const MIDDLE = new T.Vector3(7.2, 4, 6.4);
export const R = 2.6;
const UP = new T.Vector3(0, 1, 0);
const TILT = 23.44 * T.MathUtils.DEG2RAD;
export const LEAN = new T.Quaternion().setFromUnitVectors(
  UP,
  new T.Vector3(Math.sin(TILT), Math.cos(TILT), 0).applyAxisAngle(UP, -0.25),
);
/** From where the light comes. */
export const SUN = new T.Vector3(-0.45, 0.62, 0.64).normalize();
export const place = (at: LonLat) => new T.Vector3(...towards(at));

/** What the ball and the piece that rises out of it share. */
export interface BallUniforms {
  [name: string]: T.IUniform;
  map: { value: T.Texture };
  /** The chosen country: white where it is, in the square `box` of the map: from where, and how much of it. */
  mask: { value: T.Texture };
  box: { value: T.Vector4 };
  sun: { value: T.Vector3 };
  /** How much the chosen country shines. */
  lit: { value: number };
  /** 1 while its place is empty, how deep that is, and how far up the piece is. */
  gap: { value: number };
  deep: { value: number };
  fall: { value: number };
  turn: { value: T.Matrix3 };
  come: { value: number };
  /** How thin the lines round the chosen country are: near by they would be as wide as the country. */
  fine: { value: number };
}
export const ballUniforms = (map: T.Texture, mask: T.Texture): BallUniforms => ({
  map: { value: map },
  mask: { value: mask },
  box: { value: new T.Vector4(0, 0, 1, 1) },
  sun: { value: SUN },
  lit: { value: 0 },
  gap: { value: 0 },
  deep: { value: 0.085 },
  fall: { value: 0 },
  turn: { value: new T.Matrix3() },
  come: { value: 0 },
  fine: { value: 1 },
});

/**
 * Points of the picture along and up, from 0 to 1, and whether the chosen country is there. The map ends for it on the
 * other side of the earth, where nobody sees it.
 */
export const MAP = `uniform sampler2D map,mask;uniform vec4 box;
vec2 ll(vec3 o){return vec2(atan(o.x,o.z)/6.2831853+.5,asin(clamp(o.y,-1.,1.))/3.14159265+.5);}
float IN(vec2 q,vec2 dx,vec2 dy){float s=.5-.5*box.z;return textureGrad(mask,vec2(fract(q.x-box.x+s)-s,q.y-box.y)/box.zw,dx/box.zw,dy/box.zw).r;}`;
/** Where the map meets itself again its picture would jump to the smallest one. */
export const STEPS = "vec2 dx=dFdx(t),dy=dFdy(t);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);";

const vertexShader =
  "varying vec3 o,n,p;void main(){o=normalize(position);n=normalize(mat3(modelMatrix)*position);vec4 q=modelMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}";
const fragmentShader = `precision highp float;varying vec3 o,n,p;uniform vec3 sun;uniform float lit,gap,deep,fall,come,fine;uniform mat3 turn;${MAP}
float HA(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float NO(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(HA(i),HA(i+vec2(1,0)),f.x),mix(HA(i+vec2(0,1)),HA(i+vec2(1,1)),f.x),f.y);}
void main(){
 vec3 O=normalize(o);vec2 t=ll(O);${STEPS}
 vec3 c=textureGrad(map,t,dx,dy).rgb,N=normalize(n),V=normalize(cameraPosition-p);
 float K=smoothstep(-.12,.30,dot(N,sun)),sea=step(c.r*1.25,c.b),cl=max(.2,length(O.xz)),m=0.;
 vec3 Vo=transpose(turn)*V,So=transpose(turn)*sun,E=normalize(vec3(O.z,0.,-O.x)),Q=cross(O,E);
 vec2 to=vec2(-dot(So,E)/cl/6.2831853,-dot(So,Q)/3.14159265);
 if(lit+gap>0.)m=IN(t,dx,dy);
 // The shadow of the piece, while it is still low.
 if(fall>0.&&fall<1.1){float s=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)s+=IN(t-to*fall*.9+vec2(float(i),float(j)*2.)*(.0012+.004*fall),dx*3.,dy*3.);c*=1.-.018*s*smoothstep(0.,.03,fall)*smoothstep(1.1,.25,fall);}
 c=mix(c*vec3(.60,.58,.76),c*vec3(1.05,1.02,.96),K);
 c+=vec3(1.,.97,.88)*pow(max(0.,dot(N,normalize(sun+V))),14.)*.13*sea;
 // Its empty place: one looks down its walls of earth to a floor, in the light of the same sun.
 if(gap>0.&&m>.5){
  vec2 go=vec2(-dot(Vo,E)/cl/6.2831853,-dot(Vo,Q)/3.14159265)*deep/max(.25,dot(Vo,O));
  float hit=1.;for(int i=1;i<=10;i++){float f=float(i)/10.;if(IN(t+go*f,dx,dy)<.5){hit=f;break;}}
  if(hit<1.){float b=fract(hit*2.);c=mix(vec3(.78,.55,.30),vec3(.42,.25,.17),smoothstep(0.,1.,hit))*mix(1.,.82,step(.5,b))*mix(.72,1.08,K);}
  else{float s=0.;for(int i=1;i<=6;i++)s+=1.-IN(t+go-to*deep*float(i)*.2,dx*2.,dy*2.);s=clamp(s/3.,0.,1.);
   vec2 z=(t+go)*vec2(170.,85.);vec3 f=mix(vec3(.50,.33,.24),vec3(.60,.42,.29),.6*NO(z)+.4*NO(z*2.7+7.));c=mix(f,f*vec3(.52,.48,.62),s)*mix(.72,1.08,K);}
  float e=0.;for(int i=0;i<8;i++){float q=float(i)*.7854;e+=IN(t+vec2(cos(q)/cl,sin(q)*1.6)*.0011*fine,dx,dy);}c=mix(vec3(1.,.95,.80),c,smoothstep(4.6,7.4,e)*.75+.25);
 }
 // Chosen: a line of light runs round it.
 if(lit>0.&&gap<1.){float e=0.;for(int i=0;i<8;i++){float q=float(i)*.7854;e+=IN(t+vec2(cos(q)/cl,sin(q)*1.6)*.0024*fine,dx,dy);}c=mix(c,mix(c,vec3(1.,.80,.38)*mix(.7,1.05,K),.55),m*lit*(1.-gap));c=mix(c,vec3(1.,.98,.88),smoothstep(.4,3.,e)*smoothstep(7.6,5.,e)*lit*(1.-gap));}
 c+=vec3(.55,.75,1.)*pow(1.-max(0.,dot(N,V)),3.2)*.34;c*=mix(1.,.45,smoothstep(.20,.07,dot(N,V)));gl_FragColor=vec4(c,come);}`;

export const ball = (uniforms: BallUniforms, light: boolean) =>
  new T.Mesh(
    new T.SphereGeometry(R, light ? 80 : 112, light ? 48 : 64),
    // It is always blended, although only at first there is something to see through it: to change that is a new program.
    new T.ShaderMaterial({ transparent: true, uniforms, vertexShader, fragmentShader }),
  );

const N = 1024;
/** Draws one country, white on black, as large as it fits, and says where on the map that is. */
export class Mask {
  readonly texture: T.CanvasTexture;
  readonly #c: CanvasRenderingContext2D;

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = N;
    this.#c = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.#c.fillRect(0, 0, N, N);
    this.texture = new T.CanvasTexture(canvas);
    this.texture.anisotropy = 8;
    this.texture.colorSpace = T.NoColorSpace;
  }
  draw({ rings, box: [west, east, south, north] }: Country, box: T.Vector4) {
    // Enough black around it for the line of light, also in the far north, where a degree is short.
    const by = 1.4;
    const aside = by / Math.max(0.2, Math.cos(Math.min(85, Math.max(-south, north)) * T.MathUtils.DEG2RAD));
    const wide = Math.min(360, east - west + 2 * aside);
    const high = north - south + 2 * by;
    const [x0, y0] = [west - aside, south - by];
    const c = this.#c;
    c.fillStyle = "#000";
    c.fillRect(0, 0, N, N);
    c.fillStyle = "#fff";
    c.beginPath();
    for (const ring of rings) {
      ring.forEach(([a, b], i) => {
        c[i ? "lineTo" : "moveTo"](((a - x0) / wide) * N, N - ((b - y0) / high) * N);
      });
      c.closePath();
    }
    c.fill("evenodd");
    this.texture.needsUpdate = true;
    box.set(T.MathUtils.euclideanModulo((x0 + 180) / 360, 1), (y0 + 90) / 180, wide / 360, high / 180);
  }
  dispose() {
    this.texture.dispose();
  }
}
