import * as T from "three";
import type { Part } from "../town/data";
import { shaped } from "./hall";
import { BACK, better, CRACKS, FAILS, FLOOR, hard, LANDS, type Pose, RESTS, STILLS } from "./hard";
import { FILM, type Lights, MIST } from "./light";
import { SHONE, Shone } from "./moving";

const [BODY, HEAD, LEFT, RIGHT, TAIL, JAW, LID, LEG, EYE] = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
type Joint = typeof HEAD | typeof LEFT | typeof RIGHT | typeof TAIL | typeof JAW | typeof LID;
type Three = readonly [number, number, number];
/** Around what each part turns, and where her eyes, her chest and her throat are (model/mine/bird.py). She looks along z. */
interface Made {
  pivots: Record<Joint, Three>;
  eye: Three;
  chest: Three;
  throat: Three;
  /** Between these two heights her neck turns a part of the way. */
  neck: readonly [number, number];
  beak: Three;
}
const MADE: Record<"bird" | "bird-tired", Made> = {
  bird: {
    pivots: {
      [HEAD]: [0, 0.109, 0.008],
      [LEFT]: [0.033, 0.096, 0.004],
      [RIGHT]: [-0.033, 0.096, 0.004],
      [TAIL]: [0, 0.012, -0.056],
      [JAW]: [0, 0.1252, 0.033],
      [LID]: [0, 0.1314, 0.0268],
    },
    eye: [0.0151, 0.1314, 0.0268],
    chest: [0, 0.08, 0.03],
    throat: [0, 0.106, 0.034],
    neck: [0.098, 0.12],
    beak: [0, 0.1235, 0.055],
  },
  "bird-tired": {
    pivots: {
      [HEAD]: [0, 0.096, 0.004],
      [LEFT]: [0.045, 0.088, 0],
      [RIGHT]: [-0.045, 0.088, 0],
      [TAIL]: [0, 0.012, -0.062],
      [JAW]: [0, 0.1086, 0.031],
      [LID]: [0, 0.1162, 0.0266],
    },
    eye: [0.0208, 0.1162, 0.0266],
    chest: [0, 0.062, 0.03],
    throat: [0, 0.094, 0.038],
    neck: [0.084, 0.108],
    beak: [0, 0.107, 0.056],
  },
};

/**
 * Her wings as they are made lie folded on her sides. They open at the shoulder (the matrix of each), at the wrist and in
 * their feathers, which spread. Along: from the shoulder to the tip of a folded wing, and its length. Across: over it.
 */
