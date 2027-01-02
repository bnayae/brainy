import * as T from "three";
import { DRY } from "./boat";
import { type Air, LIGHT, NOISE } from "./paint";

/** The whirlpool: its middle, and how wide it is. */
export const WHIRL = { x: 3.5, z: -18.5, r: 4.3 } as const;
/** Long waves that come from ahead. The same sum is in the shader, so that what floats floats on them. */
const WAVES = [
  [0.29, 0.2, 0.36, 0.55, 0],
  [0.19, -0.33, 0.62, 0.8, 1.3],
  [0.09, 0.9, 0.7, 1.25, 2.1],
] as const;
const MEAN = 0.24;
export function swell(x: number, z: number, t: number) {
  let y = 0;
  for (const [high, a, b, w, p] of WAVES)
    y += high * (1 - Math.abs(Math.sin(x * a + z * b + w * t * 0.5 + p)));
  const q = Math.hypot(x - WHIRL.x, z - WHIRL.z) / WHIRL.r;
  const calm = q < 0.8 ? 1 : q > 1.5 ? 0 : (1.5 - q) / 0.7;
  return (y - MEAN) * (1 - 0.8 * calm);
}
const SURFACE = `${NOISE}uniform float time,pull,blow,spun;const vec3 WH=vec3(${WHIRL.x.toFixed(2)},${WHIRL.z.toFixed(2)},${WHIRL.r.toFixed(2)});
float wv(vec2 u){float y=0.;${WAVES.map(([h, a, b, w, p]) => `y+=${h.toFixed(3)}*(1.-abs(sin(u.x*${a.toFixed(3)}+u.y*${b.toFixed(3)}+time*${(w * 0.5).toFixed(3)}+${p.toFixed(2)})));`).join("")}return y-${MEAN.toFixed(3)};}
float wh(vec2 u){float q=length(u-WH.xy)/WH.z;if(q>1.7)return 0.;float a=atan(u.y-WH.y,u.x-WH.x),k=smoothstep(1.35,.15,q);return -3.1*pull*exp(-pow(q/.46,1.25))+.26*pull*exp(-pow((q-1.03)/.14,2.))+(.03+.10*pull)*k*sin(4.*a+10.*log(q+.07)+spun*4.)+1.25*blow*exp(-pow(q/.42,2.))*(.8+.2*sin(time*9.+q*9.));}
float top(vec2 u){float q=length(u-WH.xy)/WH.z;return wv(u)*(1.-.8*smoothstep(1.5,.8,q))+wh(u);}`;

/** A line on the water that somebody's place ends at. */
export interface Ring {
  x: number;
  z: number;
  r: number;
}

/**
 * The sea: long waves with a line of ink and a line of foam on them, whatever stands in it seen again, and a hole in it
 * that turns, swallows and blows.
 */
export class Water {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  /** How much the whirlpool swallows now, and how much it blows, from 0 to 1. */
  readonly pull = { value: 0.5 };
  readonly blow = { value: 0 };
  /** How far it has turned. */
  readonly spun = { value: 0 };
  /** Her water, and the water that the whirlpool reaches: the last number is how clearly the line is seen. */
  readonly rings = { value: [new T.Vector4(), new T.Vector4()] };
  /** The boat: where it is, which way it looks, and how much of a wake it has. Less than 0: it is in the air. */
  readonly boat = { value: new T.Vector4() };
  /** A boat that only lies here: nothing of the water is inside it either. Without one the last number is less than 0. */
  readonly lies = { value: new T.Vector4(0, 0, 0, -1) };
  /** How much further back the net begins, in metres, for whoever looks down from above. */
  readonly back = { value: 0 };
  /** What is seen in the water, and where. */
  readonly target = new T.WebGLRenderTarget(256, 256);
  readonly #mirror = { value: new T.Matrix4() };
  readonly #at = { value: new T.Vector4() };
  readonly #eye = new T.PerspectiveCamera();
  readonly #low: T.IUniform<number>;

