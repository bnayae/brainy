import * as T from "three";
import { f, unit, V } from "../light";
import type { PlaceScene } from "../scene";
import { kinds } from "./kinds";
import type { BodyData } from "./shapes";

/** How wide the widest ink is, in metres, and the most light that a point keeps (model/body/pack.mjs). */
const [WIDEST, MOST] = ["0.04", "2.5"];
const is = (...names: (typeof kinds)[number][]) =>
  `(${names.map((name) => `kind==${kinds.indexOf(name)}`).join("||")})`;

/** Each group says where it begins and how large it is, and the heart also how it beats. */
const VERTEX = `attribute vec4 spot,look,ink,tint;uniform vec3 low0,size0;uniform vec4 beat;varying vec3 vP,vN;varying vec4 vC;varying float vK,vT;
void main(){vec3 p=spot.xyz*size0+low0;p=beat.xyz+(p-beat.xyz)*(1.+beat.w*smoothstep(1.,.0,(p.y-beat.y)/5.));
mat4 m=modelMatrix;vec4 w=m*vec4(p,1.);vP=w.xyz;vC=tint;vK=look.w*127.;vT=ink.w*127.;`;

/**
 * The light of the hall. What comes from the sky, from the flames and back from the stones was worked out once and lies in
 * every point (model/body/hall.py). Only the sun itself is added here, where its shadow lets it. All of it is light and not
 * paint, so it is mixed as light, and at the end comes what film does with it.
 */
const light = (data: BodyData, dir: readonly number[]) => `
const vec3 SUN=vec3(2.25,1.26,.60);
/* In the two corners beside the end wall it never reaches: that wall is a sheet, and its shadow begins a hand behind it. */
float sunned(vec3 p,vec3 n,float k){if(k<=0.||(p.z<${f(data.window[2] + 0.3)}&&abs(p.x-${f(data.window[0])})>${f(data.window[3] + 1)}))return 0.;vec4 q=castM*vec4(p+n*.07,1.);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;
 vec2 e=vec2(dFdx(q.x),dFdy(q.y))*0.+vec2(.00042);float s=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)s+=seen(q.xy+vec2(i,j)*e,q.z-.0008);return s/9.;}
/* What a shining thing sees: dark stone, the evening over it, and the round window where the sun went down. */
vec3 around(vec3 p,vec3 r,float soft){vec3 c=mix(vec3(.05,.035,.035),vec3(.20,.13,.11),smoothstep(-.5,.2,r.y));c=mix(c,vec3(.46,.37,.66),smoothstep(.34-soft*.3,.5+soft*.3,r.y));
 float d=((${f(data.window[2])})-p.z)/min(r.z,-1e-3);vec2 at=p.xy+r.xy*d-${V([data.window[0], data.window[1]])};float far=length(at)/${f(data.window[3])};
 if(r.z<0.)c=mix(c,vec3(1.25,.72,.62),smoothstep(1.+soft*1.2,1.-soft,far));
 return c+vec3(2.6,1.5,.7)*smoothstep(.965-soft*.12,.995,dot(r,${V(unit(dir))}));}
vec3 film(vec3 x){return (x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);}
vec3 shown(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.10),0.)*.92;float m=max(max(c.r,max(c.g,c.b)),1e-5);c=mix(c*(film(vec3(m)).x/m),film(c),.5);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 linear(vec3 c){return pow(c,vec3(2.2));}`;

/**
 * What everything solid in the hall wears: one paint for all of it, and the ink around it. The stone takes the paintings of
 * the forge. Bone, flesh and bronze have their colour in their points.
 */
