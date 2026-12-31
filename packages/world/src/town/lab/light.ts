import * as T from "three";
import type { Three } from "./data";

const f = (v: number) => (Number.isInteger(v) ? `${v}.` : `${v}`);
const NOISE = `float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}`;

/** A small round cloud with body, lit by the evening from above and by the pool from below. Each puff comes at its own time. */
const PUFFS: [x: number, y: number, z: number, r: number][] = [
  [0, 0, 0, 0.62],
  [-0.56, -0.1, 0.08, 0.44],
  [0.55, -0.08, 0.05, 0.47],
  [-0.24, 0.3, -0.05, 0.44],
  [0.28, 0.34, 0.02, 0.46],
  [-0.94, -0.2, 0, 0.27],
  [0.95, -0.19, 0, 0.29],
];
export const cloud = () => {
  const u = { grow: { value: 0 }, fed: { value: 0 }, time: { value: 0 } };
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: u,
      vertexShader:
        "varying vec2 q;void main(){q=position.xy*vec2(1.55,1.10);vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=q*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader: `varying vec2 q;uniform float grow,fed,time;${NOISE}
 void main(){vec2 p=q-vec2(0.,.04);float t=time*.10,w1=vn(p*3.1+vec2(t,-t*.6)),w2=vn(p*7.3-vec2(t*1.3,t)),w3=vn(p*15.+t);vec2 e=p+(vec2(w1,vn(p*3.1+9.-t))-.5)*.13+(vec2(w2,vn(p*7.3+4.))-.5)*.060;
 float far=0.,sum=0.;vec3 n=vec3(0.);
 ${PUFFS.map(([x, y, z, r], i) => `{float k=smoothstep(${f(i * 0.09)},${f(+(i * 0.09 + 0.45).toFixed(2))},grow),r=${f(r)}*(k*.92+.08*k*sin(time*.5+${f(i * 1.7)}));vec2 d=e-vec2(${f(x)},${f(y)})*(.45+.55*k);float g=1.-dot(d,d)/max(r*r,1e-4);if(g>-.9&&k>0.){float s=exp(3.4*g)*k;vec3 m=vec3(d/max(r,.01),sqrt(max(g,0.))+${f(0.12 + z)});n+=m*s;sum+=s;far=max(far,g+.0);}}`).join("\n ")}
 if(sum<=0.)discard;n=normalize(n/sum+vec3((w2-.5)*.55,(w3-.5)*.34+(w1-.5)*.3,.05));
 float a=smoothstep(-.02,.62,far+(w2-.5)*.30+(w3-.5)*.12);
 float sky=clamp(n.y*.62+.42,0.,1.),sun=clamp(dot(n,normalize(vec3(-.75,.12,.35))),0.,1.),low=clamp(-n.y*.9+.10,0.,1.);
 vec3 c=mix(vec3(.36,.34,.62),vec3(.86,.88,1.),sky*sky*(3.-2.*sky));c+=vec3(.52,.24,.20)*pow(sun,1.6)*.62+vec3(.05,.42,.48)*low*(.55+.8*fed);c+=vec3(.85,.93,1.)*(1.-a)*.16;c*=1.+.12*fed;
 a*=mix(.66,.90,smoothstep(.1,.8,far));gl_FragColor=vec4(c,1.)*a;}`,
    }),
  );
  m.renderOrder = 6;
  m.frustumCulled = false;
  return { m, u };
};

/** The water of the pool: dark and still, and full of light when somebody is near. */
export const surface = ({
  at: [x, y, z],
  r,
  mir,
  mv,
  low,
}: {
  at: Three;
  r: number;
  mir: T.IUniform;
  mv: T.IUniform;
  low: T.IUniform;
}) => {
  const u = {
      mir,
      mv,
      low,
      time: { value: 0 },
      wake: { value: 0 },
      rings: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -9, 0)) },
      lit: { value: new T.Vector3() },
    },
    m = new T.Mesh(
      new T.CircleGeometry(r, 64).rotateX(-Math.PI / 2).translate(x, y, z),
      new T.ShaderMaterial({
        uniforms: u,
        depthWrite: false,
        vertexShader:
          "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 p;uniform sampler2D mir;uniform mat4 mv;uniform float time,wake,low;uniform vec4 rings[4];uniform vec3 lit;${NOISE}
 float light(vec2 p,float t){float v=1.;for(int k=0;k<2;k++){vec2 e=p*(k==0?1.7:2.6)+vec2(t*.10,-t*.07)*(k==0?1.:-1.4);e+=.35*vec2(vn(e*1.3+t*.2),vn(e*1.3-t*.17+7.));vec2 i=floor(e),f=fract(e);float d=1.,d2=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h(i+g),h(i+g+31.));o=.5+.42*sin(t*.55+6.28*o);float r=length(g+o-f);if(r<d){d2=d;d=r;}else d2=min(d2,r);}v*=smoothstep(.30,.0,d2-d);}return v;}
 void main(){if(low>-1.)discard;vec2 w=p.xz-vec2(${f(x)},${f(z)});float r=length(w)/${f(r)},line=0.;vec2 bend=vec2(0.);
 for(int i=0;i<4;i++){float a=time-rings[i].z;if(a<0.||a>3.2)continue;vec2 e=w-rings[i].xy;float d=length(e),R=a*.52+.03,k=exp(-pow((d-R)*13.,2.))*exp(-a*1.15)*rings[i].w,k2=exp(-pow((d-R*.62)*15.,2.))*exp(-a*1.7)*.5*rings[i].w;bend+=normalize(e+1e-4)*(k+k2);line+=k+k2;}
 bend+=(vec2(vn(w*2.1+time*.35),vn(w*2.1-time*.3+9.))-.5)*.55;
 vec4 m=mv*vec4(p.x,0.,p.z,1.);vec3 up=texture2D(mir,m.xy/m.w+bend*.022).rgb;float f=pow(1.-max(0.,normalize(cameraPosition-p).y),2.4),deep=exp(-r*r*2.4);
 vec3 c=mix(vec3(.030,.085,.125),vec3(.045,.17,.21),deep);
 c+=vec3(.10,.62,.68)*wake*(.10+.44*deep)+vec3(.42,.95,.92)*pow(light(w,time),1.4)*(.05+wake*(.10+.22*deep));
 c=mix(c,up,clamp(.10+.72*f,0.,.72)*(1.-.42*wake));c+=vec3(.75,1.,1.)*line*.34;
 c*=mix(.52,1.,smoothstep(1.,.90,r));c+=vec3(.55,.85,.95)*smoothstep(.022,.0,abs(r-.985))*(.12+.22*wake);
 vec2 e=w-lit.xy;c+=vec3(.70,1.,.98)*lit.z*(exp(-dot(e,e)*7.)*.42+exp(-dot(e,e)*80.)*.5);
 gl_FragColor=vec4(c,1.);}`,
      }),
    );
  m.renderOrder = 1;
  return { m, u };
};