const ALONG = new T.Vector3(-0.2, -0.77, -0.605).normalize();
const ACROSS = new T.Vector3(0, -0.618, 0.786);
const LONG = 0.118;
/** Half of how much room there is for them in the cage. */
const WIDE = "0.140";
const f3 = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(4)).join(",")})`;

/** How far a lid is rolled back into the head while she is awake. */
const AWAKE = 1.25;
/** How far before her the ring of the door is. */
const RING = 0.103;
/** How fast her wings beat, and how high her legs begin. */
const BEATS = 46;
const HIP = 0.03;
const v0 = new T.Vector3();
const smooth = (a: number, b: number, t: number) => {
  const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

const vertex = /* glsl */ `attribute float shade;uniform mat4 parts[9];uniform float puff,breath,throat,line,brow,aside;uniform vec3 eye,chest,sings,shoulder;uniform vec2 neck,wing;varying vec3 P,N;varying vec2 q;varying float tag;
void main(){int i=int(shade*12.75+.5);tag=float(i);mat4 m=parts[i];vec3 p=position,nn=normal;
 // An open wing (wing.x) is longer, and its feathers spread. The hand turns on the wrist (wing.y), a little behind the arm.
 if((i==${LEFT}||i==${RIGHT})&&wing.x>0.){float d=i==${LEFT}?1.:-1.;vec3 o=(p-vec3(shoulder.x*d,shoulder.yz))*vec3(d,1.,1.),a=${f3(ALONG.toArray())},b=${f3(ACROSS.toArray())};
  float s=dot(o,a)/${LONG},far=smoothstep(.25,1.,s);vec3 up=cross(a,b);
  // Folded it lies round her side, and open it is flatter, but never a flat sheet.
  o-=up*dot(o,up)*.3*wing.x;o+=a*${LONG}*.22*wing.x*far+b*dot(o,b)*wing.x*(.35+.25*far);
  float k=wing.y*smoothstep(.22,.62,s),c=cos(k),z=sin(k);vec3 w=a*${LONG}*.40;o-=w;o.xy=vec2(o.x*c-o.y*z,o.x*z+o.y*c);o+=w;
  vec3 g=nn*vec3(d,1.,1.);g.xy=vec2(g.x*c-g.y*z,g.x*z+g.y*c);nn=g*vec3(d,1.,1.);p=o*vec3(d,1.,1.)+vec3(shoulder.x*d,shoulder.yz);}
 // Her feathers go on from the body to the head without a joint, so the neck turns a part of the way.
 if(i==0){float k=smoothstep(neck.x,neck.y,p.y+p.z*.10);m=parts[0]*(1.-k)+parts[1]*k;}
 // Lids that want to close hang to the outside, so that she looks sleepy, and never cross.
 if(i==6){vec3 o=vec3(sign(p.x)*eye.x,eye.yz);float a=-sign(o.x)*(.08+brow);vec2 e=p.xy-o.xy;p.xy=o.xy+vec2(e.x*cos(a)-e.y*sin(a),e.x*sin(a)+e.y*cos(a));}
 // Her chest goes out and in, her throat swells with every note, and when she is tired all of her feathers stand off a
 // little, as they do on a bird that rests.
 float soft=i==${BODY}?1.:i==${LEFT}||i==${RIGHT}?.55:0.;
 float full=exp(-pow(length((p-chest)/vec3(.040,.036,.030)),2.)),note=exp(-pow(length((p-sings)/vec3(.019,.014,.018)),2.));
 p+=nn*soft*(puff*.0060*smoothstep(.145,.112,p.y)+breath*.0024*full+throat*.0062*note);
 vec4 l=m*vec4(p,1.);
 // The cage is narrow, so an open wing bends before its bars.
 if((i==${LEFT}||i==${RIGHT})&&wing.x>0.){float d=i==${LEFT}?1.:-1.,most=${WIDE}-d*aside,from=most*.66,e=l.x*d-from;if(e>0.)l.x=d*(from+(most-from)*(1.-exp(-e/(most-from))));}
 vec4 w=modelMatrix*l;N=normalize(mat3(modelMatrix)*mat3(m)*nn);
 // The line around her: all of her once more, a little larger, and only from behind.
 if(line>0.){float far=distance(cameraPosition,w.xyz);w.xyz+=N*line*clamp(far,.4,4.);if(i==8)w.xyz=vec3(0.);}
 P=w.xyz;q=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*viewMatrix*w;}`;
const fragment = /* glsl */ `precision highp float;varying vec3 P,N;varying vec2 q;varying float tag;uniform sampler2D paint;uniform float line;${SHONE}${FILM}${MIST}
void main(){vec3 V=cameraPosition-P;float far=length(V);V/=far;
 if(line>0.){gl_FragColor=vec4(.114,.063,.102,1.);return;}
 vec3 n=normalize(N);if(dot(n,V)<-.1)n=-n;
 vec3 all=whole(P);
 if(tag>7.5){
  // A living eye: deep brown, lighter below, with the lantern in it and a small light across from it.
  vec3 v=normalize((viewMatrix*vec4(n,0.)).xyz);float up=v.y*.5+.5;
  vec3 c=mix(vec3(.20,.075,.03),vec3(.012,.006,.008),smoothstep(.10,.62,up));c*=.35+.9*min(dot(all,vec3(.33)),1.6);
  c+=vec3(1.,.95,.86)*(smoothstep(.235,.185,length(v.xy-vec2(-.26,.38)))+.45*smoothstep(.13,.08,length(v.xy-vec2(.30,-.28))))*(.55+.45*min(dot(all,vec3(.5)),1.));
  gl_FragColor=vec4(film(c),1.);return;}
 vec3 c=texture2D(paint,q).rgb;c*=c;
 // Two clear tones, as she is painted: light, and a warm shade that keeps her colour.
 vec3 l=shone(P,n,.18);float k=dot(l,vec3(.3,.59,.11))/max(dot(all,vec3(.3,.59,.11)),1e-4);
 float on=smoothstep(.20,.27,k)*.62+smoothstep(.46,.54,k)*.38;
 vec3 deep=c*vec3(.50,.36,.46),d=mix(deep,c*1.12,on)*(all*.62+vec3(dot(all,vec3(.33)))*.20);
 // Light at her edge, on the side of the lamp.
 float e=pow(1.-max(dot(n,V),0.),3.);d+=(c*.6+.12)*shone(P,-V,.5)*smoothstep(.35,.6,e)*.55;
 // From across the hall she is the brightest thing in her cage, in clear colours and not in the mist.
 d=mix(d,c*(.95+.35*on),.55*smoothstep(2.2,5.,far));
 gl_FragColor=vec4(film(misty(d,far*.5)),1.);}`;

interface Body {
  made: Made;
  mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  line: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
}
/** What is heard and seen beside her when something happens to her. */
export type Happens = "cracks" | "fails" | "lands" | "asks";

/**
 * The canary. She breathes, looks around, and sings with her beak, her throat and her tail. Where the air is bad it gets
 * hard for her (hard.ts): she can't sing, and she comes down from her perch. Tired she has a drawing and a shape of her
 * own, and one takes the place of the other while she shakes her feathers, so neither is ever blurred into the other.
 * She always comes back to herself.
 */
export class Bird {
  readonly group = new T.Group();
  readonly #bodies: Record<"bird" | "bird-tired", Body>;
  #is: Body;
  /** All of her: where she is on her perch or on the floor. */
  readonly #all = new T.Group();
  readonly #shade: T.Mesh<T.CircleGeometry, T.ShaderMaterial>;
  readonly #throat = { value: 0 };
  readonly #brow = { value: 0 };
  /** How far her wings are open, and how her hands are turned on their wrists. */
  readonly #wing = { value: new T.Vector2() };
  /** Where she is from side to side, for her wings to know how far the bars are. */
  readonly #aside = { value: 0 };
  /** Where on her perch she stands, and where she goes. */
  #stands = 0;
  #goes = 0;
  #moves = 3;
  readonly #shone = new Shone();
  readonly #parts = Array.from({ length: 9 }, () => new T.Matrix4());
  readonly #puff = { value: 0 };
  readonly #breath = { value: 0 };
  /** So many seconds ago the air went bad, or got good again. Null: it isn't so. */
  #ill: number | null = null;
  #back: number | null = null;
  #fell = false;
  /** Once more she tries to sing, or turns away from what doesn't help. */
  #tries = 0;
  #refuses = 0;
  happens: ((what: Happens) => void) | null = null;
  /** How much of a note is sounding now. */
  #note = 0;
  #sings = 0;
  #time = 0;
  #blink = 1.2;
  #look = { yaw: 0, pitch: 0, roll: 0, toYaw: 0.3, toPitch: 0, toRoll: 0, next: 0.8 };
  #hop = 0;
  #flit = 0;
  #where = new T.Vector3();
  /** Somebody she looks at, in the world. */
  sees: T.Vector3 | null = null;
  readonly #calm: boolean;

  constructor(parts: readonly Part[], tex: Record<string, T.Texture>, calm: boolean) {
    this.#calm = calm;
    const body = (name: "bird" | "bird-tired"): Body => {
      const made = MADE[name];
      const uniforms = {
        paint: { value: tex[name] },
        parts: { value: this.#parts },
        puff: this.#puff,
        breath: this.#breath,
        throat: this.#throat,
        brow: this.#brow,
        wing: this.#wing,
        aside: this.#aside,
        shoulder: { value: new T.Vector3(...made.pivots[LEFT]) },
        eye: { value: new T.Vector3(...made.eye) },
        chest: { value: new T.Vector3(...made.chest) },
        sings: { value: new T.Vector3(...made.throat) },
        neck: { value: new T.Vector2(...made.neck) },
        ...this.#shone.uniforms,
      };
      const wears = (line: number) =>
        new T.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: fragment,
          side: line ? T.BackSide : T.DoubleSide,
          uniforms: { ...uniforms, line: { value: line } },
        });
      const mesh = new T.Mesh(shaped(parts, name), wears(0));
      const line = new T.Mesh(mesh.geometry, wears(0.0011));
      mesh.add(line);
      mesh.frustumCulled = line.frustumCulled = false;
      this.#all.add(mesh);
      return { made, mesh, line };
    };
    this.#bodies = { bird: body("bird"), "bird-tired": body("bird-tired") };
    this.#is = this.#bodies.bird;
    this.#shade = new T.Mesh(
      new T.CircleGeometry(0.085, 24).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { much: { value: 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 q;uniform float much;void main(){gl_FragColor=vec4(.05,.02,.04,much*pow(max(1.-length(q),0.),.8));}",
      }),
    );
    this.#shade.position.y = FLOOR + 0.0015;
    this.group.add(this.#all, this.#shade);
  }
  /** Whether the air is bad for her. What happens to her then goes on by itself, and nobody has to wait for it. */
  get tired() {
    return this.#ill !== null;
  }
  set tired(on: boolean) {
    if (on === this.tired) return;
    if (on) {
      this.#ill = 0;
      this.#back = null;
    } else {
      this.#fell = (this.#ill as number) > LANDS - 0.25;
      this.#ill = null;
      this.#back = 0;
    }
  }
  /** At once as it is in the end: for whoever comes back into the middle of it. */
  skip() {
    if (this.#ill !== null) this.#ill = Math.max(this.#ill, RESTS);
    this.#back = null;
  }
  /** She tries to answer, and it breaks off. */
  tries() {
    this.#tries = 1;
    this.happens?.("cracks");
  }
  /** That doesn't help her. */
  refuses() {
    this.#refuses = 1;
  }
  /** One note, now. */
  sing() {
    this.#note = 1;
    this.#sings = 1;
  }
  /** A small jump for joy. */
  hop() {
    this.#hop = 1;
    this.#flit = 1;
  }
  /** Where her beak is, in the world. */
  beak(out: T.Vector3) {
    this.group.updateWorldMatrix(true, true);
    return out
      .set(...this.#is.made.beak)
      .applyMatrix4(this.#parts[HEAD] as T.Matrix4)
      .applyMatrix4(this.#all.matrixWorld);
  }
  #turn(tag: Joint, x: number, y: number, z: number, before?: T.Matrix4) {
    const at = this.#is.made.pivots[tag];
    const m = this.#parts[tag] as T.Matrix4;
    m.makeRotationFromEuler(new T.Euler(x, y, z, "YXZ"));
    m.premultiply(move.makeTranslation(...at)).multiply(move.makeTranslation(-at[0], -at[1], -at[2]));
    if (before) m.premultiply(before);
  }
  /** What happens to her now, if anything does. */
  #story(dt: number): Pose | null {
    if (this.#ill !== null) {
      const was = this.#ill;
      const now = was + dt;
      this.#ill = now;
      const passes = (t: number) => was < t && now >= t;
      if (passes(CRACKS)) this.happens?.("cracks");
      if (passes(FAILS)) this.happens?.("fails");
      if (passes(LANDS)) this.happens?.("lands");
      if (now > RESTS && (was - RESTS) % 3.8 > (now - RESTS) % 3.8) this.happens?.("asks");
      // Without motion: one still picture after the other.
      return hard(this.#calm ? (STILLS.findLast((t) => t <= now) ?? STILLS[0]) : now);
    }
    if (this.#back !== null) {
      this.#back += dt;
      if (this.#calm || this.#back > BACK) this.#back = null;
      else return better(this.#back, this.#fell);
    }
    return null;
  }
  step(dt: number, lights: Lights) {
    if (!this.group.visible) return;
    this.#time += dt;
    const t = this.#time;
    const pose = this.#story(dt);
    const tired = pose?.tired ? 1 : 0;
    const is = this.#bodies[tired ? "bird-tired" : "bird"];
    if (is !== this.#is) {
      this.#is.mesh.visible = false;
      this.#is = is;
    }
    this.#is.mesh.visible = true;
    this.#bodies[tired ? "bird" : "bird-tired"].mesh.visible = false;
    this.#note *= Math.exp(-dt * 7.5);
    this.#sings *= Math.exp(-dt * 1.1);
    this.#tries = Math.max(0, this.#tries - dt / 1.1);
    this.#refuses = Math.max(0, this.#refuses - dt / 0.9);
    const tries = this.#calm ? 0 : Math.sin(Math.PI * this.#tries);
    const note = Math.min(1, this.#note * 1.5) * (0.75 + 0.25 * Math.sin(t * 70));
    // She breathes far more often than whoever carries her. When she is tired, slower and deeper.
    const wave = Math.sin(t * (7.4 - 2.6 * tired));
    this.#breath.value = this.#calm ? 0 : wave * (0.55 + 0.9 * tired) + note * 1.5;
    const rouse = this.#calm ? 0 : (pose?.rouse ?? 0);
    this.#puff.value = tired ? 0 : 0.04 + 1.1 * rouse;
    this.#throat.value = this.#calm ? 0 : Math.max(note, this.#sings * 0.35, (pose?.beak ?? 0) * 0.5 * tired);
    this.#brow.value = pose?.brow ?? 0;
    this.#glances(dt, pose);
    const l = this.#look;
    const lift = this.#sings * (1 - tired);
    this.#parts[BODY]?.identity();
    const lifts = (pose?.lifts ?? 0) + 0.8 * tries;
    const shakes = (pose?.shakes ?? 0) + 0.4 * Math.sin(t * 20) * this.#refuses;
    this.#turn(HEAD, l.pitch - 0.14 * lift - 0.1 * note - 0.5 * lifts, l.yaw + shakes, l.roll);
    const head = this.#parts[HEAD] as T.Matrix4;
    head.premultiply(move.makeTranslation(0, 0.003 * lift + 0.006 * Math.max(0, lifts), 0));
    const beak = Math.max(0.62 * Math.min(1, note * 1.4), 0.55 * (pose?.beak ?? 0), 0.5 * tries);
    this.#turn(JAW, beak, 0, 0, head);
    const shut = Math.max(pose?.shut ?? 0, this.#blinks(dt, tired));
    this.#turn(LID, -AWAKE * (1 - Math.min(1, shut)), 0, 0, head);
    (this.#parts[EYE] as T.Matrix4).copy(head);
    this.#flit *= Math.exp(-dt * 2.6);
    // Open wings go up and down from the shoulder, and the hand follows a little later. On the way up they fold somewhat.
    const flaps = this.#calm ? 0 : Math.max(pose?.flaps ?? 0, smooth(0.12, 0.6, this.#flit));
    const [stroke, goes] = [Math.sin(t * BEATS), Math.cos(t * BEATS)];
    const arm = flaps * (1.15 + 0.62 * stroke) + 0.03 * note;
    const swept = -0.42 * flaps;
    this.#wing.value.set(flaps * (1 - 0.3 * Math.max(0, goes)), flaps * (0.12 - 0.5 * goes));
    const [left, right] = pose?.wings ?? [0, 0];
    this.#turn(LEFT, swept, 0, arm + left);
    this.#turn(RIGHT, swept, 0, -arm - right);
    this.#turn(
      TAIL,
      0.16 * note + 0.05 * Math.sin(t * 2.1) * (1 - tired) + 0.62 * (1 - (pose?.holds ?? 1)),
      0.05 * Math.sin(t * 1.3) * (1 - tired),
      0,
    );
    // All of her: upright when she sings.
    this.#hop = Math.max(0, this.#hop - dt * 2.2);
    const jump = Math.sin(Math.PI * Math.min(1, this.#hop)) * (this.#calm ? 0 : 1);
    this.#strolls(dt, !!pose);
    const m = this.#all;
    const [x, y, z] = pose?.at ?? [0, 0, 0];
    const stands = pose ? pose.holds : 1;
    // In the air she draws her feet up behind her.
    const air = Math.max(jump, pose && !pose.tired ? Math.sin(Math.PI * stands) : 0);
    (this.#parts[LEG] as T.Matrix4)
      .makeRotationX(0.85 * air)
      .premultiply(move.makeTranslation(0, HIP, 0))
      .multiply(move.makeTranslation(0, -HIP, 0));
    m.position.set(this.#stands * stands + x, jump * 0.035 + y, z);
    this.#aside.value = m.position.x;
    m.rotation.set(-0.07 * lift + (pose?.pitch ?? 0), 0, (pose?.roll ?? 0) + rouse * 0.1 * Math.sin(t * 52));
    this.#shade.position.x = m.position.x - Math.sin(m.rotation.z) * 0.05;
    this.#shade.position.z = z;
    (this.#shade.material.uniforms.much as T.IUniform<number>).value = 0.2 + 0.6 * (1 - stands);
    this.group.updateWorldMatrix(true, true);
    this.#shone.step(lights, this.#where.set(0, 0.09, 0).applyMatrix4(this.group.matrixWorld));
  }
  /** While she is well she hops along her perch from time to time, with a flick of her wings. */
  /** Where on her perch she is seen in the middle of the ring of the door, from wherever one looks. */
  #framed() {
    if (!this.sees) return 0;
    const e = this.group.worldToLocal(v0.copy(this.sees));
    if (e.z < 0.4) return 0;
    return Math.max(-0.065, Math.min(0.065, e.x - (e.x * e.z) / (e.z - RING)));
  }
  #strolls(dt: number, hard: boolean) {
    if (this.#calm) {
      this.#stands = this.#framed();
      return;
    }
    this.#moves -= dt;
    if (this.#moves < 0) {
      this.#moves = 3.5 + Math.random() * 4;
      if (!hard && this.#sings < 0.3) {
        this.#goes = (Math.random() - 0.5) * 0.06;
        this.#hop = Math.max(this.#hop, 0.5);
        this.#flit = Math.max(this.#flit, 0.55);
      }
    }
    if (hard) this.#goes = 0;
    const to = this.#framed() + this.#goes;
    this.#stands += (to - this.#stands) * (1 - Math.exp(-dt * 11));
  }
  /** A bird turns its head in short, quick moves, and then holds still. */
  #glances(dt: number, pose: Pose | null) {
    const l = this.#look;
    const tired = pose?.tired ? 1 : 0;
    l.next -= dt;
    if (l.next < 0) {
      l.next = (0.5 + Math.random() * 1.5) * (1 + 2.2 * tired);
      const much = 1 - 0.72 * tired;
      l.toYaw = (Math.random() - 0.5) * 1.7 * much;
      l.toPitch = (Math.random() - 0.5) * 0.36 * much;
      l.toRoll = (Math.random() - 0.5) * 0.55 * much;
      if (this.sees && Math.random() < 0.55) {
        const p = this.#all.worldToLocal(this.#where.copy(this.sees));
        l.toYaw = Math.max(-1.1, Math.min(1.1, Math.atan2(p.x, p.z)));
        l.toRoll = 0.22 * Math.sign(l.toYaw || 1);
      }
    }
    if (this.#sings > 0.3) {
      // Whoever listens sees her face, and her beak a little from the side.
      l.toPitch = 0;
      l.toRoll = 0.08;
      if (this.sees) {
        const p = this.#all.worldToLocal(this.#where.copy(this.sees));
        l.toYaw = Math.max(-1.1, Math.min(1.1, Math.atan2(p.x, p.z) - 0.42));
      }
    }
    if (pose && this.sees) {
      // Hard of breath she looks at nothing else than whoever can help, and up to them.
      const p = this.#all.worldToLocal(this.#where.copy(this.sees)).normalize();
      const asks = pose.asks;
      l.toYaw = Math.max(-0.95, Math.min(0.95, Math.atan2(p.x, p.z))) * (0.35 + 0.65 * asks);
      l.toPitch = Math.max(-0.5, Math.min(0.35, -Math.asin(p.y))) * asks;
      l.toRoll = -pose.roll * 0.42 * asks;
      l.next = 0.4;
    }
    const k = 1 - Math.exp(-dt * (15 - 9 * tired));
    l.yaw += (l.toYaw - l.yaw) * k;
    l.pitch += (l.toPitch - l.pitch) * k;
    l.roll += (l.toRoll - l.roll) * k;
  }
  #blinks(dt: number, tired: number) {
    this.#blink -= dt;
    const long = 0.14 + 0.75 * tired;
    if (this.#blink < -long) this.#blink = 1.1 + Math.random() * 2.4;
    return this.#blink < 0 ? Math.sin((Math.PI * -this.#blink) / long) : 0;
  }
  dispose() {
    for (const { mesh, line } of Object.values(this.#bodies)) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      line.material.dispose();
    }
    this.#shade.geometry.dispose();
    this.#shade.material.dispose();
  }
}

const move = new T.Matrix4();
