import * as T from "three";
import { type Build, Form, KINDS, LINES, lines } from "./form";
import { type BirdKind, birds, type Coat } from "./kinds";
import { PAGE, PARTS } from "./plumage";
import { type Flight, flightAt, type Ride } from "./soar";
import { places } from "./wing.glsl";

const vertexShader = `${places}
varying vec3 n,eye,u;varying vec2 of;
void main(){vec3 p,m,e;places(p,m,e);u=skin;of=kind;n=normalize(mat3(modelMatrix)*m);vec4 q=modelMatrix*vec4(p,1.);eye=cameraPosition-q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`;
/** What of the plumage lies at a spot. Whoever has none yet is plain. */
const wears = `uniform sampler2D map;uniform float has;
bool is(int k){return abs(of.x-float(k))<.5;}
vec4 part(float from,float to,vec2 p){return texture2D(map,vec2(p.x,1.-mix(from+1.,to-1.,p.y)/${PAGE}.),-1.);}
vec4 worn(){if(has<.5)return vec4(.5,u.xy,1.);
 if(is(${KINDS.wing}))return u.z>.5?part(${PARTS.below.join(".,")}.,u.xy):part(${PARTS.above.join(".,")}.,u.xy);
 if(is(${KINDS.body}))return vec4(part(${PARTS.body.join(".,")}.,u.xy).r,u.xy,1.);
 if(is(${KINDS.ruff}))return vec4(part(${PARTS.body.join(".,")}.,vec2(.3+u.x*.24,fract(u.y*1.))).r,u.xy,1.);
 if(is(${KINDS.head}))return vec4(part(${PARTS.head.join(".,")}.,u.xy).r,u.xy,1.);
 if(is(${KINDS.beak})||is(${KINDS.leg}))return vec4(.5,u.xy,1.);
 return vec4(part(${PARTS.quill.join(".,")}.,u.xy).r,u.xy,1.);}`;
// The colours are those of its coat. The sky lights it from above, and the ground from below.
const fragmentShader = `uniform vec3 sun,sky,rocks,air,back,belly,above,behind,below,ends,tail,collar,neck_,face,crown,beak,leg,pupil,patchC,bandC;uniform vec2 patchAt;uniform vec3 bandAt;uniform float haze,seen,inner,detail;
varying vec3 n,eye,u;varying vec2 of;
${wears}
void main(){
 // From afar it is plain: dark wings, the light patch under them, and no single feather.
 vec4 w=worn();float whole=mix(1.,clamp((w.a-.5)/max(fwidth(w.a),.02)+.5,0.,1.),step(.2,detail));if(whole<.02)discard;
 vec3 N=normalize(n),E=normalize(eye);float low=u.z,tone=mix(.5,w.r,detail),shine=0.,strong=is(${KINDS.body})?.62:1.;
 vec3 c=mix(back,belly,smoothstep(.13,.2,.5-abs(.5-u.y)+.02*sin(u.x*60.)));
 if(is(${KINDS.wing})){
  // Which colour a small feather has goes by where its tip is, so that a patch ends where feathers end.
  c=low>.5?below:above;
  float to=mix(patchAt.x,patchAt.y,smoothstep(.1,1.,w.g));
  if(low>.5&&patchAt.x>0.){float in_=w.b<.3?0.:1.-smoothstep(to-.04,to+.2,w.b);c=mix(w.b<.3?ends*.8:c,patchC,in_);strong=mix(1.,.62,in_);}
  if(low<.5&&w.b>bandAt.x&&u.y>bandAt.x-.03&&w.b<bandAt.y&&w.g<bandAt.z){c=bandC;strong=.7;}
 }else if(is(${KINDS.finger})||is(${KINDS.arm})){
  // Each of them is a little other than the one beside it.
  float own=fract(sin(of.y*91.7+of.x*3.1)*43758.5);
  vec3 arm=mix(behind,below,low);
  c=is(${KINDS.arm})?arm:mix(ends,arm,inner*smoothstep(.3,.62,of.y+.25*(.5-u.x)));
  c*=mix(1.,.84+.32*own,detail);strong=1.3;
 }else if(is(${KINDS.tail}))c=tail*(1.-.25*of.y);
 else if(is(${KINDS.ruff})){c=collar;strong=1.25;}
 else if(is(${KINDS.head})){
  c=mix(neck_,face,smoothstep(.2,.55,u.x+.06*sin(u.y*31.)));
  float top=1.-smoothstep(.1,.17,min(u.y,1.-u.y)+.018*sin(u.x*23.)+.01*sin(u.x*61.+2.)+(tone-.5)*.1);
  c=mix(c,crown,top*smoothstep(.2,.4,u.x));strong=.6;
  // Its eye is on both sides of the head.
  float side=min(abs(u.y-.25),abs(u.y-.75)),far=length(vec2((u.x-.6)*.55,side*1.5-.02));
  c=mix(c,crown*.6,(1.-smoothstep(.06,.1,far))*.7);
  float iris=1.-smoothstep(.042,.052,far);c=mix(c,pupil,iris);strong*=1.-iris;
  shine=.06+.5*iris*step(.5,1.-smoothstep(.0,.03,length(vec2((u.x-.585)*.55,side*1.5-.035))));
 }else if(is(${KINDS.beak})){c=mix(beak,beak*.62,smoothstep(.75,1.,u.x));shine=.12;}
 else if(is(${KINDS.leg}))c=leg;
 // The brush: dark between the feathers, and light strokes on them.
 float k=(tone-.5)*2.*strong*mix(1.,.42,smoothstep(.1,.7,dot(c,vec3(.3,.5,.2))));
 c=k<0.?mix(c,c*.16,min(1.,-k*1.15)):mix(c,c*2.3+.05,min(1.,k));
 float d=dot(N,sun),l=smoothstep(-.25,.4,d+(tone-.5)*.5);
 vec3 shade=mix(vec3(.62,.58,.72),.4+.42*sky,smoothstep(.35,.7,dot(c,vec3(.3,.5,.2)))),light=mix(shade,vec3(1.1,1.04,.96),l)+rocks*.24*max(0.,-N.y);
 vec3 o=c*light;
 // What is dark still shows its form: the sky lies on its back, more on a light stroke than between the feathers.
 o+=sky*.07*smoothstep(-.1,1.,N.y)*(.35+1.3*tone);
 o+=rocks*.045*max(0.,-N.y)*(.35+1.3*tone);
 o+=vec3(1.,.9,.76)*.1*pow(1.-max(0.,dot(N,E)),3.)*smoothstep(-.3,.6,d)*(.3+1.4*tone);
 o+=shine*smoothstep(.3,.75,pow(max(0.,dot(N,normalize(sun+E))),18.));
 // Between two rows of feathers one sees into the wing, and there it is dark.
 if(!gl_FrontFacing)o=mix(o*.7,vec3(.006,.004,.007),smoothstep(.45,1.,detail));
 gl_FragColor=vec4(mix(o,air,haze),seen*whole);
 #include <colorspace_fragment>
}`;
const inkVertex = `${places}
uniform float thick,detail;varying vec3 u;varying vec2 of;
void main(){vec3 p,m,e;places(p,m,e);u=skin;of=kind;vec4 q=modelMatrix*vec4(p,1.);q.xyz+=normalize(mat3(modelMatrix)*e)*length(e)*thick*detail;gl_Position=detail<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*q;}`;
const inkFragment = `uniform vec3 ink,air;uniform float haze,seen,detail;varying vec3 u;varying vec2 of;
${wears}
void main(){if(detail>.2&&worn().a<.5)discard;gl_FragColor=vec4(mix(ink,air,haze),seen);
 #include <colorspace_fragment>
}`;

