import * as T from "three";
import { LINE, METAL, TONES, turned } from "./metal";

/** From the boss in the middle to the lip of the rim: how far out, and how high, next to half of its width. */
const PROFILE = [
  [0, 0.3],
  [0.1, 0.295],
  [0.14, 0.275],
  [0.16, 0.262],
  [0.3, 0.245],
  [0.5, 0.205],
  [0.52, 0.215],
  [0.56, 0.205],
  [0.58, 0.185],
  [0.7, 0.145],
  [0.82, 0.085],
  [0.84, 0.095],
  [0.89, 0.07],
  [0.91, 0.045],
  [0.97, 0.01],
  [1, -0.01],
  [1, -0.04],
  [0.96, -0.05],
] as const;
/** How many blows it can show. */
export const MARKS = 3;
/** The painting of it goes a little over the edge. */
const OVER = 1.03;

const SHAPE = `uniform float round_,fold;uniform vec4 marks[${MARKS}];
/* How high the blows left the metal at a point, and which way it slopes there: a bowl, and the metal that it pushed aside. */
vec3 dented(vec2 p){vec3 s=vec3(fold*p.x*p.x,2.*fold*p.x,0.);for(int i=0;i<${MARKS};i++){vec4 m=marks[i];vec2 d=(p-m.xy)/m.w;float r=max(1e-3,length(d)),o=(r-1.12)*6.,lip=.16*exp(-o*o),in_=max(0.,1.-r*r);
 s.x+=m.z*(lip-in_*in_);s.yz+=m.z*(4.*in_*r-12.*o*lip)*d/(r*m.w);}return s;}`;

/**
 * The shield of the hero in the poem: electrum, gold and blue glass. Or a plain one of bronze, which a soldier carried.
 * It begins as a flat round plate, and blows make it what it is.
 */
export class Shield {
  readonly group = new T.Group();
  readonly #u;
  readonly #body: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #line: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;

