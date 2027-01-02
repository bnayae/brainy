import * as T from "three";
import { Form, INNER, KINDS } from "./form";
import { type BirdKind, birds } from "./kinds";
import { type Flight, flightAt, type Ride } from "./soar";

const vertexShader = `attribute vec2 skin;attribute float under,kind;varying vec3 n,eye;varying vec2 u;varying float low,of;
void main(){u=skin;low=under;of=kind;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);eye=cameraPosition-p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
// The colours are those of its coat. The sky lights it from above, and the ground from below.
const fragmentShader = `uniform vec3 sun,sky,rocks,air,back,belly,above,behind,below,ends,tail,collar,neck,face,beak,leg,pupil,patchC,bandC;uniform vec2 patchAt;uniform float inner;uniform vec3 bandAt;uniform float haze,seen;varying vec3 n,eye;varying vec2 u;varying float low,of;
float is(float k){return step(abs(of-k),.4);}
float rows(float a){return abs(fract(a)-.5)*2.;}
void main(){
 vec3 N=normalize(n),E=normalize(eye);
 vec3 c=mix(back,belly,low);float shine=.1;
 float wing=is(${KINDS.wing}.);
 // The feathers of the arm lie side by side, and the small ones before them in rows.
 float lines=smoothstep(.72,1.,rows(u.x*19.))*smoothstep(.42,.6,u.y);
 float scales=smoothstep(.6,1.,rows(u.y*9.+.25*sin(u.x*70.)))*(1.-smoothstep(.4,.52,u.y));
 c=mix(c,mix(mix(above,behind,smoothstep(.45,.95,u.y)*(1.-.6*u.x)),below,low),wing);
 c*=1.-wing*max(lines*.42,scales*.2);
 float root=mix(patchAt.x,patchAt.y,smoothstep(.1,1.,u.x))+.03*abs(sin(u.x*58.));
 float patch_=wing*low*step(.01,patchAt.x)*smoothstep(.05,.075,u.y)*(1.-smoothstep(root-.015,root+.015,u.y))*smoothstep(.03,.07,u.x)*(1.-smoothstep(.985,1.,u.x));
 c=mix(c,patchC*(1.-.07*scales),patch_);
 float band=wing*(1.-low)*smoothstep(bandAt.x-.01,bandAt.x+.01,u.y+.02*sin(u.x*58.)*step(1.,bandAt.y))*(1.-smoothstep(bandAt.y-.01,bandAt.y+.01,u.y))*smoothstep(.06,.1,u.x)*(1.-smoothstep(bandAt.z-.08,bandAt.z+.02,u.x));
 c=mix(c,bandC*(1.-.3*lines),band);
 // Each long feather has its shaft, and is a little paler to its base.
 float finger=is(${KINDS.finger}.),tails=is(${KINDS.tail}.);
 float in_=inner*smoothstep(.3,.62,(of-${KINDS.finger}.)/${INNER}+.25*(.5-u.x));
 c=mix(c,mix(ends,mix(behind,below,low),max(in_,.35*(1.-smoothstep(0.,.4,u.x)))),finger);
 c=mix(c,tail,tails);
 c+=max(finger,tails)*.05*(1.-smoothstep(.0,.35,fwidth(u.y)))*(1.-smoothstep(.03,.07,abs(u.y-.42)));
 c=mix(c,collar,is(${KINDS.ruff}.));
 float head=is(${KINDS.head}.);
 c=mix(c,mix(neck,face,smoothstep(.15,.75,u.x)),head);
 c=mix(c,beak,is(${KINDS.beak}.));
 c=mix(c,leg,is(${KINDS.leg}.));
 // Its eye is on both sides of the head.
 float side=min(abs(u.y-.25),abs(u.y-.75));
 float iris=head*(1.-smoothstep(.045,.06,length(vec2((u.x-.6)*.55,side*1.5-.02))));
 c=mix(c,pupil,iris);
 shine=mix(shine,.25,max(head,is(${KINDS.beak}.)));
 float d=dot(N,sun),k=smoothstep(-.1,.3,d);
 vec3 light=mix(vec3(.74,.70,.82),vec3(1.06,1.02,.96),k)+rocks*.26*max(0.,-N.y);
 vec3 o=c*light;
 // What is black still shows its form by the sky on it, and by the light around its edge.
 o+=sky*.06*smoothstep(-.2,1.,N.y);
 o+=rocks*.035*max(0.,-N.y);
 o+=vec3(1.,.93,.82)*.16*pow(1.-max(0.,dot(N,E)),3.)*smoothstep(-.3,.6,d);
 o+=shine*smoothstep(.3,.75,pow(max(0.,dot(N,normalize(sun+E))),22.));
 gl_FragColor=vec4(mix(o,air,haze),seen);
 #include <colorspace_fragment>
}`;
const inkVertex =
  "attribute vec3 edge;uniform float thick;void main(){vec4 p=modelMatrix*vec4(position,1.);p.xyz+=normalize(mat3(modelMatrix)*edge)*thick;gl_Position=projectionMatrix*viewMatrix*p;}";
const inkFragment =
  "uniform vec3 ink,air;uniform float haze,seen;void main(){gl_FragColor=vec4(mix(ink,air,haze),seen);\n#include <colorspace_fragment>\n}";

/** The air around it: the sky that lights it from above, the ground from below, and the colour that far things take. */
export interface Air {
  sky: string;
  ground: string;
  far: string;
}
/** A bird that flies: a body, wings with shoulder, elbow and wrist, and feathers that the air bends. */
export class Bird {
  /** It stands where its rounds have their middle. */
  readonly group = new T.Group();
  readonly #bird = new T.Group();
  readonly #form: Form;
  readonly #geo = new T.BufferGeometry();
  readonly #mats: T.ShaderMaterial[];
  /** How it flies. */
  readonly ride: Ride;
  readonly #u;
  /** `size`: half of its open wings, and `thick`: its line of ink, both in metres. `ride`: what is other about its way here. */
  constructor(
    kind: BirdKind,
    o: { sun: T.Vector3; air: Air; size: number; order?: number; thick?: number; ride?: Partial<Ride> },
  ) {
    const { build, coat, ride } = birds[kind];
    const { sun, air, size, order = 0, thick = size * 0.0042 } = o;
    this.ride = { ...ride, ...o.ride };
    this.#form = new Form(build);
    const g = this.#geo;
    const f = this.#form;
    const put = (name: string, a: Float32Array, n: number, moves = false) => {
      const at = new T.BufferAttribute(a, n);
      if (moves) at.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, at);
    };
    put("position", f.position, 3, true);
    put("normal", f.normal, 3, true);
    put("edge", f.edge, 3, true);
    put("skin", f.skin.filter((_, i) => i % 3 < 2), 2); // biome-ignore format: one line each
    put("under", f.skin.filter((_, i) => i % 3 === 2), 1); // biome-ignore format: one line each
    put("kind", f.kind, 1);
    g.setIndex(f.index);
    const color = (c: string) => ({ value: new T.Color(c) });
    this.#u = {
      back: color(coat.back),
      belly: color(coat.belly),
      above: color(coat.above),
      behind: color(coat.behind),
      below: color(coat.below),
      ends: color(coat.ends),
      inner: { value: coat.inner },
      tail: color(coat.tail),
      collar: color(coat.collar),
      neck: color(coat.head[0]),
      face: color(coat.head[1]),
      beak: color(coat.beak),
      leg: color(coat.leg),
      pupil: color(coat.eye),
      patchC: color(coat.patch.color),
      patchAt: { value: new T.Vector2(coat.patch.root, coat.patch.hand) },
      bandC: color(coat.band.color),
      bandAt: { value: new T.Vector3(coat.band.from, coat.band.to, coat.band.out) },
      sun: { value: sun },
      sky: { value: new T.Color(air.sky) },
      rocks: { value: new T.Color(air.ground) },
      air: { value: new T.Color(air.far) },
      ink: { value: new T.Color("#120d15") },
      haze: { value: 0 },
      seen: { value: 1 },
      thick: { value: thick },
    };
    const uniforms = this.#u;
    this.#mats = [
      new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: inkVertex,
        fragmentShader: inkFragment,
        side: T.BackSide,
      }),
    ];
    for (const m of this.#mats) {
      const mesh = new T.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.#bird.add(mesh);
    }
    this.#bird.scale.setScalar(size);
    this.group.add(this.#bird);
  }
  /** How much of the air between takes its colour away, from 0 to 1. */
  set haze(k: number) {
    this.#u.haze.value = k;
  }
  /** It comes, or goes away: from 0 to 1. */
  set seen(k: number) {
    this.#u.seen.value = k;
    for (const m of this.#mats) m.transparent = k < 1;
  }
  /** Where it is, and how it holds itself, at that time. `stays`: it is followed, so that it only turns. */
  step(time: number, stays = false): Flight {
    const f = flightAt(this.ride, time);
    this.#form.bends(f.bent);
    for (const name of ["position", "normal", "edge"]) {
      const a = this.#geo.getAttribute(name);
      if (a) a.needsUpdate = true;
    }
    const b = this.#bird;
    if (!stays) b.position.set(...f.at);
    // It looks along x. First it leans over, then it lifts its front, and then it turns to where it goes.
    const [x, y, z] = f.way;
    b.rotation.order = "YZX";
    b.rotation.set(f.roll, Math.atan2(-z, x), Math.asin(y) + f.pitch);
    return f;
  }
  dispose() {
    this.group.removeFromParent();
    this.#geo.dispose();
    for (const m of this.#mats) m.dispose();
  }
}