export function paints(place: PlaceScene, data: BodyData, tex: Record<string, T.Texture>) {
  const { dir } = data.sun;
  const own = place.painted(undefined);
  const head = own.fragmentShader
    .slice(0, own.fragmentShader.lastIndexOf("void main(){"))
    .replace("varying vec2 vU;varying float vS;", "varying vec3 vN;varying vec4 vC;varying float vK,vT;");
  const uniforms = {
    ...own.uniforms,
    blocks: { value: tex.blocks },
    slab: { value: tex.slab },
  };
  own.dispose();
  for (const t of [tex.blocks, tex.slab])
    if (t) [t.wrapS, t.wrapT] = [T.MirroredRepeatWrapping, T.MirroredRepeatWrapping];
  const fragment = `${head}uniform sampler2D blocks,slab;uniform vec2 bone;${light(data, dir)}
vec3 sheet(sampler2D s,vec3 n,vec2 size){vec3 a=abs(n),x=dFdx(vP),y=dFdy(vP);vec2 u,p,q;
 if(a.y>.6){u=vP.xz;p=x.xz;q=y.xz;size.y=size.x;}else if(a.x>a.z){u=vP.zy;p=x.zy;q=y.zy;}else{u=vP.xy;p=x.xy;q=y.xy;}
 if(size.x<3.)u+=floor((12.-vP.z)/6.6+.5)*vec2(.83,.57);return linear(textureGrad(s,u/size,p/size,q/size).rgb);}
void main(){if(vP.y<low)discard;if(asDepth>.5){gl_FragColor=split(gl_FragCoord.z);return;}
 int kind=int(vK+.5);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 V=normalize(cameraPosition-vP),R=reflect(-V,n),c=vC.rgb*vC.rgb*${MOST},own=vec3(0.);
 if(${is("flame")}){gl_FragColor=vec4(mist(vec3(1.,.86,.58),vP),1.);return;}
 float k=dot(n,${V(unit(dir))}),sun=sunned(vP,n,k)*smoothstep(0.,.22,k)*(.35+.65*k),edge=pow(1.-max(0.,dot(n,V)),4.);
 float brush=vn(vP.xy*2.3+vP.z*3.1)*.6+vn(vP.zy*7.+vP.x*5.)*.4;
 if(${is("blocks", "slab")}){bool big=${is("blocks")};vec3 t=big?sheet(blocks,n,vec2(10.6,5.)):sheet(slab,n,vec2(2.3,1.9));
  vec3 worn=mix(vec3(.66,.66,.72),vec3(1.06),smoothstep(.25,.62,vn(vP.xz*1.3+vP.y*.7)*.6+vn(vP.zy*3.7+vP.x)*.4));t*=worn*(.90+.2*brush)*1.12;
  c=t*(c+vec3(.82,.72,.60)*(big?1.:.95)*SUN*sun);}
 else{float most=max(c.r,max(c.g,c.b));vec3 hue=c/max(most,.02);
  if(${is("bone")}){c*=.88+.24*brush;float dot_=vn(vP.xy*34.+vP.z*21.);c*=1.-.16*smoothstep(.62,.8,dot_);c+=hue*.72*SUN*sun*(.8+.3*brush);c+=vec3(.9,.7,.5)*edge*.10;
   float me=step(.5,bone.x)*step(abs(vT-bone.x),.5);c=mix(c*(1.-.5*bone.y),vec3(1.5,.40,.03)*(.20+1.25*dot(c,vec3(.3,.6,.1))),me*bone.y);own=vec3(.30,.09,.01)*me*bone.y*edge;}
  else if(${is("muscle", "vessel")}){bool m=${is("muscle")};
   /* Strokes of a dry brush that run down and around it, as its fibres do, and a little fat in between. */
   vec2 q=vP.xy*.34+vP.z*.19;float w=vn(q)*.6+vn(q*2.1+5.)*.4,a=dot(vP,vec3(.86,-.42,.30)),b=dot(vP,vec3(.40,.90,.16));vec2 s=vec2(a*1.3+w*2.6,b*8.+w*9.);
   float f=vn(s)*.5+vn(s*vec2(1.7,2.3)+9.)*.32+vn(s*vec2(3.,4.9))*.18,thin=smoothstep(.16,.02,fwidth(b)*3.);f=mix(.5,f,.35+.65*thin);
   if(m){float round_=.5+.5*dot(n,normalize(vec3(-.42,.70,.58))),lay=.11+.62*most;c=mix(vec3(.62,.045,.030),vec3(1.,.16,.065),smoothstep(.30,.75,f))*lay*mix(.34,1.42,round_*round_);
    float fat=vn(s*vec2(.9,.5)+vec2(7.3,1.9))*.70+f*.30;c=mix(c,vec3(.95,.42,.13)*lay*mix(.4,1.25,round_)*mix(.8,1.3,f),smoothstep(.70,.82,fat)*.55);hue=c/max(c.r,.02);}
   else c*=mix(.82,1.16,f);
   c+=hue*(m?.40:.55)*SUN*sun*(.6+.8*f);vec3 N=normalize(n+(vec3(f,w,f)-.5)*.34);R=reflect(-V,N);c+=around(vP,R,.6)*(.018+.26*edge)*vC.a*1.5;
   c+=vec3(1.,.80,.60)*vC.a*.8*smoothstep(.955,.985,dot(R,normalize(vec3(-.42,.70,.58))));}
  else if(${is("brass")}){vec3 bare=mix(vec3(.42,.19,.07),vec3(.98,.58,.24),smoothstep(.25,.7,brush));bare=mix(bare,vec3(.12,.26,.21),smoothstep(.66,.8,vn(vP.xz*3.1+vP.y*2.3))*.45);float in_=clamp(most*3.2,.12,1.15);
   c=c*.75+bare*around(vP,normalize(R+(brush-.5)*.22),.42)*in_*(.85+edge*.8)+bare*SUN*sun*.55;}
  else if(${is("iron")})c=c*.9+vec3(.20,.17,.20)*around(vP,R,.6)*(.25+edge)+hue*.10*SUN*sun;
  else if(${is("wood")}){float plank=abs(fract(vP.x*2.6)-.5);c*=(.7+.6*vn(vec2(vP.x*19.,vP.y*1.4)))*mix(.35,1.,smoothstep(.5,.46,plank));}
  else if(${is("folds")}){c*=.9+.2*brush;c+=hue*.5*SUN*sun+around(vP,R,.6)*(.02+.16*edge);}
  else{c+=hue*.5*SUN*sun+around(vP,R,.4)*(.05+.3*edge)*(.4+vC.a);}}
 gl_FragColor=vec4(mist(shown(c+own),vP),1.);}`;
  const still = { value: new T.Vector4(0, 0, 0, 0) };
  const of = (g: T.BufferGeometry, beat: T.IUniform<T.Vector4> = still) => ({
    ...uniforms,
    low0: { value: g.userData.low },
    size0: { value: g.userData.size },
    beat,
  });
  return {
    /** `bone`: which of the five bones stands out in it, and how much. */
    solid: (g: T.BufferGeometry, bone: T.IUniform<T.Vector2>, beat?: T.IUniform<T.Vector4>) =>
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { ...of(g, beat), bone },
        vertexShader: `${VERTEX}vN=mat3(m)*look.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: fragment,
      }),
    /** The shape itself, a little larger and seen from behind. What has none falls out of the picture. */
    ink: (g: T.BufferGeometry, beat?: T.IUniform<T.Vector4>) =>
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: of(g, beat),
        vertexShader: `${VERTEX}vN=ink.xyz;w=viewMatrix*w;w.xyz+=mat3(viewMatrix)*normalize(mat3(m)*ink.xyz+1e-5)*spot.w*${WIDEST}*clamp(-w.z/4.5,.5,2.4);gl_Position=spot.w>0.?projectionMatrix*w:vec4(2.,2.,2.,1.);}`,
        fragmentShader: `${head}void main(){if(vP.y<low||asDepth>.5)discard;gl_FragColor=vec4(mist(vec3(.075,.050,.075),vP),1.);}`,
      }),
  };
}

/** The floor: the paving of the forge, the plate of bronze in it, and the light that lies on both. */
export function floors(
  { ground }: PlaceScene,
  data: BodyData,
  own: Record<"lightMap" | "bones" | "bone" | "litBone", T.IUniform>,
) {
  const { at, r } = data.square;
  const { dir, middle, wide } = data.sun;
  const { area } = data.floor;
  const m = ground.material;
  Object.assign(m.uniforms, own);
  const head = m.fragmentShader.slice(0, m.fragmentShader.lastIndexOf("void main(){"));
  m.fragmentShader = `${head}uniform sampler2D lightMap,bones;uniform float bone,litBone;${light(data, dir)}
/* It has no edge: each time over it is its own mirror. */
vec3 stones(vec2 q){return textureGrad(map,1.-abs(1.-mod(q,2.)),dFdx(q),dFdy(q)).rgb;}
void main(){if(asDepth>.5){gl_FragColor=split(gl_FragCoord.z);return;}vec2 u=vP.xz;
 if(u.x<${f(area[0])}||u.x>${f(area[1])}||u.y<${f(area[2])}||u.y>${f(area[3])}){gl_FragColor=vec4(.03,.02,.03,1.);return;}
 vec2 l=abs(u-${V([area[0], area[3]])})/${V([area[1] - area[0], area[3] - area[2]])};vec3 lay=texture2D(lightMap,l).rgb;lay=lay*lay*${MOST};
 vec2 q=(u-${V([middle[0] ?? 0, middle[2] ?? 0])})/${f(2 * wide)}+.5;float sun=texture2D(litMap,q).r*${f(unit(dir)[1] ?? 1)};
 float dust=vn(u*.5)*.5+vn(u*2.3)*.3+vn(u*9.)*.2;vec3 t=linear(stones(u/vec2(8.7,-6.54))),c=t*vec3(1.50,1.36,1.38)*(.78+.44*dust);
 vec3 V=normalize(cameraPosition-vP),R=reflect(-V,vec3(0.,1.,0.));float gray=dot(t,vec3(.3,.5,.2)),soft=.55,gloss=.05+.5*pow(1.-max(0.,V.y),4.);vec3 metal=vec3(0.);float me=0.,lit1=litBone;
 R=normalize(R+vec3(gray-.2,0.,dust-.5)*.16);
 vec2 cu=u-${V(at)};float cr=length(cu);
 if(cr<${f(r * 0.984)}){vec2 pu=cu/${f(2 * r)}+.5;vec3 p=texture2D(table,vec2(pu.x,1.-pu.y)).rgb;if(abs(bone)>.5)me=bone<0.||abs(texture2D(bones,pu).r*255.-bone)<.5?litBone*smoothstep(.10,.45,max(p.b,p.r)):0.;
  c=linear(stones(u/vec2(11.1,-8.3)+vec2(.3,.2)))*vec3(1.05,.88,.94)*(.72+.5*dust);
  c=mix(c,vec3(.50,.30,.15)*(.8+.4*dust),p.b*mix(.42,.86,me));c=mix(c,vec3(.36,.03,.025),p.g*.8);c*=1.-.45*lit1*(1.-me);
  float line=smoothstep(.22,.55,p.r);vec3 bare=mix(vec3(.46,.21,.08),vec3(.96,.55,.21),smoothstep(.25,.7,vn(u*1.1)*.6+vn(u*4.)*.4));bare=mix(bare,vec3(1.5,1.02,.5),me*.8);
  c=mix(c,bare*.55,line);metal=bare*line;soft=mix(soft,.38,line);gloss=mix(gloss,.0,line);}
 vec3 env=around(vP,R,soft);c=c*(lay+SUN*sun*.95)+env*(gloss*(.5+1.2*gray)+metal*.62)*(.35+.65*clamp(dot(lay,vec3(.8)),0.,1.));c+=me*vec3(.55,.28,.07)*.6;
 gl_FragColor=vec4(mist(shown(c),vP),1.);}`;
}
