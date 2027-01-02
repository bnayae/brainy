import * as T from "three";
import { Far } from "./far";
import { chance, colour, type Kit, soft } from "./kit";
import type { Show, Step, Way, WayKind } from "./way";

/**
 * To the harbour of division: a puddle. It mirrors the evening as every puddle here does, and then a harbour. Three drops
 * make three rings that are equally far from each other, and one jumps in.
 */
const TURN = Math.PI * 2;
/** When the feet touch the water, and when they touch the ground on the other side, as parts of the way through. */
const [IN, OUT] = [0.42, 0.66];

class Puddle implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #dust;

  constructor(kit: Kit, far: Far) {
    const water = kit.pane(
      new T.PlaneGeometry(5.4, 4.6).rotateX(-Math.PI / 2),
      `${Far.glsl}
// The other street, turned over: a look that is thrown back by the water.
vec3 over(vec2 o){vec3 e=(seen*vec4(vP,1.)).xyz,d=normalize(mat3(seen)*(vP-cameraPosition));d.y=abs(d.y);d.xy+=o;float t=d.z<-.001?(-deep-e.z)/d.z:90.;vec3 v=e+d*clamp(t,0.,90.)-vec3(0.,eye.x,eye.y);return look(.5+.5*vec2(v.x,v.y)/(max(.35,-v.z)*wide));}
void main(){vec2 u=vO.xz;float a=atan(u.y,u.x),r=length(u*vec2(.80,1.)),edge=1.62+.34*(vn(vec2(cos(a),sin(a))*1.3+4.)-.5)+.16*(vn(vec2(cos(a),sin(a))*3.6+9.)-.5),in_=smoothstep(edge+.012,edge-.012,r),shore=smoothstep(edge+.22,edge,r);
 vec2 off=vec2(0.);float crest=0.;for(int i=0;i<3;i++){float b=float(i)*2.0943951+.5236;vec2 c=vec2(cos(b),sin(b))*.62;float d=length(u-c),q=fract(time*.55)*1.5,w=exp(-pow((d-q)*13.,2.))*(1.-q/1.5);crest+=w;off+=normalize(u-c+1e-4)*w*sin((d-q)*42.);}
 vec2 bend=off*.030*(.35+near)*(1.-.62*load)+vec2(vn(u*3.+time*.4)-.5,vn(u*3.+time*.4+17.)-.5)*.010;vec4 m=mirrored*vec4(vP,1.);
 vec3 mine=texture2D(mirror,m.xy/m.w+bend).rgb*vec3(.82,.84,.98);float f=r/edge+.22*(fbm(u*2.4+time*.1)-.5),grow=load*1.35;
 vec3 c=mix(mine,over(bend)*1.04,smoothstep(grow+.02,grow-.20,f));c+=glow*smoothstep(.10,.0,abs(f-(grow-.09)))*step(.01,load)*(1.-smoothstep(.95,1.,load))*.32;
 c+=vec3(.85,.95,1.)*crest*(.08+.16*near);c=mix(c,c*.62,smoothstep(edge-.10,edge,r)*.7);c+=glow*smoothstep(edge-.14,edge-.03,r)*(.06+.40*load)*near;
 gl_FragColor=vec4(mix(vec3(.10,.07,.13),c,in_),max(in_,shore*.45));}`,
      {
        ...far.uniforms,
        ...kit.wet,
        near: this.#near,
        load: this.#load,
        glow: { value: colour("#a5e8fa") },
      },
      { transparent: true, depthWrite: false },
    );
    water.renderOrder = 2;
    water.position.y = 0.02;
    this.#dust = kit.sparks(
      90,
      (i, t) => {
        const q = (t * 0.32 + chance(i)) % 1;
        const a = chance(i, 2) * TURN;
        const r = Math.sqrt(chance(i, 3)) * 1.5;
        const much = this.#near.value * this.#load.value * Math.sin(q * Math.PI) * 0.9;
        return [Math.cos(a) * r * 1.2, 0.05 + q * (0.9 + chance(i, 4)), Math.sin(a) * r, much];
      },
      "#c4f2ff",
      0.04,
    );
    this.group.add(kit.lies(water), this.#dust.mesh);
  }
  step({ t, near, load, calm, pixels }: Show) {
    this.#near.value = near;
    this.#load.value = load;
    this.#dust.step(t, pixels, !calm && near > 0.02);
  }
}

export const kind: WayKind = {
  pictures: [],
  light: "#9fe3f5",
  hole: [0, 1.7],
  stand: [-0.9, 2.15],
  tall: { from: [-0.42, 3.4, 5.9], to: [-0.34, 0.45, 0.2], fov: 60 },
  wide: { from: [-0.4, 2.8, 5], to: [0, 0.45, 0], fov: 46 },
  beyond: 0,
  least: 3.6,
  stops: [],
  round: 1.7,
  sign: [0, 0, -2.3],
  leaps: true,
  // A jump into it, and down onto the ground of the other street.
  step(k, [x, z]): Step {
    const j = Math.min(1, k / IN);
    const lands = soft(OUT - 0.14, OUT, k);
    return {
      x: x * (1 - j),
      y: k < IN ? 0.84 * 4 * j * (1 - j) - 1.1 * soft(0.8, 1, j) : 1.1 * (1 - lands * lands),
      z: z * (1 - j),
      hidden: j >= 1 && k < OUT - 0.14,
    };
  },
  build: (kit, far) => new Puddle(kit, far),
};
