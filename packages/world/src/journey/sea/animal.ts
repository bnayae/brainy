import * as T from "three";
import { build, type Kind, type Shape, shapes } from "./shapes";

/** Where the middle of an animal is, from its nose: there it turns. */
const MIDDLE = 0.45;
/** Where it is, how it is turned (up, to the side, and over), and how long it is, in metres. */
export interface Pose {
  at: readonly [x: number, y: number, z: number];
  turn: readonly [pitch: number, yaw: number, roll: number];
  long: number;
}
/** How much its tail goes to and fro, and how often in a second. */
export interface Beat {
  much: number;
  often: number;
}

// Its tail goes up and down when it lies flat (`lies`), and otherwise from side to side. The further back, the more.
const bend = `uniform float beat,lies;uniform vec2 from;
void bends(inout vec3 p,inout vec3 n){float t=max(0.,p.x-from.x),d=beat*from.y*(t*t-.12*t),k=beat*from.y*(2.*t-.12)*step(1e-5,t);
 if(lies>.5){p.y+=d;n.x-=k*n.y;}else{p.z+=d;n.x-=k*n.z;}n=normalize(n);p.x-=${MIDDLE};}`;
const vertexShader = `attribute float painted;varying vec3 n,eye;varying vec2 u;varying float skin,along;varying vec3 w;${bend}
void main(){vec3 p=position,m=normal;bends(p,m);u=uv;skin=painted;along=position.x;n=normalize(mat3(modelMatrix)*m);
 vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;eye=cameraPosition-q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`;
// The light comes from above, in two soft steps, and the net of light from the waves runs over the back. What is far takes
// the colour of the water between (`haze`), and its front only, when one should see no more than its tail (`veil`).
const fragmentShader = `uniform sampler2D map;uniform vec3 sun,shade,fin,sea;uniform float haze,time,veil;varying vec3 n,eye,w;varying vec2 u;varying float skin,along;
float net(vec2 p){vec2 q=p;float c=0.;for(int i=0;i<3;i++){float k=float(i)+1.;q+=vec2(sin(q.y*1.7+time*.5*k),cos(q.x*1.9-time*.4*k))*.35;c+=1./(1.+28.*abs(sin(q.x+q.y*.6*k)));}return c/3.;}
void main(){vec3 N=normalize(n);float d=dot(N,sun),k=smoothstep(-.12,.32,d);
 vec3 c=skin>.5?texture2D(map,u).rgb:fin*mix(1.,.82,smoothstep(.7,1.,u.x));
 c*=mix(shade,vec3(1.),k);
 c*=1.+net(w.xz*1.7+w.y*.5)*.75*max(0.,N.y)*vec3(.8,1.,1.05);
 c+=.10*smoothstep(.25,.6,pow(max(0.,dot(N,normalize(sun+normalize(eye)))),38.));
 gl_FragColor=vec4(mix(c,sea,max(haze,veil*smoothstep(.82,.5,along))),1.);
 #include <colorspace_fragment>
}`;
const inkVertex = `uniform float thick;varying float along;${bend}
void main(){along=position.x;vec3 p=position,m=normal;bends(p,m);vec4 q=modelMatrix*vec4(p,1.);q.xyz+=normalize(mat3(modelMatrix)*m)*thick;gl_Position=projectionMatrix*viewMatrix*q;}`;
const inkFragment = `uniform vec3 ink,sea;uniform float haze,veil;varying float along;void main(){gl_FragColor=vec4(mix(ink,sea,max(haze,veil*smoothstep(.82,.5,along))),1.);
 #include <colorspace_fragment>
}`;
const kept = new Map<Kind, T.BufferGeometry>();
const INK = 0.011;

/** One animal in the water. It swims on the spot, and goes softly to where it is wanted. */
export class Animal {
  readonly group = new T.Group();
  readonly kind: Kind;
  readonly shape: Shape;
  /** How it is now, and how it is wanted. */
  #now: Pose;
  #goal: Pose;
  #beat: Beat = { much: 0.3, often: 0.45 };
  #want: Beat = this.#beat;
  #phase = Math.random() * 6;
  #haze = 0;
  #far = 0;
  /** How much of its front the water hides, now and as it is wanted. */
  #veil = 0;
  veil = 0;
  readonly #u;
  readonly #own: T.Material[];