  constructor(air: Air, rocks: readonly (readonly [number, number, number])[]) {
    this.#low = air.low;
    const near = rocks
      .map(([x, z, r]) => `q=min(q,length(u-vec2(${x.toFixed(2)},${z.toFixed(2)}))-${r.toFixed(2)});`)
      .join("");
    const uniforms = {
      ...air,
      pull: this.pull,
      blow: this.blow,
      spun: this.spun,
      rings: this.rings,
      boat: this.boat,
      lies: this.lies,
      back: this.back,
      mir: { value: this.target.texture },
      mv: this.#mirror,
      at: this.#at,
    };
    this.mesh = new T.Mesh(
      fan(),
      new T.ShaderMaterial({
        uniforms,
        // The net goes with the camera: fine where one stands, and wide far away.
        vertexShader: `uniform vec4 at;uniform float back;varying vec3 vP,vN;varying float vH;${SURFACE}
void main(){vec2 f=at.zw,u=at.xy+f*(position.z-2.-cameraPosition.y*.55-back)+vec2(-f.y,f.x)*position.x;float D=length(cameraPosition.xz-u),k=clamp(1.2-D/120.,.12,1.),e=.06+D*.012,y=top(u);vH=wv(u);vN=normalize(vec3(y-top(u+vec2(e,0.)),e,y-top(u+vec2(0.,e))));vP=vec3(u.x,y*k,u.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
        fragmentShader: `uniform sampler2D mir;uniform mat4 mv;uniform vec4 rings[2],boat,lies;varying vec3 vP,vN;varying float vH;${SURFACE}${LIGHT}${DRY}
float pen(float v,float w){return smoothstep(w,0.,abs(v));}
void main(){vec2 u=vP.xz;vec2 b=u-boat.xy;float ca=cos(boat.z),sa=sin(boat.z);b=vec2(b.x*ca-b.y*sa,b.x*sa+b.y*ca);if(boat.w>=0.&&dry(b))discard;if(lies.w>=0.){vec2 q=u-lies.xy;float cl=cos(lies.z),sl=sin(lies.z);if(dry(vec2(q.x*cl-q.y*sl,q.x*sl+q.y*cl)))discard;}
 float D=length(cameraPosition-vP),far=clamp(1.15-D/70.,0.,1.);vec2 w0=u+vec2(.0,time*.22);float n1=vn(w0*.7),n2=vn(w0*2.2),n3=vn(w0*vec2(2.1,5.)),n4=vn(w0*vec2(.9,1.9));
 vec3 n=normalize(vN+vec3(vn(w0*1.6)-vn(w0*1.6+vec2(.6,0.)),0.,vn(w0*vec2(1.3,2.4))-vn(w0*vec2(1.3,2.4)+vec2(0.,.6)))*.34*far),v=normalize(cameraPosition-vP);
 float Q=length(u-WH.xy)/WH.z,inw=smoothstep(1.3,.9,Q)*max(pull,.25),hh=vH,k=clamp(hh/.42+.45,0.,1.)+(n1-.5)*.3;
 vec3 c=mix(vec3(.045,.10,.19),vec3(.07,.23,.33),smoothstep(.18,.52,k));c=mix(c,vec3(.16,.42,.49),smoothstep(.60,.80,k)*.8);
 vec4 m=mv*vec4(u.x,0.,u.y,1.);vec2 s=m.xy/m.w+n.xz*vec2(.16,.10)*(.35+.65*far)+vec2((n3-.5)*.03,0.);vec3 r=texture2D(mir,clamp(s,.002,.998)).rgb;float f=pow(1.-max(0.,dot(n,v)),3.);c=mix(c,r*vec3(.80,.86,.98),clamp(.16+.72*f,0.,.80)*(1.-.75*inw));
 float st=vn(vec2(u.x*.55+u.y*.2,u.y*3.2+time*.5));c*=.86+.28*smoothstep(.35,.65,st);c+=vec3(.10,.17,.22)*smoothstep(.70,.78,st)*far;
 float sl=dot(n.xz,vec2(-.287,.958)),w1=vn(w0*vec2(.9,1.9)+n.xz*1.5),g=.018+D*.0006;
 float ink=max(pen(w1-.34,g*.8)*.7,smoothstep(.10,.26,-sl)*smoothstep(.45,.7,n3)*.8)*far;c=mix(c,vec3(.03,.045,.10),ink*(1.-inw)*.75);
 float crest=smoothstep(.20,.34,hh+.10*n2-.03)*far,lace=pen(w1-.55,g*1.5)+pen(vn(w0*vec2(2.4,4.1)+3.)-.5,.05)*crest,fo=max(pen(w1-.55,g)*.55*far,crest*smoothstep(.46,.60,vn(w0*vec2(1.6,4.)+n.xz*2.)+.16*lace));
 if(D<60.){float q=99.;${near}q+=(n4-.5)*1.1;fo=max(fo,smoothstep(.75,.15,abs(q-.25)+.45*vn(w0*3.6))+pen(q-1.1-.5*n1,.05)*.8+pen(q-2.-.7*n1,.035)*.5);c=mix(c,vec3(.03,.045,.10),smoothstep(0.,-.3,q)*.6);}
 if(boat.w>=0.&&abs(b.x)<6.&&b.y>-2.2&&b.y<14.){float aw=abs(b.x),z=b.y,arm=smoothstep(.20+.05*max(0.,z),0.,abs(aw-.52-.26*max(0.,z+1.4)))*smoothstep(-2.1,-1.,z)*exp(-max(0.,z)*.16),mid=smoothstep(.55+.05*max(z,0.),.1,aw)*smoothstep(1.5,2.,z)*exp(-(z-1.7)*.20),wk=max(arm,mid)*(.35+.65*boat.w),x=vn(b*vec2(4.2,3.)-vec2(0.,time*3.*boat.w));
  fo=max(fo,smoothstep(.52,.66,wk*(.25+1.15*x))*.55*smoothstep(.3,.6,n2));c=mix(c,vec3(.03,.045,.10),pen(wk*(.25+1.15*x)-.46,.05)*.6);}
 if(Q<1.35){float ang=atan(u.y-WH.y,u.x-WH.x)+spun,sp=(4.*ang+10.*log(Q+.07))/6.2832,a1=abs(fract(sp+.16*n1)-.5),a2=abs(fract(sp*3.+.7*n4)-.5),on=.35+.65*max(pull,blow);
  float wf=max(smoothstep(.17,.10,a1),smoothstep(.10,.04,a2)*.7)*smoothstep(1.22,1.,Q)*smoothstep(.10,.24,Q)*on;wf=max(wf,smoothstep(.07,.03,abs(Q-1.03+.05*n2))*.95*on);
  vec3 wc=mix(vec3(.02,.05,.09),vec3(.05,.34,.42),smoothstep(.08,.55,Q));wc+=vec3(.06,.75,.70)*smoothstep(.42,.05,Q)*smoothstep(0.,.16,Q)*.55;wc=mix(wc,vec3(.01,.02,.05),smoothstep(.13,.05,Q)*pull);wc=mix(wc,vec3(.02,.03,.08),smoothstep(.23,.19,a1)*smoothstep(.15,.19,a1)*.8);
  c=mix(c,wc,smoothstep(1.12,.95,Q)*mix(.45,1.,pull));c=mix(c,vec3(.72,.92,.95),blow*smoothstep(.75,.1,Q)*(.5+.5*n3));fo=max(fo*(1.-inw),wf);}
 vec3 foam=mix(vec3(.72,.78,.90),vec3(1.,.93,.88),smoothstep(-.05,.2,n.x*.3-n.z));foam*=mix(vec3(.62,.64,.84),vec3(1.05,1.,1.),smoothstep(-.12,.15,hh+.1));c=mix(c,foam,clamp(fo,0.,1.)*.95);
 for(int i=0;i<2;i++){vec4 g4=rings[i];if(g4.w>.01){vec2 d=u-g4.xy;float l=length(d)-g4.z,a=atan(d.y,d.x);if(abs(l)<2.){float o=pen(l,.045+D*.0016)+pen(l+.26,.026+D*.0011)*step(.45,fract(a*g4.z*2.2));c=mix(c,vec3(1.,.42,.36),clamp(o,0.,1.)*.92*g4.w);c+=vec3(.5,.12,.10)*exp(-abs(l)*3.)*.35*g4.w;}}}
 vec3 l=lamp-vP;c+=vec3(1.25,.66,.24)*.55/(1.+dot(l,l)*.5)*(.6+.8*w1);c+=vec3(1.,.55,.28)*pow(max(0.,dot(reflect(-v,n),vec3(.0596,.0993,-.9933))),26.)*.55;gl_FragColor=vec4(mist(c,vP),1.);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** Before the picture is drawn: the same place seen from under the water. `hidden` isn't seen there. */
  mirror(gl: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, hidden: readonly T.Object3D[]) {
    const eye = this.#eye;
    camera.getWorldDirection(way);
    this.#at.value.set(camera.position.x, camera.position.z, way.x, way.z);
    const flat = Math.hypot(way.x, way.z) || 1;
    this.#at.value.z /= flat;
    this.#at.value.w /= flat;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.position.copy(camera.position).setY(-camera.position.y);
    eye.up.set(0, -1, 0);
    eye.lookAt(
      to
        .copy(camera.position)
        .add(way)
        .setY(-(camera.position.y + way.y)),
    );
    eye.updateMatrixWorld(true);
    const was = hidden.map((o) => o.visible);
    for (const o of hidden) o.visible = false;
    this.mesh.visible = false;
    this.#low.value = 0.02;
    gl.setRenderTarget(this.target);
    gl.render(scene, eye);
    gl.setRenderTarget(null);
    this.#low.value = -99;
    this.mesh.visible = true;
    hidden.forEach((o, i) => {
      o.visible = was[i] ?? true;
    });
    this.#mirror.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(eye.projectionMatrix)
      .multiply(eye.matrixWorldInverse);
  }
  /** How big the picture of the mirror is: a third of the picture on the screen is enough for water that moves. */
  fit(w: number, h: number) {
    this.target.setSize(Math.max(64, Math.round(w / 3)), Math.max(64, Math.round(h / 3)));
  }
  dispose() {
    this.target.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const way = new T.Vector3();
const to = new T.Vector3();
/** Rows of points that get wider as they go away: z is how far ahead, and x how far aside. */
function fan() {
  const [rows, across] = [170, 96];
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < rows; i++) {
    const d = 0.8 * (380 / 0.8) ** (i / (rows - 1));
    for (let j = 0; j < across; j++) {
      const s = j / (across - 1) - 0.5;
      pos.push(s * 3.1 * (d + 3), 0, d);
      if (i === rows - 1 || j === across - 1) continue;
      const a = i * across + j;
      index.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return g;
}
