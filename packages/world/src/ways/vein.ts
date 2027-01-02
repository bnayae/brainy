import * as T from "three";
import type { Far } from "./far";
import { chance, type Kit, soft } from "./kit";
import type { Show, Step, Way, WayKind } from "./way";

/**
 * Into the blood vessels: the knee of the bronze skeleton in the floor glows, because something is wrong there. Whoever
 * comes close sees the bronze open, and under it a vessel with its cells and its light. One jumps in.
 */
const TURN = Math.PI * 2;
/** How wide it is when it is open, in metres from its middle. */
const WIDE = 0.98;
/** When the feet are at the floor, as a part of the way through. */
const IN = 0.5;

class Vein implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #open = { value: 0 };
  readonly #asleep = { value: 0.95 };
  readonly #sparks;

  constructor(kit: Kit) {
    const floor = kit.pane(
      new T.CircleGeometry(2.3, 64).rotateX(-Math.PI / 2),
      `float cellAt(vec2 u,out float side){vec2 i=floor(u),f=fract(u);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),q=i+g;q.x=mod(q.x,9.);vec2 o=.5+.30*vec2(vn(q*7.3+3.)*2.-1.,vn(q*5.1+40.)*2.-1.)+vec2(.5*mod(q.y,2.),0.);float d=length((g+o-f)*vec2(1.,.8));if(d<a){b=a;a=d;}else if(d<b)b=d;}side=b-a;return a;}
void main(){float r=length(vO.xz),a=atan(vO.z,vO.x),beat=exp(-pow(fract(time*1.05)-.12,2.)/.006)+.5*exp(-pow(fract(time*1.05)-.34,2.)/.006);
 float edge=${WIDE.toFixed(2)}*open*(1.+.05*sin(a*3.+1.)+.03*sin(a*7.+time*.6)),hole=smoothstep(edge+.012,edge-.012,r);
 // What is under the floor: a round vessel that goes straight down and bends away.
 vec3 d=normalize(vP-cameraPosition);vec2 o=vO.xz,w=d.xz;float R=1.06,aa=max(dot(w,w),1e-4),bb=dot(o,w),cc=dot(o,o)-R*R,t=(-bb+sqrt(max(0.,bb*bb-aa*cc)))/aa,deep=min(9.,-d.y*t);vec2 h=o+w*t;
 float turn=atan(h.y,h.x)/6.2831853+.5,side;float c=cellAt(vec2(turn*9.,deep*1.5+time*.35),side);
 vec3 wall=mix(vec3(.34,.05,.11),vec3(.95,.34,.34),smoothstep(.02,.16,side))*(1.-.45*smoothstep(.20,.13,c));
 float far=1.-exp(-deep*deep*.17);vec3 in_=mix(wall*(.55+.5*exp(-deep)),vec3(1.,.66,.36)*(1.05+.18*beat),far);in_*=mix(.45,1.,smoothstep(edge,edge-.22,r));
 // The glow that lies on the bronze, and two rings that go out with every beat.
 float glows=(asleep+(1.-asleep)*near)*(.74+.26*beat);vec3 ember=vec3(1.,.32,.10);float ring=0.;for(int i=0;i<2;i++){float q=fract(time*.525+float(i)*.5);ring+=exp(-pow((r-.25-q*1.75)*11.,2.))*(1.-q)*(.75+.25*near);}
 float halo=exp(-pow(max(0.,r-edge)*1.9,2.))*.62+.20*exp(-r*1.3);vec3 out_=ember*(halo*glows+ring*.55*glows)+vec3(1.,.74,.42)*exp(-pow((r-edge)*22.,2.))*open*.9;
 float much=clamp(max(out_.r,0.),0.,1.);gl_FragColor=vec4(mix(out_/max(much,.001),in_,hole),max(hole,much)*smoothstep(2.3,1.7,r));}`,
      { near: this.#near, open: this.#open, asleep: this.#asleep },
      { transparent: true, depthWrite: false },
    );
    floor.renderOrder = 3;
    floor.position.y = 0.03;
    // The same lights that show the way down there.
    this.#sparks = kit.sparks(
      46,
      (i, t) => {
        const q = (t * 0.3 + chance(i)) % 1;
        const a = chance(i, 2) * TURN + q * 1.6;
        const r = Math.sqrt(chance(i, 3)) * WIDE * 0.86;
        // A few of them rise also while nobody is near, so that one sees from afar where it is.
        const much = Math.max(i % 4 ? 0 : 0.7, this.#near.value * this.#open.value) * Math.sin(q * Math.PI);
        return [Math.cos(a) * r, 0.05 + q * (0.7 + chance(i, 4) * 1.3), Math.sin(a) * r, much];
      },
      "#a8f0ff",
      0.05,
    );
    this.group.add(kit.lies(floor), this.#sparks.mesh);
  }
  step({ t, near, load, open, calm, pixels }: Show) {
    this.#near.value = near;
    // It opens a little for whoever is near, and all the way once one can go in.
    this.#open.value = near * (0.3 + 0.45 * load + 0.25 * open);
    this.#sparks.step(t, pixels, !calm);
  }
}

export const kind: WayKind = {
  pictures: [],
  light: "#ff8a4a",
  hole: [0, WIDE],
  stand: [0, 1.5],
  // The other bones of the plate are close, and each of them has something to say.
  reach: 1.05,
  // The bones beside it have something to say too.
  opens: 1.4,
  tall: { from: [0.1, 3.5, 4.6], to: [0, 0.1, 0.1], fov: 58 },
  wide: { from: [0.2, 3, 4.2], to: [0, 0.35, 0], fov: 46 },
  beyond: 0,
  least: 1.8,
  stops: [],
  round: WIDE,
  // A jump, and then down into it.
  step(k, [x, z]): Step {
    const j = Math.min(1, k / IN);
    return {
      x: x * (1 - j),
      y: 0.8 * 4 * j * (1 - j) - 1.7 * soft(0.72, 1, j),
      z: z * (1 - j),
      hidden: j >= 1,
    };
  },
  build: (kit: Kit, _far: Far) => new Vein(kit),
};