  constructor(kind: Kind, map: T.Texture, sun: T.Vector3, pose: Pose) {
    this.kind = kind;
    this.shape = shapes[kind];
    const { flat, bends, fin } = this.shape;
    let g = kept.get(kind);
    if (!g) {
      g = build(this.shape);
      kept.set(kind, g);
    }
    this.#u = {
      map: { value: map },
      sun: { value: sun },
      shade: { value: new T.Color("#7fb3dc") },
      fin: { value: new T.Color(fin) },
      sea: { value: new T.Color("#1a70a8") },
      ink: { value: new T.Color("#1c1620") },
      haze: { value: 0 },
      veil: { value: 0 },
      time: { value: 0 },
      beat: { value: 0 },
      lies: { value: flat ? 1 : 0 },
      from: { value: new T.Vector2(...bends) },
      thick: { value: INK },
    };
    const uniforms = this.#u;
    const skin = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: T.DoubleSide });
    const ink = new T.ShaderMaterial({
      uniforms,
      vertexShader: inkVertex,
      fragmentShader: inkFragment,
      side: T.BackSide,
    });
    this.#own = [skin, ink];
    for (const m of this.#own) {
      const mesh = new T.Mesh(g, m);
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.group.rotation.order = "YZX";
    this.#now = this.#goal = pose;
    this.#put(pose);
  }
  /** Where it is wanted. `far`: how much the water hides it, from 0 to 1. */
  go(pose: Pose, beat?: Beat, far = 0) {
    this.#goal = pose;
    if (beat) this.#want = beat;
    this.#far = far;
  }
  /** The colour of the water between: the deeper, the darker. */
  set sea(color: string) {
    this.#u.sea.value.set(color);
  }
  /** It is there already. */
  jump(pose: Pose, far = 0) {
    this.#now = this.#goal = pose;
    this.#haze = this.#far = far;
    this.#put(pose);
  }
  /** Where a point of it is, in the room: along it from its nose (0) to its tail (1), up from its middle, and to its side. */
  point(along: number, up = 0, side = 0): T.Vector3 {
    this.group.updateMatrix();
    return new T.Vector3(along - MIDDLE, up, side).applyMatrix4(this.group.matrix);
  }
  #put({ at, turn: [pitch, yaw, roll], long }: Pose) {
    this.group.position.set(...at);
    this.group.rotation.set(roll, yaw, pitch);
    this.group.scale.setScalar(long);
  }
  step(dt: number, time: number, calm: boolean) {
    const k = calm ? 1 : 1 - Math.exp(-dt * 1.9);
    const mix = (a: number, b: number) => a + (b - a) * k;
    const [a, b] = [this.#now, this.#goal];
    this.#now = {
      at: [mix(a.at[0], b.at[0]), mix(a.at[1], b.at[1]), mix(a.at[2], b.at[2])],
      turn: [mix(a.turn[0], b.turn[0]), mix(a.turn[1], b.turn[1]), mix(a.turn[2], b.turn[2])],
      long: mix(a.long, b.long),
    };
    this.#haze = mix(this.#haze, this.#far);
    this.#beat = {
      much: mix(this.#beat.much, this.#want.much),
      often: mix(this.#beat.often, this.#want.often),
    };
    this.#phase += dt * this.#beat.often * Math.PI * 2;
    const s = calm ? 0.55 : Math.sin(this.#phase);
    const { at, turn, long } = this.#now;
    // It hangs in the water, and its own beat lifts it a little.
    const drift = calm ? 0 : 1;
    const own = this.kind.length;
    this.#put({
      at: [
        at[0] + drift * 0.05 * long * 0.4 * Math.sin(time * 0.31 + own),
        at[1] + drift * 0.025 * long * 0.5 * Math.sin(time * 0.47 + own * 2),
        at[2],
      ],
      turn: this.shape.flat
        ? [turn[0] - drift * s * this.#beat.much * 0.06, turn[1], turn[2]]
        : [turn[0], turn[1] + drift * s * this.#beat.much * 0.07, turn[2]],
      long,
    });
    const u = this.#u;
    u.beat.value = s * this.#beat.much;
    u.time.value = time;
    this.#veil = mix(this.#veil, this.veil);
    u.veil.value = this.#veil;
    u.haze.value = this.#haze;
    u.thick.value = INK * (1 - this.#haze * 0.7);
  }
  dispose() {
    this.group.removeFromParent();
    for (const m of this.#own) m.dispose();
  }
}
/** Nobody needs their shapes any more. */
export function letGo() {
  for (const g of kept.values()) g.dispose();
  kept.clear();
}