/** A flame: blue at its foot, and bright in the middle. */
export const flame = () => {
  const u = { on: { value: 0 }, time: { value: 0 } };
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: u,
      vertexShader:
        "varying vec2 q;void main(){q=position.xy;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=q*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader: `varying vec2 q;uniform float on,time;${NOISE}
 void main(){float y=(q.y+.42)/(.62*on+.02),s=(vn(vec2(time*2.6,q.y*2.+time*1.7))-.5)*.10*max(y,0.);float w=.150*sqrt(max(0.,y+.10))*pow(max(0.,1.-y),.78)*2.1,x=abs(q.x-s*.7);
 float a=smoothstep(w,w*.55,x)*step(-.1,y)*step(y,1.),core=smoothstep(w*.62,.0,x)*smoothstep(1.,.35,y);vec3 c=mix(vec3(1.,.45,.10),vec3(1.,.86,.46),core)*a;c=mix(c,vec3(.18,.35,1.)*a,smoothstep(.22,.0,y)*.8);
 c+=vec3(1.,.55,.22)*exp(-dot(q-vec2(0.,-.1),q-vec2(0.,-.1))*5.)*.40*on*(.92+.08*sin(time*9.))*smoothstep(1.,.6,length(q));gl_FragColor=vec4(c*min(1.,on*1.6),1.);}`,
    }),
  );
  m.renderOrder = 5;
  m.frustumCulled = false;
  return { m, u };
};
