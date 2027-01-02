import * as T from "three";

type Three = [x: number, y: number, z: number];
/** What the file of the orchard says of it, beside what every place has (design/2027-01-01-physics-street/pack.py). */
export interface Orchard {
  hero: Three;
  /** x, height, z, size and turn. */
  trees: number[][];
  /** x, height, z, how high, and which of the two drawings. */
  firs: number[][];
  /** x, y, z, its three sizes, turn, which shape, and how far it leans in an arch. */
  stones: number[][];
  lamps: Three[];
  grass: Three[];
  /** Bundles of leaves of a tree: x, y, z, size, turn and which drawing. */
  bundles: Record<"hero" | "tree", number[][]>;
  apples: Record<"hero" | "tree", Three[]>;
  /** The middle of its crown. */
  crown: Record<"hero" | "tree", Three>;
  /** Which piece of the ground each of the two pictures of light shows: x from and to, z from and to. */
  box: Record<"near" | "far", [number, number, number, number]>;
  /** Where the arch at the end of the way stands. */
  top: Three;
  sun: Three;
}

/** What everything here shares: one sun, which is the moon at night, so that day turns into night with no cut. */
export interface Hour {
  time: T.IUniform<number>;
  /** From 0, day, to 1. */
  night: T.IUniform<number>;
  /** The same for the evening. Only one of the two is there at a time, apart from while one turns into the other. */
  dusk: T.IUniform<number>;
  sun: T.IUniform<T.Vector3>;
  lamps: T.IUniform<T.Vector3[]>;
}
export const hour = ({ sun, lamps }: Orchard): Hour => ({
  time: { value: 0 },
  night: { value: 0 },
  dusk: { value: 0 },
  sun: { value: new T.Vector3(...sun) },
  lamps: { value: lamps.map(([x, y, z]) => new T.Vector3(x, y + 2.55, z)) },
});

export const NOISE = `float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}`;

/** `n`: which way it looks. `open`: how much of the sun reaches it, and how much of the sky. */
export const lit = (
  lamps: number,
) => `uniform float time,night,dusk;uniform vec3 sun;uniform vec3 lamps[${lamps}];
vec3 lamplight(vec3 at,vec3 n){vec3 l=vec3(0.);for(int i=0;i<${lamps};i++){vec3 q=lamps[i]-at;float r=dot(q,q);l+=vec3(1.,.60,.27)*(.25+.75*max(0.,dot(n,q*inversesqrt(r))))*2.1/(.9+r)*smoothstep(64.,16.,r);}return l*max(night,dusk*.55);}
vec3 lit(vec3 c,vec3 at,vec3 n,vec2 open){
 vec3 sky=mix(mix(vec3(.50,.58,.80),vec3(.56,.46,.70),dusk),vec3(.13,.19,.42),night)*(.30+.70*open.y)*(.82+.18*n.y);
 vec3 l=sky+mix(mix(vec3(.96,.80,.56),vec3(.92,.56,.36),dusk),vec3(.17,.25,.50),night)*open.x*smoothstep(-.12,.80,dot(n,sun))+lamplight(at,n)*(.5+.5*open.y);
 c*=l;return c/(1.+max(vec3(0.),c-.72)*.55);}
vec3 air(vec3 c,vec3 at){float d=distance(at,cameraPosition);return mix(c,mix(mix(vec3(.60,.70,.86),vec3(.78,.56,.62),dusk),vec3(.09,.14,.32),night),(1.-exp(-max(0.,d-9.)*.0115))*.8);}`;

export const VERTEX =
  "varying vec2 vU;varying vec3 vP,vN;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}";

/** One kind of paint. `code` changes `c`, the colour, `n`, which way it looks, and `open`, before the light. */
export function paint(
  now: Hour,
  code: string,
  {
    uniforms = {},
    vertex = VERTEX,
    head = "",
    after = "",
    ...more
  }: {
    uniforms?: Record<string, T.IUniform>;
    vertex?: string;
    head?: string;
    /** What gives light of its own is added here. */
    after?: string;
  } & T.ShaderMaterialParameters = {},
) {
  return new T.ShaderMaterial({
    ...more,
    uniforms: { ...now, ...uniforms },
    vertexShader: vertex,
    fragmentShader: `precision highp float;varying vec2 vU;varying vec3 vP,vN;${NOISE}${lit(now.lamps.value.length)}${head}
void main(){vec3 c=vec3(1.),n=normalize(vN);vec2 open=vec2(1.);float solid=1.;${code}
c=lit(c,vP,n,open);${after}gl_FragColor=vec4(air(c,vP),solid);}`,
  });
}