/** With half of its wings so many pixels long one sees no feather of it, and with so many all of them. */
const PLAIN = 110;
const FULL = 290;
const page = new T.Vector2();
const place = new T.Vector3();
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
  readonly #build: Build;
  readonly #lines = {
    at: new Float32Array(LINES * 3),
    out: new Float32Array(LINES * 3),
    back: new Float32Array(LINES * 3),
  };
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
    this.#build = build;
    const g = this.#geo;
    const f = new Form(build);
    for (const [name, a, n] of [
      ["position", f.position, 3],
      ["normal", f.normal, 3],
      ["skin", f.skin, 3],
      ["kind", f.kind, 2],
      ["rides", f.rides, 4],
      ["blade", f.blade, 4],
      ["goes", f.goes, 4],
    ] as const)
      g.setAttribute(name, new T.BufferAttribute(new Float32Array(a), n));
    g.setIndex(f.index);
    const color = (c: string) => ({ value: new T.Color(c) });
    this.#u = {
      map: { value: null as T.Texture | null },
      has: { value: 0 },
      lineAt: { value: this.#lines.at },
      lineOut: { value: this.#lines.out },
      lineBack: { value: this.#lines.back },
      neck: { value: new T.Vector3(...build.neck) },
      bend: { value: [new T.Vector3(), new T.Vector3(), new T.Vector3(0, 0.1, 0)] },
      turns: { value: new T.Vector2() },
      back: color(coat.back),
      belly: color(coat.belly),
      above: color(coat.above),
      behind: color(coat.behind),
      below: color(coat.below),
      ends: color(coat.ends),
      inner: { value: coat.inner },
      tail: color(coat.tail),
      collar: color(coat.collar),
      neck_: color(coat.head[0]),
      crown: color(coat.crown),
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
      ink: { value: new T.Color((coat as Coat).ink ?? "#120d15") },
      detail: { value: 1 },
      haze: { value: 0 },
      seen: { value: 1 },
      thick: { value: thick },
    };
    const uniforms = this.#u;
    this.#mats = [
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        side: T.DoubleSide,
        alphaToCoverage: true,
      }),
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
      mesh.onBeforeRender = (gl, _, eye) => this.#nears(gl, eye);
      this.#bird.add(mesh);
    }
    this.#bird.scale.setScalar(size);
    this.group.add(this.#bird);
  }
  /** What is small on the screen has no ink and no feathers, since there they would only be specks. */
  #nears(gl: T.WebGLRenderer, eye: T.Camera) {
    gl.getDrawingBufferSize(page);
    const b = this.#bird;
    const far = place.setFromMatrixPosition(b.matrixWorld).applyMatrix4(eye.matrixWorldInverse).z;
    const size = b.matrixWorld.getMaxScaleOnAxis();
    const long = (size * (eye.projectionMatrix.elements[5] as number) * page.y) / 2 / Math.max(0.1, -far);
    this.#u.detail.value = T.MathUtils.smoothstep(long, PLAIN, FULL);
  }
  /** What it wears (`plumage`), once it is here. Whoever brought it lets go of it. */
  set plumage(map: T.Texture) {
    // It says how light a spot is, and isn't a colour.
    map.colorSpace = T.NoColorSpace;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    this.#u.map.value = map;
    this.#u.has.value = 1;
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
    const { left, right, tail, head } = f.bent;
    lines(this.#build, f.bent, this.#lines.at, this.#lines.out, this.#lines.back);
    const u = this.#u;
    u.bend.value[0]?.set(left.spread, left.curl, left.fold);
    u.bend.value[1]?.set(right.spread, right.curl, right.fold);
    u.bend.value[2]?.setX(tail.spread);
    u.turns.value.set(head.yaw, head.pitch);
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
