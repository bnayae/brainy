import * as T from "three";
import type { Part } from "../town/data";
import { CASTS, type Casts } from "./casts";
import { masses, shaped } from "./hall";
import { FILM, type Lights, MIST } from "./light";

/** How many lights one thing is lit by. What is left over comes from everywhere. */
const LAMPS = 4;
/** What the light on a thing is, for the shaders here. */
export const SHONE = /* glsl */ `
uniform vec3 at[${LAMPS}],power[${LAMPS}],rest;
/** n: which way it looks. wrap: how far light goes round it. */
vec3 shone(vec3 P,vec3 n,float wrap){vec3 l=rest*(.75+.35*n.y);for(int i=0;i<${LAMPS};i++){vec3 d=at[i]-P;float f=max(dot(d,d),.10);d/=sqrt(f);l+=power[i]/f*max(0.,(dot(n,d)+wrap)/(1.+wrap));}return l;}
/** All the light that gets here, whichever way a thing looks. */
vec3 whole(vec3 P){vec3 l=rest*.9;for(int i=0;i<${LAMPS};i++){vec3 d=at[i]-P;l+=power[i]/max(dot(d,d),.10);}return l;}
vec3 gleam(vec3 P,vec3 n,vec3 V,float hard){vec3 s=vec3(0.);for(int i=0;i<${LAMPS};i++){vec3 d=at[i]-P;float f=max(dot(d,d),.10);d/=sqrt(f);vec3 h=normalize(d+V);s+=power[i]/f*pow(max(dot(n,h),0.),hard)*max(0.,dot(n,d)+.15);}return s;}`;

/** The lights that fall on one thing, asked for where it is. */
export class Shone {
  readonly uniforms = {
    at: { value: Array.from({ length: LAMPS }, () => new T.Vector3()) },
    power: { value: Array.from({ length: LAMPS }, () => new T.Vector3()) },
    rest: { value: new T.Vector3() },
  };
  readonly #near = this.uniforms.at.value.map((at, i) => ({
    at,
    colour: this.uniforms.power.value[i] as T.Vector3,
  }));
  step(lights: Lights, where: T.Vector3) {
    lights.at(where, this.#near, this.uniforms.rest.value);
  }
  /** The strongest one, for whoever can take only one. */
  get near() {
    return this.#near;
  }
}

const vertex = /* glsl */ `attribute float shade;varying vec3 P;varying vec2 q;varying float M;varying mat3 R;
void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;R=mat3(modelMatrix);q=vec2(uv.x,1.-uv.y);M=shade;gl_Position=projectionMatrix*viewMatrix*w;}`;
const fragment = /* glsl */ `precision highp float;varying vec3 P;varying vec2 q;varying float M;varying mat3 R;uniform sampler2D paint,way;uniform float show,soft,rim;${SHONE}${FILM}${MIST}
void main(){vec3 n=normalize(R*(texture2D(way,q).xyz*2.-1.)),V=cameraPosition-P;float far=length(V);V/=far;if(dot(n,V)<-.25)n=-n;
 vec3 c=texture2D(paint,q).rgb;c*=c;vec3 l=shone(P,n,soft);vec3 d=c*l;
 if(M>.1){vec3 r=reflect(-V,n);float up=r.y*.5+.5,band=smoothstep(.50,.60,up)*smoothstep(.84,.66,up)+.25*smoothstep(.12,.0,abs(up-.36));
  vec3 a=c*(l*(.28+1.5*band*band)+gleam(P,n,V,46.)*2.6+gleam(P,n,V,9.)*.55);d=mix(d,a,M);}
 else d+=gleam(P,n,V,14.)*.05;
 // What one looks for from across the hall has the light of the lanterns along its edges there, and less of the mist.
 float away=rim*smoothstep(3.0,6.5,far),e=1.-max(dot(n,V),0.);
 d=mix(d,c*.42,.35*away)+vec3(1.,.62,.26)*away*(.006+.11*e*e*e);
 gl_FragColor=vec4(film(misty(d,far*(1.-.5*away))),show);}`;

/** The rock that they work on is the rock of the hall: the same painted stones, and the same great masses with cracks between. */
const HEWN = /* glsl */ `uniform sampler2D stone,cut;
void hewn(inout vec3 c,inout vec3 n){bool side=abs(n.x)>abs(n.z)*.8;vec2 e=vec2(side?P.z:P.x,-P.y);
 vec3 g=texture2D(stone,e*vec2(.21,.235)+.37).rgb;float gl=dot(g,vec3(.3,.59,.11));
 // The green in it has an edge, which follows the lines of the stone.
 c=mix(vec3(c.r,min(c.g,c.r*.66),min(c.b,c.r*.5)),vec3(.030,.30,.205),smoothstep(.0,.035,c.g-c.r+(gl-.42)*.45));float cl=dot(c,vec3(.3,.59,.11));
 vec4 m=texture2D(cut,(e+(gl-.38)*.5+2.7)*vec2(.085,.11));
 vec3 dent=side?vec3(0.,m.y-.5,m.x-.5):vec3(m.x-.5,m.y-.5,0.);
 c=g*g*mix(vec3(1.),c/max(cl,.02),.75)*mix(1.,cl/.16,.6)*1.95*(.82+.45*m.z)*mix(vec3(.34,.25,.40),vec3(1.),smoothstep(.02,.24,m.w));
 n=normalize(n+dent*1.1+(gl-.38)*dent*1.5);}`;
