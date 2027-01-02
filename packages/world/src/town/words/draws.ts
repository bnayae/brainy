import * as T from "three";
import { Happens, INK, own, QUAD, type Stand, soft, springs } from "./happens";

/** They stand beside it, so that one sees what they do. */
const beside =
  (x: number, z: number) =>
  (many: number): readonly Stand[] => {
    const right = [x, z, -Math.PI / 2 - Math.atan2(z, x)] as const;
    return many > 1 ? [right, [-x, z, Math.PI / 2 + Math.atan2(z, x)]] : [right];
  };

const LINES = 6;
/** A letter on a desk. Its last word is a heart, and some of them fly away. */
export class Write extends Happens {
  readonly runs = 0.46;
  override readonly lasts = 3;
  readonly #desk = this.thing("lectern", 1.12);
  readonly #pen = this.thing("pen", 0.36);
  readonly #u = { much: { value: 0 }, heart: { value: 0 }, t: { value: 0 }, pale: this.gone };
  readonly #page = own(
    new T.PlaneGeometry(0.66, 0.56),
    new T.ShaderMaterial({
      uniforms: this.#u,
      vertexShader: QUAD,
      fragmentShader: `uniform float much,heart,t,pale;varying vec2 q;
float shape(vec2 p){p.x=abs(p.x);p.y+=.25;if(p.y+p.x>1.)return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.3535;vec2 a=p-vec2(0.,1.),b=p-.5*max(p.x+p.y,0.);return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);}
void main(){vec2 p=q;float e=min(min(p.x,1.-p.x),min(p.y,1.-p.y));vec3 c=mix(vec3(.93,.88,.76),vec3(1.,.985,.93),smoothstep(0.,.2,e));
 float y=(.9-p.y)/.8*${LINES}.,n=floor(y),f=fract(y)-.5,x=(p.x-.09)/.82;
 float far=n>${LINES - 1}.5?0.:n==${LINES - 1}.?.38:n==0.?.5:1.-.12*fract(n*.618);
 float on=much*${LINES}.-n;
 float w=.24*sin(x*58.+n*2.)*(.55+.45*sin(x*17.+n*5.))+.1*sin(x*121.);
 float gap=smoothstep(-.75,-.6,sin(x*15.+n*3.7));
 float d=abs(f-w*.62)/(1.+10.*abs(cos(x*58.+n*2.)));
 float ink=smoothstep(.06,.02,d)*gap*step(0.,x)*step(x,min(far,on))*step(0.,y);
 c=mix(c,vec3(.13,.24,.52),ink);
 float s=heart*.13;vec2 h=(p-vec2(.72,.17))*vec2(1.18,1.)/max(s,.001);
 if(heart>.02){float k=shape(h);c=mix(c,vec3(.9,.22,.3),smoothstep(.06,-.06,k));}
 c=mix(${INK},c,smoothstep(.006,.014,e));gl_FragColor=vec4(mix(c,vec3(dot(c,vec3(.33)))*.6+.25,pale),1.);}`,
    }),
  );
  readonly #hearts = own(
    new T.PlaneGeometry(0.9, 0.95).translate(0, 0.475, 0),
    new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      uniforms: this.#u,
      vertexShader: QUAD,
      fragmentShader: `uniform float heart,t,pale;varying vec2 q;
float shape(vec2 p){p.x=abs(p.x);p.y+=.25;if(p.y+p.x>1.)return length(p-vec2(.25,.75))-.3535;vec2 a=p-vec2(0.,1.),b=p-.5*max(p.x+p.y,0.);return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y);}
void main(){vec4 o=vec4(0.);for(int i=0;i<4;i++){float n=float(i),k=fract(t*.34+n*.27);vec2 at=vec2(.62+.22*sin(n*2.3+k*4.)-.1*k,.03+k*.85);
 float s=(.085+.04*fract(n*.6))*smoothstep(0.,.15,k);float d=shape((q-at)*vec2(.95,1.)/max(s,.001));float a=smoothstep(.1,-.02,d)*smoothstep(1.,.65,k)*heart*(1.-pale);
 vec3 c=mix(${INK},vec3(.95,.3,.38),smoothstep(-.02,-.16,d));o=mix(o,vec4(c,1.),a);}gl_FragColor=o;}`,
    }),
  );
  readonly stands = beside(0.72, 0.16);

  constructor() {
    super();
    this.#page.position.set(0, 0.85, 0.09);
    this.#page.rotation.x = -32 * (Math.PI / 180);
    this.#page.updateMatrix();
    this.#hearts.position.set(0, 0.8, 0.2);
    this.#hearts.renderOrder = 4;
    this.group.add(this.#page, this.#hearts);
  }
  /** Where the pen is on the page. */
  #tip(to: T.Vector3) {
    const k = T.MathUtils.clamp(this.#u.much.value, 0, 0.999) * LINES;
    const [n, x] = [Math.floor(k), k % 1];
    return to
      .set((0.09 + 0.82 * x - 0.5) * 0.66, (0.9 - ((n + 0.5) * 0.8) / LINES - 0.5) * 0.56, 0.01)
      .applyMatrix4(this.#page.matrix);
  }
  hand(which: number, to: T.Vector3) {
    if (which) return this.much > 0.02 && this.much < 0.85 ? this.world([-0.4, 0.78, 0.16], to) : null;
    if (this.much < 0.02 || this.much > 0.86) return null;
    const { x, y, z } = this.#pen.mesh.position;
    return this.world([x + 0.06, y + 0.13, z + 0.07], to);
  }
  protected moves() {
    const k = this.much;
    const u = this.#u;
    this.#desk.mesh.position.y = 0;
    u.t.value = this.t;
    u.much.value = this.goes
      ? 0.45 + 0.085 * ((this.t * 0.55) % 1)
      : T.MathUtils.clamp((k - 0.1) / 0.72, 0, 1);
    u.heart.value = springs(k, 0.8, 0.98);
    this.#hearts.visible = u.heart.value > 0.02;
    const { mesh } = this.#pen;
    const rests = k < 0.02 || k > 0.86;
    if (rests) {
      // It lies on the edge of the desk, and rolls a little.
      const rolls = this.edge ? 0.03 * Math.sin(this.t * 3) : 0;
      mesh.position.set(-0.16 + rolls, 0.56, 0.3);
      mesh.rotation.set(0, 0, -Math.PI / 2 + 0.03);
    } else {
      this.#tip(mesh.position);
      mesh.rotation.set(0.55, 0, -0.5 + 0.06 * Math.sin(this.t * 19));
    }
  }
}

const ROWS = 6;
const [WIDE, TALL] = [1, 1.16];
/** A grey wall gets a picture, and the picture wakes up. In print its bricks stay round the picture (`rim`). */
export class Paint extends Happens {
  readonly runs = 0.48;
  override readonly lasts = 3.2;
  readonly #brush = this.thing("paintbrush", 0.66);
  readonly #u = {
    much: { value: 0 },
    wakes: { value: 0 },
    t: { value: 0 },
    rim: { value: 0 },
    pale: this.gone,
  };
  readonly #wall = own(
    new T.BoxGeometry(WIDE, TALL, 0.16).translate(0, TALL / 2, 0),
    new T.ShaderMaterial({
      uniforms: this.#u,
      vertexShader:
        "varying vec2 q;varying vec3 n;void main(){q=uv;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float much,wakes,t,rim,pale;varying vec2 q;varying vec3 n;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
vec3 bricks(vec2 p){float r=floor(p.y*9.);vec2 b=vec2(p.x*5.+mod(r,2.)*.5,p.y*9.);vec2 f=fract(b);float m=min(min(f.x,1.-f.x)*1.7,min(f.y,1.-f.y));vec3 c=mix(vec3(.55,.54,.56),vec3(.68,.66,.66),h(floor(b)));return mix(vec3(.38,.37,.41),c,smoothstep(.05,.1,m));}
vec3 picture(vec2 p){float w=t*wakes;vec3 c=mix(vec3(1.,.83,.5),vec3(.36,.74,.9),smoothstep(.42,.95,p.y));
 vec2 s=p-vec2(.3,.68+.03*wakes*sin(t*1.2));float a=atan(s.y,s.x)+w*.5,l=length(s*vec2(1.,1.05));
 c=mix(c,vec3(1.,.93,.55),step(0.,sin(a*10.))*smoothstep(.25,.24,l)*step(.15,l));c=mix(c,vec3(1.,.78,.2),smoothstep(.132,.126,l));
 c=mix(c,vec3(.45,.72,.38),step(p.y,.47+.1*sin(p.x*4.3+2.2)));c=mix(c,vec3(.3,.6,.36),step(p.y,.4+.07*sin(p.x*6.+.4)));
 for(int i=0;i<3;i++){float k=float(i),y=.3-k*.1+.018*sin(p.x*17.+k*2.+w*(2.2-k*.5));c=mix(c,mix(vec3(.13,.45,.7),vec3(.25,.66,.84),k*.45),step(p.y,y));}
 vec2 b=p-vec2(.62+.12*sin(w*.7),.27+.012*sin(w*2.2));float r=.1*sin(w*1.9);b=mat2(cos(r),sin(r),-sin(r),cos(r))*b;
 c=mix(c,vec3(.75,.24,.2),step(abs(b.y),.03)*step(abs(b.x),.1+b.y*1.3));c=mix(c,vec3(1.,.97,.9),step(.045,b.y)*step(b.y,.25)*step(.008,b.x)*step(b.x,(.25-b.y)*.52));c=mix(c,vec3(.95,.55,.3),step(.045,b.y)*step(b.y,.21)*step(b.x,-.008)*step(-b.x,(.21-b.y)*.42));
 return c;}
void main(){vec3 c=bricks(q);
 if(n.z>.5){float y=(1.-q.y)*${ROWS}.,r=floor(y),x=mod(r,2.)<.5?q.x:1.-q.x;float edge=.05*sin(q.y*90.)+.03*sin(q.y*230.);
  float on=step(r+x+edge*.6,much*${ROWS}.*1.02)+step(r+1.,much*${ROWS}.);float rough=.9+.1*h(floor(vec2(q.x*9.,q.y*130.)));
  float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
  c=mix(c,picture(q)*rough*mix(.93,1.,smoothstep(.0,.12,length(bricks(q)-vec3(.38,.37,.41)))),min(1.,on)*step(rim,e));
  c=mix(${INK},c,smoothstep(.006,.013,e));}
 else c*=n.y>.5?1.15:.62;
 gl_FragColor=vec4(mix(c,vec3(dot(c,vec3(.33)))*.6+.2,pale),1.);}`,
    }),
  );
  readonly stands = beside(0.72, 0.36);

  constructor() {
    super();
    this.group.add(this.#wall);
  }
  override clock(): readonly [x: number, y: number] {
    return [0, 1.85];
  }
  hand(which: number, to: T.Vector3) {
    if (which || this.much < 0.02 || this.much > 0.86) return null;
    const { x, y, z } = this.#brush.mesh.position;
    return this.world([x + 0.4, y + 0.24, z + 0.17], to);
  }
  protected moves() {
    const k = this.much;
    const u = this.#u;
    u.t.value = this.t;
    u.much.value = this.goes
      ? 0.5 + 0.09 * (0.5 + 0.5 * Math.sin(this.t * 2.4))
      : T.MathUtils.clamp((k - 0.08) / 0.74, 0, 1);
    u.wakes.value = soft(k, 0.84, 1);
    const { mesh } = this.#brush;
    if (k < 0.02 || k > 0.86) {
      // It leans against the wall, and waits.
      const waits = this.edge ? 0.06 * Math.max(0, Math.sin(this.t * 2.4)) ** 4 * Math.sin(this.t * 30) : 0;
      mesh.position.set(0.3, 0.02, 0.2);
      mesh.rotation.set(-0.2, 0, 0.12 + waits);
      return;
    }
    const at = Math.min(0.999, u.much.value) * ROWS;
    const [r, f] = [Math.floor(at), at % 1];
    const x = (r % 2 ? 1 - f : f) - 0.5;
    mesh.position.set(x * WIDE, TALL * (1 - (r + 0.5) / ROWS), 0.1);
    mesh.rotation.set(0.4, 0, -1 + 0.12 * Math.cos(this.t * 2.4));
  }
}