  constructor(face: T.Texture, plain = false) {
    const g = turned(PROFILE);
    this.#u = {
      face: { value: face },
      plain: { value: Number(plain) },
      round_: { value: 1 },
      fold: { value: 0 },
      hot: { value: 0 },
      /** How much of the painting is there already: it comes out from the middle. */
      drawn: { value: 1 },
      tint: { value: new T.Vector3(...(plain ? TONES.bronze : TONES.electrum)) },
      marks: { value: Array.from({ length: MARKS }, () => new T.Vector4(0, 0, 0, 0.2)) },
    };
    this.#body = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: `${SHAPE}varying vec2 at;varying vec3 n0,right,up,eye;void main(){vec3 p=position;p.y*=round_;at=p.xz;p.y+=dented(at).x;
 n0=normal;right=(modelViewMatrix*vec4(1.,0.,0.,0.)).xyz;up=(modelViewMatrix*vec4(0.,1.,0.,0.)).xyz;vec4 v=modelViewMatrix*vec4(p,1.);eye=v.xyz;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `uniform sampler2D face;uniform float plain,hot,drawn;uniform vec3 tint;${SHAPE}varying vec2 at;varying vec3 n0,right,up,eye;${METAL}
 void main(){vec3 d=dented(at),n=normalize(vec3(n0.x*round_-d.y*n0.y,max(n0.y,.02),n0.z*round_-d.z*n0.y));
 /* The plate is rough at first, and the blows make it smooth. */
 n=normalize(n+vec3(cloud(at*5.),0.,cloud(at*5.+9.))*.42*(1.-round_));
 vec3 X=normalize(right),Y=normalize(up),Z=cross(X,Y);vec3 w=X*n.x+Y*n.y+Z*n.z;
 /* What is turned to the eye, whichever side of the picture it is on. */
 vec3 f=normalize(-eye),s=normalize(cross(vec3(0.,1.,0.),f)),t=cross(f,s);n=vec3(dot(w,s),dot(w,t),dot(w,f));n.z=abs(n.z);
 float r=length(at),there=1.-ease(drawn*1.1-.08,drawn*1.1,r);vec3 art=texture2D(face,at/${(2 * OVER).toFixed(2)}+.5).rgb;
 if(plain>.5&&r<.9){float on=min(min(abs(r-.15),abs(r-.52)),abs(r-.82));art=vec3(1.,0.,0.)*ease(.004,.012,on);}vec3 k=mix(vec3(1.,0.,0.),art,there);
 if(there<1.)k=mix(k,vec3(0.),(1.-there)*(1.-ease(.006,.014,min(abs(r-.90),abs(r-.52)))));
 float line=clamp(1.-k.r-k.g-k.b,0.,1.),grain=cloud(at*vec2(5.,16.))*.7+cloud(at*vec2(11.,37.))*.5;
 vec3 gold=metal(n,mix(vec3(${TONES.gold.join()}),tint*vec3(.80,.74,.70),plain),1.,grain),pale=metal(n,tint,1.,grain),blue=metal(n,mix(vec3(${TONES.glass.join()}),tint*.72,plain),.55,grain);
 vec3 c=(pale*k.r+gold*k.g+blue*k.b)/max(.001,k.r+k.g+k.b);c=mix(c,${LINE},line*.9);
 /* A dent is drawn as a smith would see it: a dark edge on the side that the light comes from. */
 for(int i=0;i<${MARKS};i++){vec4 m=marks[i];vec2 q=(at-m.xy)/m.w;float e=length(q),on=clamp(m.z*25.,0.,1.);
 float side=dot(q/max(e,.01),normalize(vec2(-.4,-1.)));c=mix(c,${LINE},on*.9*ease(.075,.035,abs(e-1.+.06*cloud(q*3.)))*ease(-.75,-.1,side));
 c=mix(c,vec3(1.,.95,.78),on*.35*ease(.06,.02,abs(e-.93))*ease(.1,.9,-side));c*=1.-on*.30*ease(1.02,.72,e)*ease(-.9,.9,side);
 /* A few folds run out of it. */
 float a=atan(q.y,q.x)*1.1141+m.x*9.,f=abs(fract(a)-.5);c=mix(c,${LINE},on*.7*ease(.05,.02,f*e)*ease(1.05,1.12,e)*ease(1.55,1.25,e));}
 float l=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(1.,.3,.05),vec3(1.,.8,.4),hot)*mix(.24+1.15*l,1.,hot*hot),min(1.,hot*1.5));
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.#line = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: this.#u,
        vertexShader: `${SHAPE}void main(){vec3 p=position;p.y=p.y*round_+dented(p.xz).x;vec4 v=modelViewMatrix*vec4(p,1.);vec2 n=(modelViewMatrix*vec4(normal,0.)).xy;v.xy+=n/max(length(n),1e-4)*.006;v.z-=.004;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `void main(){gl_FragColor=vec4(${LINE},1.);}`,
      }),
    );
    this.#body.material.side = T.DoubleSide;
    this.group.add(this.#body, this.#line);
    this.group.visible = false;
  }
  /** From a flat plate at 0 to the whole shield at 1. */
  shape(much: number) {
    this.#u.round_.value = 0.12 + 0.88 * much;
    this.#u.drawn.value = much;
  }
  set hot(much: number) {
    this.#u.hot.value = much;
  }
  /** The colour of what was mixed. */
  tint(tone: readonly [number, number, number]) {
    this.#u.tint.value.set(...tone);
  }
  /** The mark of a blow: where, how deep, and how wide, next to half of its width. */
  mark(n: number, [x, z]: readonly [number, number], deep: number, wide = 0.2) {
    this.#u.marks.value[n]?.set(x, z, deep, wide);
  }
  /** Soft metal folds too: how far its sides come up. */
  fold(much: number) {
    this.#u.fold.value = much;
  }
  whole() {
    for (const m of this.#u.marks.value) m.z = 0;
    this.fold(0);
  }
  dispose() {
    this.#body.geometry.dispose();
    this.#body.material.dispose();
    this.#line.material.dispose();
  }
}