/** What has no map of its bumps: its own shape is enough. Somebody's shadow may fall on it. */
const rough = fragment
  .replace(FILM, `${CASTS}${FILM}`)
  .replace("R*(texture2D(way,q).xyz*2.-1.)", "R[0]")
  .replace("void main(){", `${HEWN}void main(){`)
  .replace(
    "vec3 l=shone(P,n,soft);vec3 d=c*l;",
    "if(M>.02&&M<.1)hewn(c,n);vec3 l=shone(P,n,soft)*cast_(P);vec3 d=c*l;",
  );
/** The ink around what is thin: all of it once more, a little larger and seen only from behind. */
const around = /* glsl */ `uniform float line,fades;void main(){vec4 w=modelMatrix*vec4(position,1.);float away=distance(cameraPosition,w.xyz);vec3 n=normalize(mat3(modelMatrix)*normal);w.xyz+=n*line*clamp(away*.4,.5,1.6)*mix(1.,smoothstep(4.6,2.6,away),fades);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const INK = new T.Color(0.114, 0.063, 0.102);

/** Something that moves, and is lit where it is. */
export class Thing {
  readonly group = new T.Group();
  readonly shone = new Shone();
  readonly material: T.ShaderMaterial;
  readonly #ink: T.ShaderMaterial | undefined;
  #where = new T.Vector3();
  constructor(
    parts: readonly Part[],
    names: readonly string[],
    tex: Record<string, T.Texture>,
    {
      soft = 0.12,
      clear = false,
      middle = [0, 0, 0] as readonly [number, number, number],
      line = 0,
      fades = false,
      rim = 0,
      paint = "moving",
      casts = undefined as Casts | undefined,
    } = {},
  ) {
    this.material = new T.ShaderMaterial({
      vertexShader:
        paint === "moving" ? vertex : vertex.replace("mat3(modelMatrix)", "mat3(normal,normal,normal)"),
      fragmentShader: paint === "moving" ? fragment : rough,
      side: T.DoubleSide,
      transparent: clear,
      uniforms: {
        paint: { value: tex[paint] },
        way: { value: tex["moving-way"] },
        ...(paint !== "moving" && { stone: { value: tex.stone }, cut: { value: masses() } }),
        show: { value: 1 },
        soft: { value: soft },
        rim: { value: rim },
        ...this.shone.uniforms,
        ...casts?.uniforms,
      },
    });
    this.middle = new T.Vector3(...middle);
    if (line)
      this.#ink = new T.ShaderMaterial({
        vertexShader: around,
        fragmentShader: `void main(){gl_FragColor=vec4(${INK.toArray().join()},1.);}`,
        side: T.BackSide,
        uniforms: { line: { value: line }, fades: { value: fades ? 1 : 0 } },
      });
    for (const n of names) {
      const mesh = new T.Mesh(shaped(parts, n), this.material);
      mesh.name = n;
      this.group.add(mesh);
      if (this.#ink) mesh.add(new T.Mesh(mesh.geometry, this.#ink));
    }
  }
  /** Where of it the light is asked for, as it stands in itself. */
  readonly middle: T.Vector3;
  part(name: string) {
    return this.group.getObjectByName(name) as T.Mesh;
  }
  light(lights: Lights) {
    if (!this.group.visible) return;
    this.group.updateWorldMatrix(true, false);
    this.shone.step(lights, this.#where.copy(this.middle).applyMatrix4(this.group.matrixWorld));
  }
  dispose() {
    this.material.dispose();
    this.#ink?.dispose();
    this.group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose());
  }
}

/** A door of two halves in a round arch. They open into the hall, and fold back beside it. */
export class Gate {
  readonly group = new T.Group();
  readonly #thing: Thing;
  #open = 1;
  /** How far back they fold, in turns of the hinge. */
  static readonly BACK = 1.86;
  constructor(
    parts: readonly Part[],
    tex: Record<string, T.Texture>,
    x: number,
    z: number,
    wide = 1,
    high = 1,
  ) {
    this.#thing = new Thing(parts, ["leaf-left", "leaf-right"], tex, { middle: [0, 1.5, 0.6] });
    const half = 1.155;
    this.#thing.part("leaf-left").position.x = -half;
    this.#thing.part("leaf-right").position.x = half;
    this.#thing.group.scale.set(wide, high, 1);
    this.#thing.group.position.set(x, 0.02, z);
    this.group.add(this.#thing.group);
    this.open = 1;
  }
  get open() {
    return this.#open;
  }
  /** 1: both halves are back. 0: closed. */
  set open(v: number) {
    this.#open = v;
    const a = v * Gate.BACK;
    // The left half hangs at the left, and its free end comes towards us.
    this.#thing.part("leaf-left").rotation.y = -a;
    this.#thing.part("leaf-right").rotation.y = a;
  }
  light(lights: Lights) {
    this.#thing.light(lights);
  }
  dispose() {
    this.#thing.dispose();
  }
}
