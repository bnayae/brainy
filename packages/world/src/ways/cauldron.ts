import * as T from "three";
import { chance, colour, contact, type Kit, type Look, at as put, soft, turned } from "./kit";
import type { Show, Step, Way, WayKind } from "./way";

/**
 * To the street of the old Greek stories: a cauldron of bronze. One bends over it, the water turns until a whole sea lies
 * under it, and one jumps in.
 */
const TURN = Math.PI * 2;
const RIM = 1.06;
/** When the feet touch the water, as a part of the way through. */
const IN = 0.42;

class Cauldron implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #band = { value: 0 };
  readonly #spill;
  readonly #steam;
  readonly #lift;
  readonly #drops;
  /** When someone jumped in. */
  #splash = -9;

  constructor(kit: Kit) {
    const stone: Look = { map: kit.picture("slab"), size: [1.6, 0.27], tint: "#cbc5d2" };
    // Around its wall runs a band of the pattern that winds and never ends. It wakes with light.
    const bronze: Look = {
      tint: "#6b4429",
      metal: 0.6,
      patina: 0.55,
      uniforms: { band: this.#band },
      more: `float r=length(vO.xz),wall=step(.7,r),y=(vO.y-.70)/.20,line=(step(abs(vO.y-.665),.011)+step(abs(vO.y-.935),.011))*wall;
 vec2 p=fract(vec2(atan(vO.x,vO.z)/6.2831853*26.,y))*8.;float key=0.;
 #define BAR(a,b,c,d) key=max(key,step(a,p.x)*step(p.x,c)*step(b,p.y)*step(p.y,d));
 BAR(0.,0.,8.,1.)BAR(0.,0.,1.,7.)BAR(0.,6.,6.,7.)BAR(5.,2.4,6.,7.)BAR(2.4,2.4,6.,3.4)BAR(2.4,2.4,3.4,5.)
 key*=step(0.,y)*step(y,1.)*step(.8,r);c=mix(c,vec3(.10,.07,.10),min(line,1.)*.8);c=mix(c,vec3(.95,.70,.36)*(.55+.4*lit),key*.85);own+=vec3(.25,.95,.88)*key*band;`,
    };
    const it = kit
      .solid()
      .add(new T.CylinderGeometry(1.36, 1.42, 0.12, 40), stone, [0, 0.06, 0])
      .add(new T.CylinderGeometry(1.14, 1.2, 0.1, 40), stone, [0, 0.17, 0])
      .add(
        turned(
          [
            [0, 0.36],
            [0.34, 0.37],
            [0.62, 0.45],
            [0.84, 0.62],
            [0.93, 0.82],
            [0.9, 1],
            [0.86, 1.06],
            [0.99, 1.12],
            [1.02, 1.16],
            [1, 1.2],
            [0.9, 1.19],
            [0.84, 1.12],
            [0.82, 1],
          ],
          56,
        ),
        bronze,
      );
    for (const x of [-1, 1])
      it.add(new T.TorusGeometry(0.15, 0.03, 8, 22), bronze, [x * 1.02, 0.93, 0, 0, Math.PI / 2], 0.008).add(
        new T.SphereGeometry(0.055, 12, 8),
        bronze,
        [x * 0.96, 1.07, 0],
        0.006,
      );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TURN + Math.PI / 3;
      const leg = new T.CatmullRomCurve3(
        (
          [
            [0.62, 0.62],
            [0.86, 0.5],
            [0.78, 0.34],
            [0.7, 0.26],
            [0.82, 0.21],
          ] as const
        ).map(([r, y]) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)),
      );
      it.add(new T.TubeGeometry(leg, 16, 0.062, 9), bronze, [], 0.009).add(
        new T.SphereGeometry(0.1, 14, 9).scale(1, 0.62, 1.25),
        bronze,
        [Math.sin(a) * 0.86, 0.265, Math.cos(a) * 0.86, 0, a],
        0.008,
      );
    }
    // What lies deep in the water moves less than what is near, so one looks far down.
    const water = kit.pane(
      new T.CircleGeometry(0.88, 64).rotateX(-Math.PI / 2),
      `void main(){vec2 u=vO.xz;float r=length(u)/.88,a=atan(u.y,u.x);vec3 V=normalize(cameraPosition-vP);vec2 deep=u-V.xz/max(.3,V.y)*1.1;float w=(1.-load)*near,tw=w*(3.2*(1.-r)+time*.25);vec2 d=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*deep;
 vec2 wob=vec2(vn(u*4.+time*.5)-.5,vn(u*4.+time*.5+31.)-.5)*.035;vec3 sea=texture2D(pic,vec2(.5,.5)+(vec2(d.x,-d.y)*vec2(.155,.262)+wob*.15)/vec2(.32,.54)).rgb;
 vec3 dusk=mix(vec3(.10,.09,.19),vec3(.42,.27,.40),smoothstep(-.6,.8,-u.y+.5*(vn(u*2.5+time*.2)-.5)));dusk+=vec3(.95,.62,.4)*smoothstep(.62,.7,vn(u*vec2(3.,9.)+time*.3))*.18;
 float arms=.5+.5*sin(a*3.+r*9.-time*2.2);vec3 whirl=mix(vec3(.04,.24,.32),vec3(.35,.95,.88),pow(arms,3.)*(.35+.65*(1.-r))),c=mix(dusk,whirl,near*.75*(1.-smoothstep(.35,.8,load)));
 float reach=load*1.5-.12,edge=r+.3*(fbm(u*3.+time*.15)-.5);c=mix(c,sea*1.06,smoothstep(reach,reach-.38,edge));c+=glow*exp(-pow((edge-reach+.12)*9.,2.))*.35*step(.03,load)*step(load,.97);
 c=mix(c,vec3(.80,1.,.96),smoothstep(.93,1.,r+.05*(vn(vec2(a*6.,time))-.5))*(.15+.6*near));c+=smoothstep(.80,.86,vn(u*7.+vec2(time*.5,-time*.3)))*(.10+.25*near)*(1.-r);gl_FragColor=vec4(c,1.);}`,
      {
        near: this.#near,
        load: this.#load,
        pic: { value: kit.picture("sea") },
        glow: { value: colour("#9ffff0") },
      },
    );
    this.#lift = kit.sparks(
      150,
      (i, t) => {
        const q = (t * (0.16 + 0.12 * chance(i, 2)) + chance(i)) % 1;
        const a = chance(i, 3) * TURN + q * 4.5;
        const r = 0.75 * (1 - 0.55 * q);
        const much = this.#near.value * Math.sin(q * Math.PI) * (0.2 + 0.8 * this.#load.value);
        return [Math.cos(a) * r, 1.1 + q * 1.5, Math.sin(a) * r, much];
      },
      "#a8fff2",
      0.045,
    );
    this.#drops = kit.sparks(
      110,
      (i, t) => {
        const q = t - this.#splash - chance(i, 4) * 0.08;
        if (q < 0 || q > 1.1) return [0, -9, 0, 0];
        const a = chance(i) * TURN;
        const v = (0.5 + chance(i, 2) * 0.9) * q * 0.9;
        return [
          Math.cos(a) * v,
          1.08 + (2 + 1.5 * chance(i, 3)) * q - 3.4 * q * q,
          Math.sin(a) * v,
          1 - q / 1.1,
        ];
      },
      "#c8fff6",
      0.075,
    );
    // Light that stands in the steam over it.
    this.#steam = kit.pane(
      new T.CylinderGeometry(1.05, 0.84, 1.7, 40, 1, true),
      "void main(){float f=pow(abs(dot(normalize(vN),normalize(cameraPosition-vP))),1.6),s=fbm(vec2(vU.x*9.+time*.12,vU.y*2.-time*.35));gl_FragColor=vec4(glow*f*pow(1.-vU.y,1.8)*(.35+.9*s)*(.16*near+.42*load),1.);}",
      { near: this.#near, load: this.#load, glow: { value: colour("#6fe9dc") } },
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    );
    this.#steam.renderOrder = 5;
    this.#steam.visible = false;
    this.#spill = kit.spill(1.2, 2.6, "#7ff0e4");
    this.#spill.mesh.position.z = 1.2;
    this.group.add(
      it.build(),
      contact(3.9, 3.9),
      put(water, 0, RIM, 0),
      put(this.#steam, 0, 1.95, 0),
      this.#lift.mesh,
      this.#drops.mesh,
      this.#spill.mesh,
    );
  }
  step({ t, near, load, through, calm, pixels }: Show) {
    this.#near.value = near;
    this.#load.value = load;
    this.#band.value = near * (0.18 + 0.5 * load);
    if (through > IN && t - this.#splash > 4) this.#splash = t;
    const on = !calm && near > 0.02;
    this.#steam.visible = near > 0.02;
    this.#lift.step(t, pixels, on);
    this.#drops.step(t, pixels, on && t - this.#splash < 1.3);
    this.#spill.power = 0.05 * near + 0.32 * load;
  }
}

export const kind: WayKind = {
  pictures: ["slab", "sea"],
  light: "#5fe0d8",
  hole: [RIM, 0.85],
  stand: [-0.55, 1.75],
  tall: { from: [-0.05, 4, 3.6], to: [0, 0.8, 0.25], fov: 56 },
  wide: { from: [-0.5, 3.6, 3.8], to: [0, 0.8, 0.1], fov: 46 },
  beyond: 0,
  least: 3,
  stops: [[0, 0, 1.2, 1.2, 1.5]],
  round: 1.2,
  // A jump over the rim, and down.
  step(k, [x, z]): Step {
    const j = Math.min(1, k / IN);
    const sinks = soft(0.72, 1, j);
    return {
      x: x * (1 - j),
      y: 0.84 * 4 * j * (1 - j) + 0.75 * j - sinks * 0.96,
      z: z * (1 - j),
      hidden: j >= 1,
    };
  },
  build: (kit) => new Cauldron(kit),
};
