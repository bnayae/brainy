import type { DaySun, Mood } from "./data";

/** Numbers as the graphics card writes them. */
export const f = (v: number) => (Number.isInteger(v) ? `${v}.` : `${v}`);
export const V = (a: readonly number[]) => `vec${a.length}(${a.map(f).join(",")})`;
export const unit = (a: readonly number[]) => {
  const l = Math.hypot(...a);
  return a.map((v) => v / l);
};

/**
 * The last word about a colour, as a drawing: ink where light and dark meet, a few strokes of a pencil in the shade, and
 * white paper far away.
 */
const INK = `float l=dot(c,vec3(.3,.59,.11)),e=smoothstep(.035,.16,fwidth(l)),k=.5+.5*sin((p.x*.7+p.y+p.z*.5)*26.);float s=smoothstep(.52,.18,l)*mix(.35,1.,k)*.5;return vec3(mix(1.-max(e*.8,s),1.,(1.-exp(-max(0.,d-12.)*.02))*.85));`;
/**
 * The light of a place. The paintings already hold it, so nothing here is lit again: only graded for the hour, with
 * the glow of the lamps, a little mist far away, and the sun.
 */
export const grade = (m: Mood & { sharp: number; inked?: boolean }) => `${m.power ? noPower(m.power) : ""}
vec3 grade(vec3 c,float s){float l=dot(c,vec3(.3,.59,.11)),w=smoothstep(.10,.34,c.r-c.b)*smoothstep(.42,.72,l);
 ${m.night ? `float own=smoothstep(.62,.86,max(c.r,max(c.g,c.b)))*smoothstep(.16,.42,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)));c*=mix(${V(m.night)},vec3(1.08),max(own,w));${m.white ? `c=mix(c,c*${V(m.white)},smoothstep(.46,.72,l));` : ""}` : ""}
 vec3 cool=pow(c,vec3(1.16))*${V(m.shade)}*mix(${V(m.dark)},vec3(1.),s);return ${m.power ? `dimmed(mix(cool,c*${V(m.warm)},w),c,s)` : `mix(cool,c*${V(m.warm)},w)`};}
vec3 lamps(vec3 c,vec3 p,vec3 n){${m.day ? "return c;" : ""}${m.round ? `vec2 o=p.xz-${V(m.round.slice(0, 2))};float q=length(o);vec3 k=vec3(o/max(q,.01)*length(n.xz),n.y);if(q<${f(m.round[2])}&&dot(n,k)>.96)n=k;` : ""}vec3 g=vec3(0.);for(int i=0;i<NL;i++){vec3 d=L[i]-p;float r=dot(d,d);g+=LC[i]*(.4+.6*max(0.,dot(n,d*inversesqrt(r))))/(1.+r*.20);}return c+(c*.9+.03)*g*1.5;}
vec3 mist(vec3 c,vec3 p){float d=distance(p,cameraPosition);${m.inked ? INK : `return mix(c,${V(m.mist)},(1.-exp(-max(0.,d-16.)*.0075))*${f(m.haze ?? 0.8)});`}}
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
${
  m.sun?.cast
    ? day(m.sun, m.sharp)
    : m.sun
      ? `// the last sun comes in over the roofs on one side, and climbs up the walls on the other
vec3 sunny(vec3 c,vec3 p,vec3 n){vec3 D=${V(m.sun.dir)};float t=(p.x-(${f(m.sun.wall)}))/${f(-m.sun.dir[0])};if(t<4.)return c;float h=p.y+t*D.y,z=p.z+t*D.z,H=17.;
${m.sun.roofs.map(([a, b, h]) => ` if(z>=${f(a)}&&z<${f(b)})H=${f(h)};`).join("\n")}
 float lit=smoothstep(-.05,.12,h-H)*smoothstep(.06,.24,dot(n,normalize(D)));return mix(c,c*${V(m.sun.colour)}+vec3(.05,.015,0.),lit);}`
      : "vec3 sunny(vec3 c,vec3 p,vec3 n){return c;}"
}`;
/**
 * Without power a lit window is dark glass, and everything lies in the light of the moon. What is `STEADY` holds no light of its own,
 * and only looks as if it did.
 */
const noPower = (from: readonly number[]) => `uniform float power;
// What is warm and gives no light, such as bricks: whoever paints them says so.
float solid=0.;
float reached(vec3 p){return smoothstep(0.,5.,power-length(p.xz-${V(from)})-.35*p.y);}
vec3 dimmed(vec3 lit,vec3 c,float s){float on=reached(vP),l=dot(c,vec3(.3,.59,.11)),w=0.,ink=mix(.42,1.,smoothstep(.05,.30,l));lit*=ink;if(on>=1.)return lit;
#ifndef STEADY
 w=smoothstep(.09,.22,c.r-c.b)*smoothstep(.02,.07,c.g-c.b)*smoothstep(.10,.24,l)*(1.-solid);
#endif
 c=mix(c,mix(vec3(.15,.20,.31)*(.45+.75*l),vec3(.52,.58,.70),smoothstep(.80,.96,l)*.8),w);l=dot(c,vec3(.3,.59,.11));
 return mix(mix(vec3(l),c,.72)*vec3(.60,.69,.98)*mix(.62,.92,s)*ink,lit,on);}`;
