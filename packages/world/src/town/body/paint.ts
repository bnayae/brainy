import * as T from "three";
import type { PlaceScene } from "../scene";
import { kinds } from "./kinds";

/** How wide the widest ink is, in metres (model/body/pack.mjs). */
const WIDEST = "0.04";
const is = (name: (typeof kinds)[number]) => `kind==${kinds.indexOf(name)}`;

/** Each group says where it begins and how large it is, and the heart also how it beats. */
const VERTEX = `attribute vec4 spot,look,ink,tint;uniform vec3 low0,size0;uniform vec4 beat;varying vec3 vP,vN;varying vec4 vC;varying float vK;
void main(){vec3 p=spot.xyz*size0+low0;p=beat.xyz+(p-beat.xyz)*(1.+beat.w*smoothstep(.8,.0,(p.y-beat.y)/6.));
mat4 m=modelMatrix;
#ifdef USE_INSTANCING
m=modelMatrix*instanceMatrix;
#endif
vec4 w=m*vec4(p,1.);vP=w.xyz;vC=tint;vK=look.w*127.;`;

/**
 * What everything solid in the street wears: one paint for all of it, in two tones with a soft brush, and the ink around
 * it. The hour, the sun with its shadows and the mist are those of the place.
 */
export function paints(place: PlaceScene) {
  const own = place.painted(undefined);
  const head = own.fragmentShader
    .slice(0, own.fragmentShader.lastIndexOf("void main(){"))
    .replace("varying vec2 vU;varying float vS;", "varying vec3 vN;varying vec4 vC;varying float vK;");
  const { uniforms } = own;
  own.dispose();
  const fragment = `${head}
vec3 wall(vec3 p,vec3 n,vec3 tint){vec2 q=abs(n.y)>.6?p.xz:abs(n.x)>abs(n.z)?p.zy:p.xy;q/=vec2(.8,.4);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),e=(.5-abs(fract(q)-.5))*vec2(.8,.4);float h=hash(i+3.),f=max(fwidth(q.x),fwidth(q.y)),j=mix(smoothstep(.006,.014,min(e.x,e.y)),.94,smoothstep(.2,.7,f));
 vec3 c=mix(vec3(.90,.83,.71),vec3(.96,.92,.83),h)*(.95+.1*vn(q*vec2(2.,5.)));c*=1.-.14*smoothstep(.07,.0,fract(q.y)*.4)*(1.-smoothstep(.2,.7,f));return mix(vec3(.70,.63,.56),c,j)*tint;}
void main(){if(vP.y<low)discard;if(asDepth>.5){gl_FragColor=split(gl_FragCoord.z);return;}
 int kind=int(vK+.5);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 V=normalize(cameraPosition-vP),c=vC.rgb,own=vec3(0.),tint=c;float shine=vC.a;
 if(${is("stone")})c=wall(vP,n,tint);
 float brush=vn(vP.xy*2.3+vP.z*3.1)*.6+vn(vP.zy*7.+vP.x*5.)*.4;c*=.88+.24*brush;
 vec3 K=normalize(vec3(-.62,.62,.34));float d=dot(n,K)+(brush-.5)*.34,lit=smoothstep(-.02,.10,d);c*=mix(vec3(.90,.87,.94),vec3(1.),lit)*(1.+.16*smoothstep(.52,.62,d));vec3 R=reflect(-V,n);
 if(${is("brass")}){float band=smoothstep(.55,.95,R.y*.5+.5+(brush-.5)*.3),under=smoothstep(.15,-.25,R.y),hot=smoothstep(.86,.93,dot(R,K)+(brush-.5)*.06);c=mix(c,c*(.55+.9*band+.5*under),.7)+tint*hot*.63+vec3(1.,.8,.55)*pow(1.-max(0.,dot(n,V)),3.)*.24;}
 c+=vec3(1.,.92,.82)*smoothstep(.93,.965,dot(R,K)+(brush-.5)*.04)*shine;
 if(${is("window")})c*=.72+.5*smoothstep(-.2,.9,sin((vP.x+vP.z)*1.6+vP.y*1.1));
 else if(${is("lit")})own+=vec3(.42,.26,.08);
 else if(${is("tiles")}){vec2 t=fract(vP.xz*1.25);c*=mix(.80,1.,smoothstep(.0,.06,min(min(t.x,1.-t.x),min(t.y,1.-t.y))))*(.9+.2*vn(vP.xz*2.));}
 else if(${is("greenhouse")}){vec3 g=abs(fract(vP*1.3)-.5);c=mix(c*(.7+.5*vn(vP.xy+vP.z)),vec3(.95,.92,.84),smoothstep(.455,.47,max(g.x,max(g.y,g.z))));}
 else if(${is("panel")}){vec2 t=fract(vP.xz*3.);c=mix(c,vec3(.75,.82,.9),step(.92,max(t.x,t.y))*.6);}
 else if(${is("grass")}){vec3 g=mix(vec3(.25,.44,.19),vec3(.46,.62,.27),vn(vP.xz*1.1)*.5+vn(vP.xz*6.)*.35);g*=.86+.3*vn(vP.xz*vec2(24.,17.));vec2 i=floor(vP.xz*3.6);float l=step(.90,hash(i))*smoothstep(.45,.2,length(fract(vP.xz*3.6)-.5))*smoothstep(.45,.6,vn(vP.xz*.7));c=mix(g,mix(vec3(.96,.55,.47),vec3(.99,.94,.82),step(.5,hash(i+5.))),l)*(.78+.06*vP.y);}
 else if(${is("bone")})own+=c*vec3(.34,.24,.10);
 else if(${is("brain")})own+=c*vec3(.12,.07,.04);
 else if(${is("strip")})own+=c*vec3(.34,.24,.07);
 else if(${is("lamp")})own+=vec3(.26,.19,.06);
 else if(${is("glow")})own+=c*.3;
 else if(${is("muscle")}||${is("vessel")}){bool m=${is("muscle")};vec2 q=vP.xy*.42+vP.z*.23;float w=vn(q)*.5+vn(q*2.03)*.3+vn(q*4.1)*.2,a=dot(vP,vec3(.48,.55,.15)),b=dot(vP,vec3(-.51,.45,.27));vec2 s=vec2(a*.9+w*1.6,b*5.5+w*3.);float f=vn(s)*.5+vn(s*2.03)*.3+vn(s*4.1)*.2;vec2 o=vP.yz*2.+w;float g=vn(o)*.6+vn(o*2.03)*.4;
  c*=m?mix(.60,1.22,f):mix(.78,1.10,f);c=mix(c,c*vec3(.72,.60,.78),smoothstep(.55,.25,g)*.55);if(m){vec2 e=vP.xy*.62+7.;c=mix(c,vec3(.90,.66,.40),smoothstep(.56,.72,vn(e)*.5+vn(e*2.03)*.3+vn(e*4.1)*.2)*.42);}}
 c=${is("lit")}?c*.94:sunny(lamps(grade(c,1.),vP,n),vP,n);float hi=max(c.r,max(c.g,c.b));c*=mix(1.,(.72+.24*(1.-exp(-(hi-.72)*2.2)))/max(hi,1e-3),step(.72,hi));
 gl_FragColor=vec4(mist(c+own,vP),1.);}`;
  const still = { value: new T.Vector4(0, 0, 0, 0) };
  const of = (g: T.BufferGeometry, beat: T.IUniform<T.Vector4> = still) => ({
    ...uniforms,
    low0: { value: g.userData.low },
    size0: { value: g.userData.size },
    beat,
  });
  return {
    solid: (g: T.BufferGeometry, beat?: T.IUniform<T.Vector4>) =>
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: of(g, beat),
        vertexShader: `${VERTEX}vN=mat3(m)*look.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: fragment,
      }),
    /** The shape itself, a little larger and seen from behind. What has none falls out of the picture. */
    ink: (g: T.BufferGeometry, beat?: T.IUniform<T.Vector4>) =>
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: of(g, beat),
        vertexShader: `${VERTEX}vN=ink.xyz;w=viewMatrix*w;w.xyz+=mat3(viewMatrix)*normalize(mat3(m)*ink.xyz+1e-5)*spot.w*${WIDEST}*clamp(-w.z/4.5,.5,3.);gl_Position=spot.w>0.?projectionMatrix*w:vec4(2.,2.,2.,1.);}`,
        fragmentShader: `${head}void main(){if(vP.y<low||asDepth>.5)discard;gl_FragColor=vec4(.071,.055,.110,1.);}`,
      }),
  };
}
