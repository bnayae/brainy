import * as T from "three";

/** What both parts of it share: soft lumps that move slowly, the glass it comes from, and a light that falls on it. */
const SHAPE = `uniform float k,spill,time,seed;varying vec3 vN,vE;varying vec2 vC;varying float vA;
float lump(vec3 p){p+=seed*7.;float t=time*.55;return sin(p.x*9.+t)*sin(p.y*8.-t*1.3)*sin(p.z*9.-t*.7)+.5*sin(p.x*19.-t)*sin(p.y*17.+t)*sin(p.z*18.+t);}
/* The glass that it stands in, one high from its foot to its lip. */
float glass(float y){return y<.37?mix(.46,.3,clamp((y-.2)/.17,0.,1.)):y<.72?mix(.3,.138,(y-.37)/.35):mix(.138,.175,smoothstep(.9,.98,y));}`;
/** It rises in the neck, comes out of it and swells. */
const COLUMN = `vec3 at(vec2 u){float a=u.x*6.28318,up=smoothstep(0.,.2,k),top=mix(.5,.98,up)+.84*smoothstep(.14,1.,k);
 float y=mix(.44,top,u.y),free=smoothstep(.93,1.02,y),wide=smoothstep(.0,.4,top-.95),r=mix(glass(min(y,.93))*.9,mix(.15,1.,wide)*(.3+.06*smoothstep(1.,1.35,y)-.06*smoothstep(1.35,1.9,y)),free);
 r*=sqrt(max(0.,1.-pow(u.y,4.5)));vec3 p=vec3(cos(a)*r,y,sin(a)*r);
 float n=lump(p*vec3(.95,.75,.95))*free*wide*(1.-smoothstep(.72,1.,u.y)*.85);p+=vec3(cos(a),.45*u.y,sin(a))*n*.075;p.x+=free*wide*.06*sin(y*4.+seed*3.+time*.25);return p;}
vec2 cell(vec2 u,vec3 p){return vec2(u.x*1.8,p.y-k*1.1);}float ends(vec2 u){return 1.;}`;
/** It runs down outside in tongues, each as long as it likes, over the plate, and lies round the foot. */
const TONGUES = `float far(float a){return spill*(1.1+.62*(.5+.5*sin(a*3.+seed*2.)*sin(a*2.+1.+seed)));}
vec3 at(vec2 u){float a=u.x*6.28318,l=u.y*far(a),lies=smoothstep(.9,1.04,l),r=mix(glass(max(.98-l,.02)),.47+(l-.98)*.78,lies),y=mix(max(.98-l,.03),.05-.16*smoothstep(.62,.74,r),lies);
 float thick=(.1+.04*sin(a*5.+seed))*sqrt(max(0.,1.-pow(u.y,4.)))*smoothstep(0.,.25,spill);vec3 p=vec3(cos(a)*r,y,sin(a)*r*mix(1.,.74,smoothstep(.5,.9,r)));
 float n=1.+.42*lump(p*1.1);p+=vec3(cos(a)*mix(1.,.5,lies),mix(.25,1.,lies),sin(a)*mix(1.,.5,lies))*thick*n;return p;}
vec2 cell(vec2 u,vec3 p){float l=u.y*far(u.x*6.28318);return vec2(u.x*mix(2.5,4.,smoothstep(.9,1.05,l)),l*1.25-spill*.9);}float ends(vec2 u){return smoothstep(1.,.985,u.y);}`;
const MAIN = `void main(){vec2 u=uv;float e=.012;vec3 p=at(u),q=at(u+vec2(e,0.))-p,w=at(vec2(u.x,min(u.y+e,1.)))-at(vec2(u.x,min(u.y+e,1.)-e));
 vec3 n=cross(w,q);n=length(n)<1e-7?vec3(0.,1.,0.):normalize(n);vec4 b=modelMatrix*vec4(p,1.);vN=mat3(modelMatrix)*n;vE=cameraPosition-b.xyz;vC=cell(u,p);vA=ends(u);gl_Position=projectionMatrix*viewMatrix*b;}`;
/**
 * Many small bubbles beside each other: round ones, and smaller ones wherever there is room between them. Each is a little
 * dome with its own light. Where the foam turns away only its bubbles are left, so its edge is round and light.
 */
