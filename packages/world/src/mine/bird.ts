import * as T from "three";
import type { Part } from "../town/data";
import { shaped } from "./hall";
import { FILM, type Lights, MIST } from "./light";
import { SHONE, Shone } from "./moving";

const [BODY, HEAD, LEFT, RIGHT, TAIL, JAW, LID, LEG, EYE] = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
type Joint = typeof HEAD | typeof LEFT | typeof RIGHT | typeof TAIL | typeof JAW | typeof LID;
/** Around what each part turns (model/mine/bird.py). She looks along z, and stands at 0. */
const PIVOTS: Record<Joint, readonly [number, number, number]> = {
  [HEAD]: [0, 0.1165, 0.015],
  [LEFT]: [0.033, 0.101, 0.018],
  [RIGHT]: [-0.033, 0.101, 0.018],
  [TAIL]: [0, 0.056, -0.044],
  [JAW]: [0, 0.1352, 0.052],
  [LID]: [0, 0.145, 0.0385],
};

/** How far a lid is rolled back into the head while she is awake. */
const AWAKE = 1.25;

const vertex = /* glsl */ `attribute float shade;uniform mat4 parts[9];uniform float puff,breath;varying vec3 P;varying vec2 q;varying float tag;varying mat3 R;
void main(){int i=int(shade*12.75+.5);tag=float(i);mat4 m=parts[i];vec3 p=position;
 // Her feathers go on from the body to the head without a joint, so the neck turns a part of the way.
 if(i==0){float k=smoothstep(.100,.132,p.y+p.z*.12);m=parts[0]*(1.-k)+parts[1]*k;}
 // Her eyes are a little larger than life, so that one can read them from where one stands.
 if(i==6||i==8){vec3 o=vec3(sign(p.x)*.0192,.1450,.0385);p=o+(p-o)*1.22;
  // Lids that want to close hang to the outside, so that she looks sleepy, and never cross.
  if(i==6){float a=-sign(o.x)*(.10+.62*puff);vec2 e=p.xy-o.xy;p.xy=o.xy+vec2(e.x*cos(a)-e.y*sin(a),e.x*sin(a)+e.y*cos(a));}}
 // Her chest goes out and in, and when she is tired all of her feathers stand off a little, as they do on a bird that rests.
 float soft=i==${BODY}||i==${HEAD}?1.:0.;float chest=exp(-pow(length((p-vec3(0.,.085,.030))/vec3(.05,.05,.04)),2.));
 p+=normal*soft*(puff*.0062+breath*.0030*chest);
 vec4 w=modelMatrix*m*vec4(p,1.);P=w.xyz;R=mat3(modelMatrix)*mat3(m);q=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*viewMatrix*w;}`;
const fragment = /* glsl */ `precision highp float;varying vec3 P;varying vec2 q;varying float tag;varying mat3 R;uniform sampler2D paint,way;${SHONE}${FILM}${MIST}
void main(){vec3 n=normalize(R*(texture2D(way,q).xyz*2.-1.)),V=cameraPosition-P;float far=length(V);V/=far;if(dot(n,V)<-.3)n=-n;
 vec3 c=texture2D(paint,q).rgb;c*=c;
 if(tag>7.5){vec3 g=gleam(P,n,V,90.);g=mix(vec3(dot(g,vec3(.4))),g,.25)*9.;gl_FragColor=vec4(film(c*.2+g+vec3(.02)),1.);return;}
 // Light goes round her and through the tips of her feathers.
 vec3 l=shone(P,n,.24)*.98;float e=pow(1.-max(dot(n,V),0.),2.6);
 vec3 d=c*l+pow(c,vec3(.8))*shone(P,-V,.6)*e*.55+gleam(P,n,V,20.)*.07;
 gl_FragColor=vec4(film(misty(d*1.06,far)),1.);}`;

/**
 * The canary. She breathes, looks around, and sings with her beak, her throat and her tail. Where the air is bad she gets
 * tired: she sits low, her feathers stand off, and her eyes want to close. She always stays on her perch, and always
 * comes back to herself.
 */
