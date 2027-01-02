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

/** In how many places its rim can be pushed in. */
const NOTCHES = 2;
/** Where a point of the whole shield is now, and which way the metal faces there, whatever was done to it. */
const SHAPE = `uniform float round_,fold;uniform vec4 marks[${MARKS}];uniform vec4 notches[${NOTCHES}];
vec3 shaped(vec3 p){p.y*=round_;vec2 at=p.xz;float r=length(at),a=atan(at.x,at.y);
 for(int i=0;i<${MARKS};i++){vec4 m=marks[i];vec2 d=(at-m.xy)/m.w;float q=length(d),o=(q-1.14)*5.,in_=max(0.,1.-q*q);p.y+=m.z*(.2*exp(-o*o)-in_*in_*(1.+.35*in_));}
 for(int i=0;i<${NOTCHES};i++){vec4 m=notches[i];float d=a-m.x;d=atan(sin(d),cos(d))/m.y;float k=exp(-d*d)*smoothstep(.28,1.,r);p.xz*=1.-m.z*k;p.y+=m.w*k*r;}
 p.y+=fold*p.x*p.x;return p;}
vec3 faces(vec3 p,vec3 n){const float e=.004;vec3 o=shaped(p),x=shaped(p+vec3(e,0.,0.))-o,y=shaped(p+vec3(0.,e,0.))-o,z=shaped(p+vec3(0.,0.,e))-o;
 return normalize(cross(y,z)*n.x+cross(z,x)*n.y+cross(x,y)*n.z);}`;

/**
 * The shield of the hero in the poem: electrum, gold and blue glass. Or a plain one of bronze, which a soldier carried.
 * It begins as a flat round plate, and blows make it what it is.
 */
export class Shield {
  readonly group = new T.Group();
  readonly #u;
  readonly #body: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #line: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;

  /** `far`: one that is seen only from further away, with fewer corners. */
  constructor(face: T.Texture, plain = false, far = false) {
    // A blow bends it where it is flat, so its rings stand everywhere.
    const g = far ? turned(PROFILE, 36, 10) : turned(PROFILE, 60, 26, 0.7);
    this.#u = {
      face: { value: face },
      plain: { value: Number(plain) },
      round_: { value: 1 },
      fold: { value: 0 },
      hot: { value: 0 },
      /** How much of the painting is there already: it comes out from the middle. */
      drawn: { value: 1 },
      tint: { value: new T.Vector3(...(plain ? TONES.bronze : TONES.electrum)) },
      notches: { value: Array.from({ length: NOTCHES }, () => new T.Vector4(0, 0.3, 0, 0)) },
      marks: { value: Array.from({ length: MARKS }, () => new T.Vector4(0, 0, 0, 0.2)) },
    };
    this.#body = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: `${SHAPE}varying vec2 at;varying vec3 p0,n0,right,up,eye;void main(){p0=position;n0=normal;at=p0.xz;
 right=(modelViewMatrix*vec4(1.,0.,0.,0.)).xyz;up=(modelViewMatrix*vec4(0.,1.,0.,0.)).xyz;vec4 v=modelViewMatrix*vec4(shaped(p0),1.);eye=v.xyz;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `uniform sampler2D face;uniform float plain,hot,drawn;uniform vec3 tint;${SHAPE}varying vec2 at;varying vec3 p0,n0,right,up,eye;${METAL}
 void main(){vec3 n=faces(p0,n0);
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
 /* A dent is shade on the side that the light comes from, light on the other, and one thin line where it goes in. */
 for(int i=0;i<${MARKS};i++){vec4 m=marks[i];vec2 q=(at-m.xy)/m.w;float e=length(q),on=clamp(m.z*16.,0.,1.),side=dot(q/max(e,.01),normalize(vec2(-.4,-1.)));
 c*=1.-on*.30*ease(1.02,.55,e)*ease(-.5,1.,side);c=mix(c,vec3(1.,.95,.78),on*.34*ease(.30,.0,abs(e-.80))*ease(.35,1.,-side));
 c=mix(c,${LINE},on*.55*ease(.034,.012,abs(e-1.))*ease(.25,.8,side));}
 for(int i=0;i<${NOTCHES};i++){vec4 m=notches[i];float d=atan(at.x,at.y)-m.x;d=atan(sin(d),cos(d))/m.y;c*=1.-min(1.,m.z*6.)*.22*exp(-d*d*2.2)*ease(.45,.95,r);}
 float l=dot(c,vec3(.3,.59,.11));c=mix(c,mix(vec3(1.,.3,.05),vec3(1.,.8,.4),hot)*mix(.24+1.15*l,1.,hot*hot),min(1.,hot*1.5));
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.#line = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: this.#u,
        vertexShader: `${SHAPE}void main(){vec4 v=modelViewMatrix*vec4(shaped(position),1.);vec2 n=(modelViewMatrix*vec4(faces(position,normal),0.)).xy;v.xy+=n/max(length(n),1e-4)*.006;v.z-=.004;gl_Position=projectionMatrix*v;}`,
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
  /** Its rim is pushed in: at which angle, how wide, how far towards the middle, and how far up. */
  notch(n: number, angle: number, wide: number, deep: number, up: number) {
    this.#u.notches.value[n]?.set(angle, wide, deep, up);
  }
  /** Soft metal folds too: how far its sides come up. */
  fold(much: number) {
    this.#u.fold.value = much;
  }
  whole() {
    for (const m of this.#u.marks.value) m.z = 0;
    for (const m of this.#u.notches.value) m.z = m.w = 0;
    this.fold(0);
  }
  dispose() {
    this.#body.geometry.dispose();
    this.#body.material.dispose();
    this.#line.material.dispose();
  }
}