/** By day everything throws a real shadow. Nothing moves, so the shadows are worked out once, when the place opens. */
export const day = (s: DaySun, size: number) => `
uniform sampler2D shadeMap;uniform mat4 castM;uniform float asDepth;
float deep(vec4 v){return dot(v,vec4(1.,1./255.,1./65025.,1./16581375.));}
vec4 split(float d){vec4 v=fract(d*vec4(1.,255.,65025.,16581375.));return v-v.yzww*vec4(1./255.,1./255.,1./255.,0.);}
float seen(vec2 u,float z){vec2 t=u*${f(size)}-.5,i=floor(t),k=smoothstep(.2,.8,t-i);
#define AT(a,b) step(z,deep(texture2D(shadeMap,(i+vec2(a,b)+.5)/${f(size)})))
 return mix(mix(AT(0.,0.),AT(1.,0.),k.x),mix(AT(0.,1.),AT(1.,1.),k.x),k.y);}
vec3 sunny(vec3 c,vec3 p,vec3 n){float k=dot(n,${V(unit(s.dir))}),lit=0.;if(k>.0){vec4 q=castM*vec4(p+n*.09,1.);lit=q.x<0.||q.x>1.||q.y<0.||q.y>1.?1.:(seen(q.xy,q.z-.0007)+seen(q.xy+vec2(1.3,.6)/${f(size)},q.z-.0009)+seen(q.xy-vec2(.6,1.3)/${f(size)},q.z-.0009))/3.;}
 return mix(c*${V(s.shade)},c*${V(s.colour)},lit*smoothstep(.03,.20,k));}`;

/**
 * The ground lies nearer to the eye than anything else, and there one dot of its painting covers several of the screen and smears. So
 * every edge in it is pulled together again, and stone that comes near gets the fine marks that a painter puts there: specks, and short
 * strokes along one way. A phone that is asked to draw less does without.
 */
export const KEEN = `float magnified=0.;
float nearness(sampler2D s,vec2 x,vec2 y){vec2 dots=vec2(textureSize(s,0)),a=x*dots,b=y*dots;return plain>.5?0.:smoothstep(1.2,.5,sqrt(min(dot(a,a),dot(b,b))));}
vec2 pulled(sampler2D s,vec2 u,float near){vec2 e=1./vec2(textureSize(s,0));const vec3 W=vec3(.3,.59,.11);
float l=dot(textureLod(s,u,0.).rgb,W),r=dot(textureLod(s,u+e*vec2(.87,-.5),0.).rgb,W),m=dot(textureLod(s,u+e*vec2(-.87,-.5),0.).rgb,W),o=dot(textureLod(s,u+vec2(0.,e.y),0.).rgb,W);
vec2 g=vec2(.577*(r-m),.667*o-.333*(r+m));return u-e*g/(length(g)+.006)*clamp((r+m+o-3.*l)*18.,-1.,1.)*.85*near;}
vec4 keen(sampler2D s,vec2 u,vec2 x,vec2 y){float n=magnified=nearness(s,x,y);if(n>.02)u=pulled(s,u,n);return n>.98?textureLod(s,u,0.):textureGrad(s,u,x,y);}
vec4 keen(sampler2D s,vec2 u){vec4 t=texture2D(s,u);float n=magnified=nearness(s,dFdx(u),dFdy(u));return n>.02?mix(t,textureLod(s,pulled(s,u,n),0.),min(1.,n*1.6)):t;}
vec3 marked(vec3 c,vec2 u){float w=smoothstep(.02,.006,length(fwidth(u)))*magnified;if(w<.02)return c;float where=vn(u*2.3+17.),turn=hash(floor(u*.8)+3.)*6.3;
if(where>.5){vec2 h=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*u;return c*(1.-w*.05*smoothstep(.66,.82,vn(vec2(h.x*7.,h.y*95.)))*smoothstep(.5,.7,where));}
return c*(1.-w*.14*smoothstep(.86,.92,vn(u*67.))*smoothstep(.45,.3,where));}`;
/** The painting of a ground, read that way. A ground that knows by itself when to draw less also draws its own stones. */
export const keen = (paint: string) =>
  paint.includes("plain") ? paint : paint.replace(/texture(?:Grad|2D)[(]/g, "keen(");