export class Bird {
  readonly group = new T.Group();
  readonly #mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #shone = new Shone();
  readonly #parts = Array.from({ length: 9 }, () => new T.Matrix4());
  readonly #puff = { value: 0 };
  readonly #breath = { value: 0 };
  /** How tired she is, from 0 to 1. */
  tired = 0;
  #is = 0;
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
    this.#mesh = new T.Mesh(
      shaped(parts, "bird"),
      new T.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        side: T.DoubleSide,
        uniforms: {
          paint: { value: tex.bird },
          way: { value: tex["bird-way"] },
          parts: { value: this.#parts },
          puff: this.#puff,
          breath: this.#breath,
          ...this.#shone.uniforms,
        },
      }),
    );
    this.#mesh.frustumCulled = false;
    this.group.add(this.#mesh);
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
      .set(0, 0.136, 0.062)
      .applyMatrix4(this.#parts[HEAD] as T.Matrix4)
      .applyMatrix4(this.#mesh.matrixWorld);
  }
  #turn(tag: Joint, x: number, y: number, z: number, before?: T.Matrix4) {
    const at = PIVOTS[tag];
    const m = this.#parts[tag] as T.Matrix4;
    m.makeRotationFromEuler(new T.Euler(x, y, z, "YXZ"));
    m.premultiply(move.makeTranslation(...at)).multiply(move.makeTranslation(-at[0], -at[1], -at[2]));
    if (before) m.premultiply(before);
  }
  step(dt: number, lights: Lights) {
    if (!this.group.visible) return;
    this.#time += dt;
    const t = this.#time;
    this.#is += (this.tired - this.#is) * (1 - Math.exp(-dt * 1.7));
    const tired = this.#is;
    this.#note *= Math.exp(-dt * 7.5);
    this.#sings *= Math.exp(-dt * 1.1);
    const note = Math.min(1, this.#note * 1.5) * (0.75 + 0.25 * Math.sin(t * 70));
    // She breathes far more often than whoever carries her. When she is tired, slower and deeper.
    const wave = Math.sin(t * (7.4 - 3.4 * tired));
    this.#breath.value = this.#calm ? 0 : wave * (0.55 + 0.5 * tired) + note * 1.5;
    this.#puff.value = tired * 1.15 + 0.08;
    this.#glances(dt, tired);
    const l = this.#look;
    const lift = this.#sings * (1 - tired * 0.6);
    this.#parts[BODY]?.identity();
    this.#parts[LEG]?.identity();
    // The head sinks between the shoulders.
    this.#turn(HEAD, l.pitch + 0.3 * tired - 0.34 * lift - 0.1 * note, l.yaw * (1 - 0.35 * lift), l.roll);
    const head = this.#parts[HEAD] as T.Matrix4;
    head.premultiply(move.makeTranslation(0, -0.0075 * tired + 0.003 * lift, -0.004 * tired));
    this.#turn(JAW, 0.62 * Math.min(1, note * 1.4) + 0.1 * tired * Math.max(0, wave), 0, 0, head);
    const shut = Math.max(0.58 * tired, this.#blinks(dt, tired));
    this.#turn(LID, -AWAKE * (1 - Math.min(1, shut)), 0, 0, head);
    (this.#parts[EYE] as T.Matrix4).copy(head);
    this.#flit *= Math.exp(-dt * 2.6);
    const beat = this.#calm ? 0 : this.#flit * (0.5 + 0.5 * Math.sin(t * 46)) * 0.95;
    const droop = 0.1 * tired;
    this.#turn(LEFT, 0.05 * tired, 0, beat + 0.03 * note - droop * 0.4);
    this.#turn(RIGHT, 0.05 * tired, 0, -beat - 0.03 * note + droop * 0.4);
    this.#turn(
      TAIL,
      0.16 * note + 0.05 * Math.sin(t * 2.1) * (1 - tired) - 0.12 * tired,
      0.05 * Math.sin(t * 1.3),
      0,
    );
    // All of her: upright when she sings, and low on her perch when she rests.
    this.#hop = Math.max(0, this.#hop - dt * 2.2);
    const jump = Math.sin(Math.PI * Math.min(1, this.#hop)) * (this.#calm ? 0 : 1);
    const m = this.#mesh;
    m.rotation.x = -0.14 * lift + 0.16 * tired;
    m.position.y = jump * 0.035 - 0.009 * tired;
    m.scale.set(1 + 0.03 * tired, 1 - 0.05 * tired, 1 + 0.02 * tired);
    this.group.updateWorldMatrix(true, true);
    this.#shone.step(lights, this.#where.set(0, 0.09, 0).applyMatrix4(this.group.matrixWorld));
  }
  /** A bird turns its head in short, quick moves, and then holds still. */
  #glances(dt: number, tired: number) {
    const l = this.#look;
    l.next -= dt;
    if (l.next < 0) {
      l.next = (0.5 + Math.random() * 1.5) * (1 + 2.2 * tired);
      const much = 1 - 0.72 * tired;
      l.toYaw = (Math.random() - 0.5) * 1.7 * much;
      l.toPitch = (Math.random() - 0.5) * 0.36 * much;
      l.toRoll = (Math.random() - 0.5) * 0.55 * much;
      if (this.sees && Math.random() < 0.55) {
        const p = this.group.worldToLocal(this.#where.copy(this.sees));
        l.toYaw = Math.max(-1.1, Math.min(1.1, Math.atan2(p.x, p.z)));
        l.toRoll = 0.22 * Math.sign(l.toYaw || 1);
      }
    }
    if (this.#sings > 0.3) l.toPitch = 0;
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
    this.#mesh.geometry.dispose();
    this.#mesh.material.dispose();
  }
}

const move = new T.Matrix4();