const LOOK = `uniform float fade;varying vec3 vN,vE;varying vec2 vC;varying float vA;
vec2 hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
/* xy: from the middle of the bubble that one is in, in its own size. z: how much one is in it. */
vec3 bubble(vec2 p,float px){vec2 i=floor(p),f=fract(p);float a=9.;vec2 m=vec2(0.);float w=.4;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),h=hash(i+g),o=g+.5+.5*(h-.5)-f;float r=.34+.24*h.y*h.y,d=length(o)/r;if(d<a){a=d;m=-o/r;w=r;}}return vec3(m,smoothstep(1.,1.-px/w,a));}
void main(){vec3 n=normalize(vN),e=normalize(vE);if(dot(n,e)<0.)n=-n;float turn=dot(n,e);
 vec2 C=vC*10.5;float px=min(1.,1.6*length(fwidth(C))*.7);vec3 A=bubble(C,px),B=bubble(C*1.9+7.,min(1.,px*1.9)),D=bubble(C*3.4+3.,min(1.,px*3.4));
 vec3 l=normalize(vec3(-.45,.6,.62));vec3 q=mix(vec3(D.xy,D.z*.4),vec3(B.xy,B.z*.7),step(.3,B.z));q=mix(q,A,step(.3,A.z));
 float z=sqrt(max(.04,1.-dot(q.xy,q.xy))),dome=dot(normalize(vec3(q.xy,z)),l),rim=smoothstep(.72,1.,length(q.xy)),glint=smoothstep(.27,.13,length(q.xy-vec2(-.34,.42)))*q.z;
 float s=dot(n,normalize(vec3(.3,.8,.5)));
 float soft=clamp(smoothstep(-.55,.9,s)*.86+(dome-.62)*.34*q.z-.1*(1.-max(A.z,B.z)),0.,1.);
 vec3 c=mix(vec3(.47,.4,.68),vec3(.83,.76,.91),smoothstep(0.,.45,soft));c=mix(c,vec3(1.,.985,.97),smoothstep(.4,.85,soft));
 c*=1.-.1*smoothstep(.75,1.,n.y);c=mix(c,vec3(.62,.54,.8),rim*.24*q.z);c=mix(c,vec3(1.),glint*.85);c+=vec3(.2,.09,.0)*pow(1.-turn,3.);
 float solid=smoothstep(.2,.36,turn),edge=max(A.z*step(.02,A.z),B.z)*smoothstep(.1,.2,turn);float all=max(solid,edge);if(all<.03)discard;gl_FragColor=vec4(c,all*vA*fade);}`;

/** Foam that rises out of a glass, swells, and runs down its side. It is as if it were one soft thing made of small bubbles. */
export class Foam {
  readonly mesh = new T.Group();
  readonly #u = {
    k: { value: 0 },
    spill: { value: 0 },
    time: { value: 0 },
    seed: { value: 0 },
    fade: { value: 1 },
  };
  readonly #own: { dispose(): void }[] = [];
  #k = 0;
  /** How much of it there should be, and how much comes in a second. */
  goal = 0;
  speed = 0.5;

  constructor(seed: number, light: boolean) {
    this.#u.seed.value = seed;
    const round = light ? 30 : 44;
    for (const [at, high, order] of [
      // What stands in the neck lies behind the glass, and what runs down before it.
      [COLUMN, 26, 7],
      [TONGUES, 20, 10],
    ] as const) {
      const shape = new T.PlaneGeometry(1, 1, round, light ? high - 6 : high);
      const paint = new T.ShaderMaterial({
        uniforms: this.#u,
        transparent: true,
        // Through a fold one sees more foam, and never what is behind all of it.
        side: T.DoubleSide,
        vertexShader: SHAPE + at + MAIN,
        fragmentShader: LOOK,
      });
      const m = new T.Mesh(shape, paint);
      m.frustumCulled = false;
      m.renderOrder = order;
      this.#own.push(shape, paint);
      this.mesh.add(m);
    }
    this.#lay();
  }
  get k() {
    return this.#k;
  }
  /** It is as if it had never been. */
  clear() {
    this.#k = this.goal = this.#u.spill.value = 0;
    this.#lay();
  }
  step(dt: number, calm: boolean) {
    if (!calm) this.#u.time.value += dt;
    const by = calm ? 9 : this.speed * dt;
    this.#k =
      this.goal > this.#k ? Math.min(this.goal, this.#k + by) : Math.max(this.goal, this.#k - by * 1.6);
    this.#lay();
  }
  #lay() {
    const { k, spill, fade } = this.#u;
    k.value = this.#k;
    // What ran down doesn't run up again. It gets thin where it lies.
    spill.value = Math.max(this.#k > 0 ? spill.value : 0, Math.max(0, (this.#k - 0.42) / 0.58));
    fade.value = this.goal < this.#k ? Math.min(1, this.#k * 2.2) : 1;
    this.mesh.visible = this.#k > 0;
    const tongues = this.mesh.children[1];
    if (tongues) tongues.visible = spill.value > 0.01;
  }
  dispose() {
    for (const o of this.#own) o.dispose();
  }
}
