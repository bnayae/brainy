import * as T from "three";
import { Model } from "./goods";
import type { Shelf } from "./models";

/** How high the glass is, and how wide at its foot and at its rim, in metres. */
const TALL = 0.58;
const FOOT = 0.245 * TALL;
const RIM = 0.335 * TALL;
/** How high the stool is. */
const STOOL = 0.72;
const WIDE = 0.64;
const DEG = Math.PI / 180;
const { smoothstep: soft, lerp } = T.MathUtils;
/** So much of it has happened while it is happening: the milk runs. */
export const RUNS = 0.47;

const QUAD =
  "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const INK = "vec3(.17,.1,.08)";

/** A glass of milk on a stool, at some moment between whole and spilled. The same one stands at each of the times. */
export class Glass {
  readonly group = new T.Group();
  /** From 0, before it, to 1, when it lies there and the milk is on the ground. */
  much = 0;
  /** It stands close to the edge and trembles. */
  edge = false;
  /** Something else is looked at. */
  pale = false;
  #pale = 0;
  #t = 0;
  readonly #stool = new Model();
  readonly #full = new Model();
  readonly #empty = new Model();
  readonly #turns = new T.Group();
  readonly #milk: T.Mesh<T.CylinderGeometry, T.ShaderMaterial>;
  readonly #pool: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #u = {
    from: { value: new T.Vector3() },
    to: { value: new T.Vector3() },
    head: { value: 0 },
    tail: { value: 0 },
    t: { value: 0 },
    much: { value: 0 },
    pale: { value: 0 },
  };

  constructor(x: number, z: number) {
    this.group.position.set(x, 0, z);
    this.#milk = new T.Mesh(
      new T.CylinderGeometry(1, 1, 1, 10, 24, true).translate(0, 0.5, 0),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: this.#u,
        // It leaves the rim to the side and falls faster and faster, thinner on its way.
        vertexShader: `uniform vec3 from,to;uniform float head,tail,t;varying float a,s;
void main(){s=mix(tail,head,position.y);float w=(.062-.03*s+.009*sin(s*17.-t*13.)+.05*smoothstep(.93,1.,s))*smoothstep(0.,.04,head-tail);
 vec3 p=mix(from,to,vec3(s,s*s,s));a=position.x*.7+position.z*.5;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(position.x*w,0.,position.z*w),1.);}`,
        fragmentShader: `uniform float pale;varying float a,s;void main(){vec3 c=mix(vec3(.8,.84,.93),vec3(1.,.995,.97),smoothstep(-.35,-.15,a));gl_FragColor=vec4(mix(c,vec3(.62),pale*.6),1.);}`,
      }),
    );
    this.#milk.frustumCulled = false;
    this.#pool = new T.Mesh(
      new T.PlaneGeometry(1.9, 1.5).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: this.#u,
        vertexShader: QUAD,
        fragmentShader: `uniform float much,pale,t;varying vec2 q;
float drop(vec2 p,vec2 at,float r){return length(p-at)-r*smoothstep(.55,.9,much);}
void main(){vec2 p=(q-.5)*2.;float g=atan(p.y,p.x),r=much*(.72+.085*sin(g*3.+.6)+.05*sin(g*5.+2.)+.03*sin(g*8.));
 float d=length(p)-r;d=min(d,min(drop(p,vec2(.86,.34),.06),min(drop(p,vec2(-.8,-.52),.05),drop(p,vec2(.52,-.82),.045))));
 float f=fwidth(d)+.002,a=smoothstep(f,-f,d)*smoothstep(0.,.06,much);
 vec3 c=mix(vec3(.84,.87,.94),vec3(1.,.995,.965),smoothstep(-.045,-.07,d));
 c=mix(${INK}*1.6,c,smoothstep(-.012,-.03,d));
 float shine=smoothstep(.02,-.02,abs(length((p-vec2(-.1,.12))*vec2(1.,1.5))-r*.52)-.018)*step(0.,p.y-.05)*step(p.x,.1);
 c=mix(c,vec3(.9,.93,.98),shine);
 a*=1.-.55*pale;gl_FragColor=vec4(c*a,a);}`,
      }),
    );
    this.#pool.position.set(0.55, 0.02, 0.12);
    this.#pool.renderOrder = 2;
    this.#turns.add(this.#full.mesh, this.#empty.mesh);
    this.group.add(this.#stool.mesh, this.#turns, this.#milk, this.#pool);
    this.group.visible = false;
  }
  lay({ shapes, painting }: Shelf) {
    const put = (m: Model, id: string, tall: number) => {
      const shape = shapes.get(id);
      if (shape) m.mesh.scale.setScalar(tall / m.lay(shape, painting).y);
    };
    put(this.#stool, "stool", STOOL);
    this.#stool.mesh.scale.x = this.#stool.mesh.scale.z *= WIDE / 0.72;
    this.#stool.mesh.position.y = STOOL / 2;
    put(this.#full, "full", TALL);
    put(this.#empty, "empty", TALL);
    for (const m of [this.#full, this.#empty]) m.mesh.position.set(-FOOT, TALL / 2, 0);
    this.group.visible = true;
  }
  /** Where a hand is that tips it over, in the street. `side`: -1 from its left, 1 from behind. */
  hand(side: -1 | 1, to: T.Vector3): T.Vector3 {
    to.set(-FOOT + (side < 0 ? -RIM * 0.95 : 0.02), TALL * 0.74, side < 0 ? -0.05 : -RIM * 0.95);
    return to.applyMatrix4(this.#turns.matrixWorld);
  }
  step(dt: number, calm: boolean) {
    this.#t += calm ? 0 : dt;
    const k = this.much;
    const turn = 62 * soft(k, 0, 0.3) + 31 * soft(k, 0.58, 0.8);
    const shakes =
      this.edge && !calm ? 2.6 * Math.sin(this.#t * 5.2) * (0.5 + 0.5 * Math.sin(this.#t * 1.7)) : 0;
    const x = lerp(this.edge ? 0.24 : 0.1, -0.06, soft(k, 0.1, 0.8));
    this.#turns.position.set(x, STOOL, 0);
    this.#turns.rotation.z = -DEG * (turn + shakes * (1 - soft(k, 0, 0.2)) * (turn < 1 ? 1 : 0));
    this.#turns.updateMatrixWorld();
    this.#full.mesh.visible = k < 0.74;
    this.#empty.mesh.visible = !this.#full.mesh.visible;
    const [s, c] = [Math.sin(turn * DEG), Math.cos(turn * DEG)];
    const out = RIM - FOOT;
    const u = this.#u;
    u.from.value.set(x + out * c + TALL * s - 0.02, STOOL - out * s + TALL * c + 0.01, 0);
    u.to.value.set(x + TALL * 0.92 + 0.14, 0.02, 0.06);
    u.head.value = soft(k, 0.16, 0.32);
    u.tail.value = soft(k, 0.72, 0.94);
    u.t.value = this.#t;
    u.much.value = 1.1 * soft(k, 0.24, 1) ** 0.6;
    this.#milk.visible = u.head.value - u.tail.value > 0.01;
    this.#pool.visible = u.much.value > 0.01;
    this.#pale += ((this.pale ? 1 : 0) - this.#pale) * (calm ? 1 : 1 - Math.exp(-dt * 6));
    u.pale.value = this.#pale;
    for (const m of [this.#stool, this.#full, this.#empty]) m.pale.value = this.#pale;
  }
  dispose() {
    for (const m of [this.#milk, this.#pool]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}

/** A clock that hangs in the air and runs back to what was, or on to what will be. */
export class Clock {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #u = { on: { value: 0 }, back: { value: 0 }, show: { value: 0 }, runs: { value: 0 } };
  shown = false;
  /** How fast it runs, in turns of the long hand a second. Less than 0: back. */
  speed = 0;
  #speed = 0;

  constructor(x: number, y: number, z: number, back: boolean) {
    this.#u.back.value = back ? -1 : 1;
    this.#u.on.value = 10 + 1 / 6;
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        uniforms: this.#u,
        vertexShader:
          "varying vec2 q;void main(){q=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*1.02;gl_Position=projectionMatrix*p;}",
        fragmentShader: `uniform float on,back,show,runs;varying vec2 q;
float hand(vec2 p,float turn,float l,float w){float a=turn*6.2831853;vec2 d=vec2(sin(a),cos(a));float h=clamp(dot(p,d),-.06,l);return length(p-d*h)-w;}
void main(){float f=fwidth(q.x)*1.2,r=length(q);vec4 o=vec4(0.);
 float face=smoothstep(f,-f,r-.62);
 o=mix(o,vec4(${INK},1.),face);
 o=mix(o,vec4(1.,.965,.87,1.),smoothstep(f,-f,r-.555));
 float g=atan(q.x,q.y)/6.2831853*12.,n=abs(fract(g+.5)-.5)/12.*6.2831853*r;
 float big=step(abs(fract(g/3.+.5)-.5)*3.,.5);
 o=mix(o,vec4(${INK},1.),smoothstep(f,-f,n-mix(.014,.026,big))*smoothstep(-f,f,r-mix(.46,.41,big))*smoothstep(f,-f,r-.52));
 o=mix(o,vec4(${INK},1.),smoothstep(f,-f,hand(q,on/12.,.27,.042)));
 o=mix(o,vec4(.86,.25,.2,1.),smoothstep(f,-f,hand(q,fract(on),.42,.026)));
 o=mix(o,vec4(${INK},1.),smoothstep(f,-f,r-.055));
 vec2 p=vec2(q.x*back,q.y);float a=atan(p.x,p.y);
 float arc=max(abs(r-.79)-.045,abs(a+.15)-1.05);
 vec2 e=p-.79*vec2(sin(.9),cos(.9)),d=vec2(cos(.9),-sin(.9)),m=vec2(d.y,-d.x);
 float x=dot(e,d),y=abs(dot(e,m)),tip=max(y*.82+x*.57-.16,-x);
 float w=min(arc,tip);
 o=mix(o,vec4(${INK},1.)*.9,(1.-o.a)*smoothstep(f,-f,w-.04));
 o=mix(o,vec4(1.,.82,.36,1.),smoothstep(f,-f,w)*step(.63,r));
 gl_FragColor=o*show;}`,
      }),
    );
    this.mesh.position.set(x, y, z);
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }
  step(dt: number, calm: boolean) {
    const k = calm ? 1 : 1 - Math.exp(-dt * 7);
    this.#speed += (this.speed - this.#speed) * k;
    const { on, show } = this.#u;
    on.value = (on.value + this.#speed * dt + 1200) % 12;
    show.value += ((this.shown ? 1 : 0) - show.value) * k;
    this.mesh.visible = show.value > 0.01;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** The line of time on the ground, from what was on the right to what will be on the left. */
export function line(x: number, z: number, long: number) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(long, 0.5).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { far: { value: long } },
      vertexShader: QUAD,
      fragmentShader: `uniform float far;varying vec2 q;void main(){vec2 p=vec2(q.x*far,(q.y-.5)*.5);
 float s=max(abs(p.y)-.035,.3-p.x),h=max(abs(p.y)*.86+(.06-p.x)*.5,p.x-.36),d=min(s,h),f=fwidth(d)+.003;
 float a=smoothstep(f,-f,d)*smoothstep(0.,.9,far-p.x)*.92,k=smoothstep(f+.05,-f,d-.02)*smoothstep(0.,.9,far-p.x)*.45;
 gl_FragColor=vec4(vec3(1.,.95,.8)*a,max(a,k));}`,
    }),
  );
  mesh.position.set(x, 0.024, z);
  mesh.renderOrder = 1;
  return mesh;
}
