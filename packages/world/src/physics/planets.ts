import * as T from "three";
import { block } from "../ways/kit";
import { at, inked, one, outline, part } from "./ink";
import { type Hour, NOISE } from "./light";
import { spots } from "./place";
import type { Word } from "./words";
import { lookOf, type WorldId } from "./worlds";

/** A world as one sees it from far away, and its name. `earth`: to compare with. */
export type Ball = WorldId | "earth";
/** One of them that somebody chooses, in the order of the circles, with what is written over it. */
export interface Offer {
  world: WorldId;
  name: string;
  pull: string;
}
/** And one that stands beside the ruler in the end, as high as one jumped there. */
export interface Reached {
  world: Ball;
  at: number;
  name: string;
  high: string;
}

/** What is special about each: its bands, its spots, and the ice at its ends. */
const FACES: Partial<Record<Ball, string>> = {
  moon: "c=mix(c,a,.75*smoothstep(.50,.60,vn(q*2.1+7.)));pits(q,c,a);",
  mercury: "c=mix(c,a,.45*smoothstep(.50,.62,vn(q*3.1+2.)));pits(q,c,a);",
  // The bright plain that looks like a heart.
  pluto:
    "c=mix(c,a*1.2,.85*smoothstep(.48,.58,vn(q*1.9+1.)));vec2 h=vec2(d.z*1.5+.1,d.y*1.5+.25);c=mix(c,vec3(.98,.92,.84),smoothstep(.62,.54,length(vec2(h.x,h.y-.55*abs(h.x)))));",
  mars: "c=mix(c,a*1.1,.8*smoothstep(.50,.58,vn(q*2.3+4.)));c=mix(c,vec3(.97,.95,.95),smoothstep(.86,.90,abs(d.y)+.05*vn(q*9.)));",
  jupiter:
    "float y=d.y*7.+.5*vn(q*vec2(2.,9.));c=mix(c,a,smoothstep(.35,.55,abs(fract(y*.5)-.5)*2.));c=mix(c,vec3(.72,.36,.20),.5*smoothstep(.7,.8,vn(vec2(d.y*23.,q.x*3.))));vec2 s=vec2(d.z+.25,(d.y+.34)*1.8);c=mix(c,vec3(.80,.26,.14),smoothstep(.26,.21,length(s)));",
  venus: "float y=d.y*4.+1.3*vn(q*1.7)+d.z*1.2;c=mix(c,a,.7*smoothstep(.3,.7,abs(fract(y)-.5)*2.));",
  uranus: "c=mix(c,a,.35*smoothstep(-.2,.9,d.y));",
  neptune: "float y=d.y*5.+.8*vn(q*vec2(2.,7.));c=mix(c,a,.45*smoothstep(.75,.95,abs(fract(y)-.5)*2.));",
};
function ballOf(id: Ball, globe: T.Texture | undefined) {
  const { ground } = lookOf(id === "earth" ? "moon" : id);
  const v = (c: readonly number[]) => `vec3(${c.map((n) => n.toFixed(3)).join()})`;
  return new T.ShaderMaterial({
    uniforms: { map: { value: globe ?? null } },
    vertexShader:
      "varying vec3 d,vN,vP;varying vec2 vU;void main(){d=normalize(position);vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: `precision highp float;varying vec3 d,vN,vP;varying vec2 vU;uniform sampler2D map;${NOISE}
void pits(vec2 q,inout vec3 c,vec3 a){for(float k=0.;k<2.;k++){vec2 g=q*(2.6+k*3.1)+k*7.,i=floor(g),f=fract(g)-.5-.5*(vec2(hash(i),hash(i+7.))-.5);float r=.12+.2*hash(i+3.),l=length(f)/r;if(hash(i+11.)<.55){c=mix(c,a*.9,.6*smoothstep(1.,.8,l));c=mix(c,c*1.18,smoothstep(.25,.1,abs(l-1.08))*step(f.y,0.));c=mix(c,a*.55,smoothstep(.14,.05,abs(l-1.)));}}}
void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP);vec2 q=vec2(atan(d.z,-d.x)*1.2,d.y*1.9);vec3 a=${v(ground[2])},c=${v(ground[1])};${id === "earth" ? "c=texture2D(map,vU).rgb*1.1;c=mix(c,vec3(.97,.98,1.),.9*smoothstep(.60,.65,vn(vU*vec2(22.,15.))*.6+vn(vU*vec2(70.,50.))*.4));" : (FACES[id] ?? "")}
 float l=dot(n,normalize(vec3(-.55,.62,-.56)));c*=.93+.14*vn(q*13.);c*=mix(vec3(.34,.31,.50),vec3(1.10,1.07,1.),.35*smoothstep(-.35,.5,l)+.65*smoothstep(.0,.05,l+(vn(q*5.)-.5)*.1));
 c+=.28*smoothstep(.93,.97,l);float k=dot(n,e);c=mix(c,vec3(.055,.04,.085),smoothstep(.30,.22,k)*.95);gl_FragColor=vec4(c,1.);}`,
  });
}

/** The worlds, on their stands before the ruler, or beside it. */
export class Planets {
  readonly group = new T.Group();
  readonly #balls = new Map<Ball, T.Mesh>();
  readonly #stands: T.Group[];
  readonly #globe: T.Texture | undefined;
  readonly #shape = new T.SphereGeometry(1, 28, 18);
  #offers: readonly Offer[] = [];
  #reached: readonly Reached[] = [];

  constructor(now: Hour, globe: T.Texture | undefined, gold: string) {
    this.#globe = globe;
    // Like a goblet: a round foot, a thin stem, and a ring that the ball lies in.
    const g = one([
      part(at(new T.CylinderGeometry(0.15, 0.19, 0.07, 18), 0, 0.035, 0)),
      part(at(new T.CylinderGeometry(0.035, 0.075, 0.6, 10), 0, 0.37, 0)),
      part(at(new T.CylinderGeometry(0.14, 0.05, 0.13, 16, 1, true), 0, 0.71, 0)),
      part(at(block(0.03, 0.03, 0.03, 0.01), 0, 0.68, 0)),
    ]);
    const paint = inked(now, gold);
    const ink = outline(g, 0.01);
    this.#stands = [0, 1, 2].map(() => {
      const s = new T.Group();
      s.add(new T.Mesh(g, paint), new T.Mesh(ink.geometry, ink.material));
      this.group.add(s);
      return s;
    });
  }
  #ball(id: Ball) {
    let b = this.#balls.get(id);
    if (!b) {
      b = new T.Mesh(this.#shape, ballOf(id, this.#globe));
      b.rotation.set(0.1, 0, 0.16);
      this.#balls.set(id, b);
      this.group.add(b);
    }
    return b;
  }
  set(offers: readonly Offer[], reached: readonly Reached[]) {
    [this.#offers, this.#reached] = [offers, reached];
    for (const { world } of [...offers, ...reached]) this.#ball(world);
  }
  /** `side`: how far to the left and right of the ruler they are, and `big`: how big, in metres. */
  step(
    time: number,
    show: number,
    words: Word[],
    ruler: { x: number; z: number; side: number; big: number },
  ) {
    for (const b of this.#balls.values()) b.visible = false;
    for (const s of this.#stands) s.visible = false;
    const first = spots.findIndex((s) => s.stage === "leap");
    this.#offers.forEach(({ world, name, pull }, i) => {
      const s = spots[first + i];
      const [ball, stand] = [this.#ball(world), this.#stands[i]];
      if (!s || !stand) return;
      const r = Math.max(0.3, s.r);
      const size = r * 0.56;
      const x = s.x + r + 0.24;
      stand.visible = ball.visible = show > 0.5;
      stand.position.set(x, 0, s.z);
      stand.scale.setScalar(r * 2);
      ball.scale.setScalar(size);
      ball.position.set(x, r * 1.5 + size * 0.86, s.z);
      ball.rotation.y = time * 0.25 + i;
      // Under it, on the grass, where nothing stands behind the words.
      const low = ball.position.y - size;
      words.push({
        key: "world",
        text: pull,
        gold: true,
        size: 20,
        at: new T.Vector3(x, low - 0.5, s.z),
        show,
      });
      words.push({ key: "world", text: name, size: 15, at: new T.Vector3(x, low - 0.16, s.z), show });
    });
    // On each side they stand over one another, each at its line, or a little over it when it is narrow there.
    const { x, z, side, big } = ruler;
    const free = [-9, -9];
    [...this.#reached]
      .sort((a, b) => a.at - b.at)
      .forEach(({ world, at: high, name, high: text }, i) => {
        const ball = this.#ball(world);
        // On the left there is whoever plays, so what is low stands on the right.
        const way = high < 2.5 || i % 2 ? 1 : 0;
        const y = Math.max(high, (free[way] ?? 0) + big * 2.5);
        free[way] = y;
        ball.visible = show > 0.5;
        ball.scale.setScalar(big);
        ball.position.set(x, y, z + (way ? 1 : -1) * side);
        ball.rotation.y = time * 0.25 + i;
        // A name begins where its ball ends. Nine letters are about as wide as four balls.
        const half = Math.max(big * 0.9, name.length * big * 0.25);
        const out = z + (way ? 1 : -1) * (side + big * 1.25 + half);
        words.push({ key: "reached", text: name, size: 14, at: new T.Vector3(x, y + big * 0.55, out), show });
        words.push({ key: "reached", text, size: 15, colour: "#7dffc0", at: new T.Vector3(x, y - big * 0.6, out), show }); // biome-ignore format: in a line
      });
  }
}
