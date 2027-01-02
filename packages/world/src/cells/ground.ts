import { CircleGeometry, Mesh, ShaderMaterial, type Texture, Vector4 } from "three";
import type { Evening } from "./folk";

/** How high the sky goes in its painting, in degrees, and how far down. */
const [TOP, LOW] = [62, -4];
/** The sky in a direction: its painting reaches from one side to the other, and behind one it is there again in a mirror. */
export const SKY = `uniform sampler2D sky;vec3 heaven(vec3 d){float a=atan(d.x,-d.z)*57.29578,e=asin(clamp(d.y,-1.,1.))*57.29578;a=abs(a)>90.?sign(a)*(180.-abs(a)):a;return texture2D(sky,vec2(a/180.+.5,clamp((e+${(-LOW).toFixed(1)})/${(TOP - LOW).toFixed(1)},.002,.998))).rgb;}`;

const VERT = `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
/**
 * The paving: flat cells beside each other, each with its nucleus. Everything is worked out from the place on the ground, so
 * it is as sharp from near as from afar. Where one line of the pen would be thinner than a dot of the screen, it fades.
 */
const FRAG = `precision highp float;varying vec3 vW;uniform vec3 mist;uniform float haze,time;uniform vec4 feet[FEET],pools[POOLS];${SKY}
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec2 seed(vec2 g){return g+vec2(mod(g.y,2.)*.5,0.)+(h2(g)-.5)*vec2(.46,.40);}
void stones(vec2 p,out vec2 id,out vec2 c,out float e){vec2 i=floor(p);float b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y),s=seed(g);float d=dot(s-p,s-p);if(d<b){b=d;id=g;c=s;}}
float sum=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=id+vec2(x,y);if(x==0&&y==0)continue;vec2 s=seed(g);sum+=exp(-34.*dot((c+s)*.5-p,normalize(s-c)));}e=-log(sum)/34.;}
void main(){vec2 p=vW.xz;float far=length(cameraPosition-vW),px=max(length(dFdx(p)),length(dFdy(p))),k=1./.74;
vec2 q=p*k*vec2(.92,1.28)+(vec2(vn(p*1.3),vn(p*1.3+7.))-.5)*.16;vec2 id,c;float e;stones(q,id,c,e);e/=k;vec2 o=(q-c)/k;
float r=h1(id+3.),n=vn(p*3.1)*.6+vn(p*9.)*.4,m=vn(p*vec2(2.,7.)+id*3.);
vec3 a=mix(vec3(.640,.370,.345),vec3(.735,.450,.392),r);a=mix(a,vec3(.59,.345,.36),smoothstep(.55,.75,n)*.4);
// It is round at its edge: light on the side of the sun, and dark on the other.
vec2 g=-normalize(o+1e-4);float s=dot(g,normalize(vec2(.75,-.65))),rim=smoothstep(.085,.065,e+(m-.5)*.05);
a=mix(a,vec3(.90,.62,.46),rim*smoothstep(.2,.5,s)*.62);a=mix(a,vec3(.47,.25,.285),rim*smoothstep(.0,.35,-s)*.6);
a=mix(a,vec3(.95,.72,.45),step(.38,r)*smoothstep(.56,.66,m)*smoothstep(.09,.18,e)*smoothstep(.16,-.2,o.y+o.x*.3)*.62);
// The nucleus
vec2 w=(o-(h2(id+9.)-.5)*.12)/vec2(.112,.068);float u=length(w);a=mix(a,vec3(.525,.255,.285),smoothstep(1.06,.98,u)*.85);a=mix(a,vec3(.64,.34,.33),smoothstep(.8,.2,u+w.y*.4)*.7);
float fine=smoothstep(.05,.012,px);a=mix(a,vec3(.30,.13,.18),smoothstep(.16,.07,abs(u-1.))*.75*fine);
// cracks, and dots
float t=abs(vn(p*2.3+40.)-.5);a=mix(a,vec3(.36,.17,.21),smoothstep(.012,.004,t)*step(.66,h1(id+5.))*smoothstep(.05,.1,e)*fine*.8);
a=mix(a,vec3(.47,.24,.27),smoothstep(.86,.89,vn(p*17.))*.4*fine);
float pen=.0125*(.75+.5*vn(p*5.)),wide=max(px*.75,.004);a=mix(a,vec3(.36,.19,.22),smoothstep(-.004,-.02,e));a=mix(a,vec3(.20,.09,.13),smoothstep(pen+wide,pen-wide,abs(e-.006))*min(1.,pen*2.4/px));
// What stands on it
float dark=0.;for(int i=0;i<FEET;i++){vec4 f=feet[i];if(f.w<=0.)continue;vec2 d=p-f.xy;float v=length(vec2(d.x*.9+d.y*.35,d.y*.9-d.x*.35)/vec2(f.z,f.z*.62));dark=max(dark,f.w*smoothstep(1.,.72,v+(n-.5)*.16));}
a=mix(a,a*vec3(.46,.38,.56),dark);
// Puddles: the sky lies in them, and the lit windows, drawn out towards one.
for(int i=0;i<POOLS;i++){vec4 f=pools[i];vec2 d=(p-f.xy)/f.zw;float v=length(d)+(vn(p*1.15+float(i)*9.)-.5)*.62+(vn(p*3.4)-.5)*.13,y=(1.-v)*min(f.z,f.w);if(y<-.09)continue;
float lip=max(px,.006);vec3 x=normalize(vW-cameraPosition);x.y=-x.y;float calm=smoothstep(20.,9.,far),ripple=(vn(vec2(p.x*1.6,p.y*9.+time*.35))-.5)*calm;x=normalize(x+vec3(ripple*.05,0.,ripple*.12));
vec3 z=heaven(x);z=mix(z,vec3(.43,.55,.64),.66);float l=(x.x<0.?(-5.6-vW.x)/min(x.x,-.02):(5.4-vW.x)/max(x.x,.02)),hi=x.y*l,al=vW.z+x.z*l;
if(hi<8.8&&hi>0.&&l<60.){vec3 wall=x.x<0.?vec3(.62,.38,.42):vec3(.66,.44,.40);vec2 b=vec2(al/1.84,hi/1.8);vec2 bi=floor(b),bf=fract(b)-.5;wall*=.82+.3*h1(bi);if(x.x<0.)wall=mix(wall,vec3(1.,.78,.36),smoothstep(.34,.20,abs(bf.x)+ripple*.2)*smoothstep(.46,.30,abs(bf.y))*step(.5,h1(bi+2.))*calm);z=mix(z,wall,.55);}
float white=smoothstep(.72,.80,vn(vec2(p.x*1.1+4.,p.y*6.5-time*.12)))*smoothstep(.05,.3,y);z=mix(z,vec3(.86,.88,.94),white*.75);z=mix(z,vec3(.22,.20,.32),smoothstep(.13,.03,y)*.55);
z=mix(z,z*vec3(.5,.45,.6),dark*.8);a=mix(a,z,smoothstep(-lip,lip,y));a=mix(a,vec3(.15,.07,.12),smoothstep(.016+lip,.016-lip,abs(y))*min(1.,.04/px));a=mix(a,vec3(.93,.80,.74),smoothstep(.012+lip,.012-lip,abs(y-.045))*.55*fine);}
a=mix(a,mist,1.-exp(-far*.01*haze));gl_FragColor=vec4(a,1.);}`;

/** The ground. `pools`: x, z, and how far each puddle goes to the side and ahead. `feet`: x, z, how wide, and how dark. */
export function ground(sky: Texture, air: Evening, pools: readonly Vector4[], feet = 8) {
  const shadows = Array.from({ length: feet }, () => new Vector4());
  const time = { value: 0 };
  const m = new ShaderMaterial({
    defines: { FEET: feet, POOLS: pools.length },
    uniforms: { mist: air.mist, haze: air.haze, sky: { value: sky }, pools: { value: pools }, feet: { value: shadows }, time },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
  const g = new CircleGeometry(130, 48).rotateX(-Math.PI / 2);
  const mesh = new Mesh(g, m);
  return {
    mesh,
    shadows,
    time,
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}
