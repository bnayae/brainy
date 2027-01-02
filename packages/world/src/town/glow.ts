import {
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  type IUniform,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
} from "three";
import { type Crossing, seenFrom } from "./crossings";

/**
 * The light on the ground that says: here one can go through. A ring around what is round, and a strip along what stands
 * there flat, on the side where one is. It is a thin white line with its colour around it and a soft shadow under it, as
 * on the buttons. All of them are drawn in one go, and none while nobody is near one.
 */

/** How far the light is from the edge of the thing, in metres, and how much room it has around it. */
const OFF = { ring: 0.5, along: 0.8 };
const ROOM = 1.6;
/** How bright one is that the button doesn't mean now. */
const OTHER = 0.42;
/** How quickly it comes and goes. */
const COMES = 7;

const vertex = `attribute vec4 size;attribute vec2 is;attribute vec3 tint;varying vec2 p;varying vec2 world;varying vec4 vS;varying vec2 vI;varying vec3 vT;
void main(){p=position.xz*(size.xy+${ROOM.toFixed(1)}+.8);vS=size;vI=is;vT=tint;vec4 w=modelMatrix*instanceMatrix*vec4(p.x,0.,p.y,1.);world=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const fragment = `precision highp float;
varying vec2 p;varying vec2 world;varying vec4 vS;varying vec2 vI;varying vec3 vT;uniform float time;uniform vec2 who;
// How far a point is from the line of the light, and how far along the line it is.
vec2 ring(){float r=vS.x+${OFF.ring.toFixed(2)};return vec2(abs(length(p)-r),atan(p.x,p.y)/6.2831853);}
vec2 edge(){vec2 q=abs(p)-vS.xy-${(OFF.ring - 0.4).toFixed(2)};float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.4;return vec2(abs(d),(p.x+p.y)*.06);}
vec2 strip(float way){float h=vS.x*(.55+.45*vI.x);vec2 q=vec2(max(0.,abs(p.x)-h),p.y*way-vS.y-${OFF.along.toFixed(2)});return vec2(length(q),p.x*.12);}
vec4 shine(vec2 d,float much){
 float px=fwidth(d.x)*.9,line=smoothstep(.028+px,.028-px*.5,d.x),halo=exp(-d.x*7.)*.62+exp(-d.x*2.6)*.22,under=exp(-d.x*4.5)*.34;
 float runs=.84+.16*sin((d.y-time*.22)*12.566);
 halo*=runs*smoothstep(${ROOM.toFixed(1)},.5,d.x);under*=smoothstep(${ROOM.toFixed(1)},.5,d.x);
 // The shadow first, then the colour, and the line over both.
 float a=max(under,halo);vec3 c=vT*halo*1.15;c=mix(c,vec3(1.),line*.96);a=max(a,line*.96);
 return vec4(c,a)*much;}
void main(){
 vec4 o;
 if(vS.z<.5)o=shine(ring(),vI.x);
 else if(vS.z<1.5)o=shine(edge(),vI.x*smoothstep(7.5,2.5,length(world-who)));
 else{vec4 a=shine(strip(1.),vI.x*smoothstep(-.9,-.1,vI.y)),b=shine(strip(-1.),vI.x*smoothstep(.9,.1,vI.y));o=a+b*(1.-a.a);}
 if(o.a<.004)discard;
 gl_FragColor=o;}`;

export class Glow {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  readonly #all: Crossing[] = [];
  readonly #is: InstancedBufferAttribute;
  readonly #size: InstancedBufferAttribute;
  readonly #tint: InstancedBufferAttribute;
  #lit: number[];
  readonly #most: number;

  /** `tints`: the colour of each, by where it leads. `floor`: how high the ground is there. */
  constructor(
    all: readonly Crossing[],
    private readonly tints: (to: string) => string,
    private readonly floor: (x: number, z: number) => number,
  ) {
    // One more, for what is there only for a while.
    this.#most = all.length + 1;
    const plane = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.#size = new InstancedBufferAttribute(new Float32Array(this.#most * 4), 4);
    this.#is = new InstancedBufferAttribute(new Float32Array(this.#most * 2), 2);
    this.#tint = new InstancedBufferAttribute(new Float32Array(this.#most * 3), 3);
    plane.setAttribute("size", this.#size);
    plane.setAttribute("is", this.#is);
    plane.setAttribute("tint", this.#tint);
    this.#lit = Array(this.#most).fill(0);
    this.mesh = new InstancedMesh(
      plane,
      new ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        uniforms: { time: { value: 0 }, who: { value: new Vector2() } },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
      this.#most,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    all.forEach((c, i) => void this.#lay(i, c));
    // Nothing of it has to be made later, when the first one lights up.
    this.mesh.visible = true;
  }
  #lay(i: number, c: Crossing) {
    this.#all[i] = c;
    at.makeRotationY(c.turn).setPosition(c.x, this.floor(c.x, c.z) + 0.02, c.z);
    this.mesh.setMatrixAt(i, at);
    this.mesh.instanceMatrix.needsUpdate = true;
    const shape = c.light === "along" ? 2 : c.wide === c.deep ? 0 : 1;
    this.#size.setXYZW(i, c.wide, c.deep, shape, 0);
    this.#size.needsUpdate = true;
    new Color().setStyle(this.tints(c.to), "srgb-linear").toArray(this.#tint.array, i * 3);
    this.#tint.needsUpdate = true;
  }
  /** What is there only for a while, such as a hint that is awake. */
  also(c: Crossing | null) {
    const i = this.#most - 1;
    if (c && this.#all[i]?.to !== c.to) this.#lay(i, c);
  }
  /** `near`: those that somebody is at. `chosen`: the one that the button means. `called`: where somebody is on the way to. */
  step(
    dt: number,
    { near, chosen, called }: { near: readonly Crossing[]; chosen?: string; called?: string },
    who: { x: number; z: number },
    calm: boolean,
  ) {
    const u = this.mesh.material.uniforms as Record<"time" | "who", IUniform>;
    if (!calm) u.time.value += dt;
    (u.who.value as Vector2).set(who.x, who.z);
    let any = false;
    this.#all.forEach((c, i) => {
      const on = c.to === called || c.to === chosen ? 1 : near.some(({ to }) => to === c.to) ? OTHER : 0;
      const was = this.#lit[i] ?? 0;
      const lit = calm || Math.abs(on - was) < 0.004 ? on : was + (on - was) * (1 - Math.exp(-dt * COMES));
      this.#lit[i] = lit;
      if (lit > 0) any = true;
      // On which side of it one is. Halfway round both strips are lit.
      const [, ahead] = seenFrom(c, who.x, who.z);
      this.#is.setXY(i, lit, ahead / (c.deep + OFF.along));
    });
    this.#is.needsUpdate = true;
    this.mesh.visible = any;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
const at = new Matrix4();
