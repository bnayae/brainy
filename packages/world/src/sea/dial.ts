import * as T from "three";
import { type Air, NOISE } from "./paint";
import { WHIRL } from "./water";

/** What the whirlpool does, one after the other, and how long each takes, in seconds. */
export type Breath = "swallows" | "rests" | "blows";
export interface Beat {
  does: Breath;
  long: number;
}
const MOST = 6;
/** How far from the middle the clock lies on the water, from its inner to its outer edge, in metres. */
export const DIAL = { from: 5.1, to: 6.5 } as const;
const kinds: Record<Breath, number> = { rests: 0, swallows: 1, blows: 2 };

/**
 * A clock on the water around the whirlpool: what it does now, and how long our way takes. Who turns our part sees at once
 * whether it touches the red one. It starts at the far side, and goes round as every clock does.
 */
export class Dial {
  readonly mesh: T.Mesh;
  readonly #u = {
    parts: { value: Array.from({ length: MOST }, () => new T.Vector3(2, 2, 0)) },
    now: { value: 0 },
    /** Where our way begins, how long it is, and how clearly it is seen. All of them are parts of one round. */
    arc: { value: new T.Vector3(0, 0, 0) },
    seen: { value: 0 },
    /** Ours touches the red. */
    bad: { value: 0 },
    /** From where to where it was caught. */
    caught: { value: new T.Vector2(-1, -1) },
  };
  constructor(air: Air) {
    this.mesh = new T.Mesh(
      new T.RingGeometry(DIAL.from - 0.9, DIAL.to + 0.2, 96, 1).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { ...air, ...this.#u },
        vertexShader:
          "varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform vec3 parts[${MOST}],arc;uniform float now,seen,bad,time;uniform vec2 caught;varying vec2 u;${NOISE}
float line(float v,float w){float e=fwidth(v);return 1.-smoothstep(w,w+e*1.2,abs(v));}
float from(float a,float b){return fract(a-b+1.);}
void main(){float r=length(u),k=fract(atan(u.x,-u.y)/6.2831853+1.),A=${DIAL.from.toFixed(2)},B=${DIAL.to.toFixed(2)},m=(r-A)/(B-A),L=6.2831853*A;vec4 c=vec4(0.);float e=fwidth(r);
 float in1=smoothstep(A-e,A,r)*smoothstep(B+e,B,r);float kind=0.,edge=0.,mid=0.,far=0.;
 for(int i=0;i<${MOST};i++){vec3 p=parts[i];if(p.x>1.5)break;if(k>=p.x&&k<p.y){kind=p.z;far=k-p.x;mid=(p.y-p.x);}edge=max(edge,1.-smoothstep(.03,.03+e,abs(k-p.x)*L));}
 vec3 col=kind<.5?vec3(.20,.72,.74):kind<1.5?vec3(.93,.27,.24):vec3(.90,.95,1.);float a=kind<.5?.30:kind<1.5?.52:.34;
 // Arrows say it too: to the middle when it swallows, and out of it when it blows.
 if(kind>.5){float cells=max(1.,floor(mid*L/1.45)),x=fract(far/mid*cells)-.5,y=m-.5;float q=kind<1.5?y:-y;float ar=line(q*1.25+.24-abs(x)*1.9,.13)*step(abs(x),.24);c=vec4(col,a*in1);c=mix(c,vec4(1.,1.,1.,.95),ar*in1);}else{float z=line(m-.5+.10*sin(far*L*4.+time*1.5),.05);c=vec4(col,a*in1);c=mix(c,vec4(1.,1.,1.,.8),z*in1*.7);}
 c=mix(c,vec4(1.,1.,1.,.95),max(line(r-A,.02),line(r-B,.02)));c=mix(c,vec4(1.,1.,1.,.9),edge*in1);
 // Our way: a white band inside it, with a boat's bow at its end.
 if(arc.z>0.){float g=from(k,arc.x),on=step(g,arc.y),b=smoothstep(A-.72-e,A-.72,r)*smoothstep(A-.10+e,A-.10,r);vec3 w=mix(vec3(1.),vec3(1.,.62,.55),bad);float tip=(arc.y-g)*L;on*=step(abs(r-(A-.41))*1.3,max(tip,0.)+.0);
  vec4 h=vec4(w,.92*b*on*arc.z);c=mix(c,vec4(h.rgb,1.),h.a);float cut=step(abs(g),0.)*0.;float s=(1.-smoothstep(.05,.05+e,min(g,1.-g)*L))*smoothstep(A-.8,A-.72,r)*smoothstep(B+.1,B,r);float s2=(1.-smoothstep(.05,.05+e,abs(g-arc.y)*L))*smoothstep(A-.8,A-.72,r)*smoothstep(B+.1,B,r);c=mix(c,vec4(w,1.),max(s,s2)*.9*arc.z);
  if(caught.x>=0.&&from(k,caught.x)<from(caught.y,caught.x)&&on>.5)c=mix(c,vec4(.93,.27,.24,1.),b*(.75+.25*sin(time*8.)));}
 float d=from(k,now);d=min(d,1.-d)*L;c=mix(c,vec4(1.,.90,.52,1.),(1.-smoothstep(.09,.09+e,d))*smoothstep(A-.9,A-.85,r)*smoothstep(B+.2,B+.15,r));c.a=max(c.a,exp(-d*3.)*.35*in1);
 gl_FragColor=vec4(c.rgb,c.a*seen);}`,
      }),
    );
    this.mesh.position.set(WHIRL.x, 0.62, WHIRL.z);
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }
  set beats(all: readonly Beat[]) {
    const whole = all.reduce((sum, b) => sum + b.long, 0);
    let at = 0;
    this.#u.parts.value.forEach((p, i) => {
      const b = all[i];
      if (b) p.set(at / whole, (at + b.long) / whole, kinds[b.does]);
      else p.set(2, 2, 0);
      at += b?.long ?? 0;
    });
  }
  /** Which part of a round has gone by. */
  set now(k: number) {
    this.#u.now.value = k;
  }
  set seen(k: number) {
    this.#u.seen.value = k;
    this.mesh.visible = k > 0.01;
  }
  /** Our way, as parts of a round. Null: it isn't there. */
  arc(at: number, long: number, bad: boolean, seen = 1) {
    this.#u.arc.value.set(at, long, seen);
    this.#u.bad.value = bad ? 1 : 0;
  }
  caught(from: number, to: number) {
    this.#u.caught.value.set(from, to);
  }
  /** Which part of a round a place on the water is at, and how far from the middle. */
  static at(x: number, z: number): { k: number; r: number } {
    const [a, b] = [x - WHIRL.x, z - WHIRL.z];
    return { k: (Math.atan2(a, -b) / (Math.PI * 2) + 1) % 1, r: Math.hypot(a, b) };
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
  }
}
