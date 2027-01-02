import type * as T from "three";

type Three = [x: number, y: number, z: number];
/** The one sun of the valley: where it stands, seen from the ledge. It is low, on the left and a little behind. */
export const SUN: Three = [-0.8, 0.5, 0.33];
const v3 = (v: readonly number[]) => `vec3(${v.map((q) => `(${q.toFixed(4)})`).join()})`;

/** The same light for all of it: blue and low in the morning, warm and high later, and dark blue at night. */
export const HOUR = `uniform float high,night;
vec3 hour(vec3 c){c*=mix(vec3(.90,.89,.97),vec3(1.07,1.05,1.),high);return mix(c,dot(c,vec3(.3,.5,.2))*vec3(.34,.44,.86)+c*.10,night*.86);}`;
export const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h2(i),h2(i+vec2(1.,0.)),q.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),q.x),q.y);}
float fb(vec2 p){return vn(p)*.52+vn(p*2.07+3.1)*.28+vn(p*4.3+7.7)*.20;}`;
/** A warm side and a cold side on everything that isn't painted. `c`: its own colour, `n`: where it looks. */
export const LIT = `const vec3 SUN=normalize(${v3(SUN)});
vec3 lit(vec3 c,vec3 n,float shade){float l=dot(n,SUN);return c*mix(mix(vec3(.34,.34,.58),vec3(.56,.56,.86),clamp(n.y*.5+.5,0.,1.)),vec3(1.34,1.10,.86),smoothstep(-.05,.62,l)*shade);}`;
/** What the stones of the dam are made of: calm, in large soft spots, with a little grain. */
export const STONE = `vec3 stone(vec3 p,float own){float a=fb(p.xy*1.9+p.z*1.3+own*17.),b=vn(p.xy*13.+p.z*9.);vec3 c=mix(vec3(.365,.345,.40),vec3(.60,.545,.545),smoothstep(.25,.75,a*.75+own*.25));return c*(.90+.20*b);}`;
/** The same shape a little bigger, seen from within: a line of ink, in a dark tone of its own colour. */
export const ink = (colour: string, wide: number): T.ShaderMaterialParameters => ({
  vertexShader: `void main(){vec3 n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(p.xyz+n*${wide.toFixed(4)},1.);}`,
  fragmentShader: `uniform float night;void main(){gl_FragColor=vec4(${colour}*(1.-.4*night),1.);}`,
});
