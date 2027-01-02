import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LINE, METAL, TONES, turned } from "./metal";

/** From its crown down to the lip and a little way inside: how far out, and how high. Its lip is at -0.35. */
const PROFILE = [
  [0, 1],
  [0.2, 0.985],
  [0.36, 0.93],
  [0.47, 0.83],
  [0.53, 0.7],
  [0.555, 0.62],
  [0.575, 0.6],
  [0.575, 0.575],
  [0.565, 0.56],
  [0.6, 0.35],
  [0.66, 0.12],
  [0.7, 0.02],
  [0.725, -0.02],
  [0.725, -0.05],
  [0.71, -0.07],
  [0.76, -0.17],
  [0.84, -0.27],
  [0.87, -0.32],
  [0.84, -0.35],
  [0.74, -0.33],
  [0.6, -0.05],
  [0.5, 0.4],
] as const;
/** The top of its loop: there it hangs. */
export const HANGS = 1.18;
const ROPE = { wide: 0.02, long: 18 };

/** A bell on a rope. It swings, it rings, and it can crack. Its middle is where it hangs. */
export class Bell {
  readonly group = new T.Group();
  readonly #swings = new T.Group();
  readonly #u = {
    tint: { value: new T.Vector3(...TONES.bell) },
    hot: { value: 0 },
    /** How high the crack is, from 0 to 1, and on which side. */
    crack: { value: 0 },
    at: { value: 0 },
  };
  readonly #waves = { much: { value: 0 }, far: { value: 0 } };
  readonly #parts: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[];
  readonly #rope: T.Mesh;
  readonly #rings: T.Mesh;

  /** `far`: one that is seen only from further away, with fewer corners. */
  constructor(far = false) {
    const loop = new T.TorusGeometry(0.15, 0.045, far ? 5 : 8, far ? 9 : 16, Math.PI + 0.5)
      .rotateZ(-0.25)
      .scale(1, 1.2, 1.2)
      .translate(0, 0.97, 0);
    const clapper = new T.SphereGeometry(0.11, far ? 8 : 14, far ? 5 : 8).translate(0.02, -0.5, 0);
    const stem = new T.CylinderGeometry(0.03, 0.03, 0.9, 5).translate(0.01, -0.05, 0);
    for (const g of [loop, clapper, stem]) g.deleteAttribute("uv");
    const g = mergeGeometries([far ? turned(PROFILE, 24, 15) : turned(PROFILE, 48, 32), loop, clapper, stem]);
    const body = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: this.#u,
        vertexShader: `varying vec3 p,n0,eye;void main(){p=position;n0=(modelViewMatrix*vec4(normal,0.)).xyz;vec4 v=modelViewMatrix*vec4(p,1.);eye=v.xyz;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `uniform vec3 tint;uniform float hot,crack,at;varying vec3 p,n0,eye;${METAL}
 /* A Greek key, in squares: seven wide and five high. */
 float key(vec2 q){if(q.y<0.||q.y>=1.)return 0.;float x=floor(fract(q.x)*7.),y=floor(q.y*5.);
  if(y<1.)return x==2.?0.:1.;if(y<2.)return x==1.||x==3.||x==6.?1.:0.;if(y<3.)return x==1.||x==3.||x==4.||x==6.?1.:0.;if(y<4.)return x==1.||x==6.?1.:0.;return x>=1.?1.:0.;}
 /* Where the crack goes at each height: a few long bends, each of another length. */
 float bends(float y){float a=abs(fract(y*1.35+.12)-.5)*4.-1.,b=abs(fract(y*3.1+.4)-.5)*4.-1.;return .11*a+.03*b;}
 void main(){vec3 w=normalize(n0);if(!gl_FrontFacing)w=-w;vec3 f=normalize(-eye),s=normalize(cross(vec3(0.,1.,0.),f)),t=cross(f,s),n=vec3(dot(w,s),dot(w,t),dot(w,f));n.z=abs(n.z);
 float a=atan(p.x,p.z),r=length(p.xz),skin=step(.45,r)*float(gl_FrontFacing);
 float e=a-at-bends(p.y),d=atan(sin(e),cos(e))*r,top=-.36+crack*1.02,open=step(.001,crack)*step(p.y,top)*.03*pow(clamp(top-p.y,0.,1.),.8);
 if(r>.45&&abs(d)<open)discard;
 vec3 c=metal(n,tint,1.,cloud(vec2(a*4.,p.y*14.))*.7+cloud(vec2(a*9.,p.y*33.))*.5);
 vec2 q=vec2(a*3.5014,(p.y-.43)/.11),dx=dFdx(q)*.33,dy=dFdy(q)*.33;if(abs(dx.x)>.3)dx.x=0.;if(abs(dy.x)>.3)dy.x=0.;
 float ink=(key(q)+key(q+dx)+key(q-dx)+key(q+dy)+key(q-dy))/5.*.72;
 for(int i=0;i<4;i++){float y=i==0?.405:i==1?.565:i==2?.60:-.055;ink=max(ink,.8*(1.-ease(.004,.004+1.5*fwidth(p.y),abs(p.y-y))));}
 ink=max(ink,step(.001,crack)*step(p.y,top+.02)*(1.-ease(open+.002,open+.012,abs(d))));
 c=mix(c,${LINE},ink*skin);if(!gl_FrontFacing||r<.45&&p.y<-.0)c*=.42;
 float l=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(1.,.3,.05),vec3(1.,.8,.4),hot)*mix(.24+1.15*l,1.,hot*hot),min(1.,hot*1.5));
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
    const line = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader:
          "void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec2 n=(modelViewMatrix*vec4(normal,0.)).xy;v.xy+=n/max(length(n),1e-4)*.006;v.z-=.004;gl_Position=projectionMatrix*v;}",
        fragmentShader: `void main(){gl_FragColor=vec4(${LINE},1.);}`,
      }),
    );
    this.#parts = [body, line];
    for (const m of this.#parts) m.position.y = -HANGS;
    this.#swings.add(...this.#parts);

    this.#rope = new T.Mesh(
      new T.CylinderGeometry(ROPE.wide, ROPE.wide, ROPE.long, 7, 1, true).translate(
        0,
        ROPE.long / 2 - 0.02,
        0,
      ),
      new T.ShaderMaterial({
        vertexShader:
          "varying vec3 p,n0;void main(){p=position;n0=(modelViewMatrix*vec4(normal,0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
        fragmentShader: `varying vec3 p,n0;void main(){vec3 n=normalize(n0);float w=abs(fract(p.y*16.+atan(p.x,p.z)*.318)-.5);vec3 c=vec3(.56,.40,.25)*(.55+.45*n.z+.15*n.y)*(.72+.5*smoothstep(.06,.3,w));c=mix(c,${LINE},.85*(1.-smoothstep(.28,.5,n.z)));gl_FragColor=vec4(c,1.);}`,
      }),
    );
    // The sound, as it is drawn: arcs that go out to both sides. They always look at whoever looks.
    this.#rings = new T.Mesh(
      new T.PlaneGeometry(4.4, 2.6),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: this.#waves,
        vertexShader:
          "varying vec2 q;void main(){q=position.xy;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*v;}",
        fragmentShader: `uniform float much,far;varying vec2 q;void main(){float r=length(q),a=atan(abs(q.y),abs(q.x)),w=0.;
 for(int i=0;i<4;i++){float at=.98+.25*(float(i)+fract(far)),e=abs(r-at);w+=(1.-smoothstep(.012,.012+1.6*fwidth(r),e))*smoothstep(.94,1.1,at)*(1.-smoothstep(1.35,1.95,at));}
 w*=1.-smoothstep(.34,.46,a);gl_FragColor=vec4(vec3(1.,.97,.90),w*much);}`,
      }),
    );
    this.#rings.position.y = -HANGS + 0.3;
    this.#rings.renderOrder = 6;
    this.group.add(this.#swings, this.#rope, this.#rings);
    this.group.visible = false;
    this.ring(0);
  }
  /** How far it swung, and the rope with it. */
  swing(much: number) {
    this.#swings.rotation.z = much;
  }
  /** How loud it is now, from 0 to 1, and how far the sound went. */
  ring(much: number, far = 0) {
    this.#waves.much.value = much;
    this.#waves.far.value = far;
    this.#rings.visible = much > 0.01;
  }
  /** It breaks from its lip upwards, on the side that looks this way. */
  crack(much: number, at = 0) {
    this.#u.crack.value = much;
    this.#u.at.value = at;
  }
  /** On its way from the mould nothing holds it yet. */
  tied(on: boolean) {
    this.#rope.visible = on;
  }
  set hot(much: number) {
    this.#u.hot.value = much;
  }
  tint(tone: readonly [number, number, number]) {
    this.#u.tint.value.set(...tone);
  }
  dispose() {
    for (const m of [...this.#parts, this.#rope, this.#rings]) {
      (m as T.Mesh).geometry.dispose();
      (m.material as T.Material).dispose();
    }
  }
}
