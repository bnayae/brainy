export const N = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}float n1(float x,float s){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h2(vec2(i,s)),h2(vec2(i+1.,s)),f);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}`;
const H =
  N +
  `varying vec4 vC,vA;varying vec3 vO,vN,vW;uniform vec3 eyeDir;uniform sampler2D tx;varying vec4 vT;varying float vK;vec3 paint(){return mix(texture2D(tx,vT.zw).rgb,texture2D(tx,vT.xy).rgb,vK);}`;
export const FS = {
  skin: `${H}uniform float useT;void main(){gl_FragColor=vec4(mix(vC.rgb,paint(),useT),1.);}`,
  ink:
    H +
    `void main(){float x=abs(vA.x*2.-1.);float w=fwidth(vA.x)*2.;float al=1.-smoothstep(1.-w*1.5,1.,x);gl_FragColor=vec4(vC.rgb,vC.a*mix(1.,al,step(.001,x)));}`,
  hair:
    H +
    `uniform vec3 hi0,hi1;uniform float shine;void main(){vec3 n=normalize(vN);vec3 c=paint()*vC.rgb;if(vA.w<-1.5){float x=vA.x*3.+vA.z*50.;float z=(n1(x*3.1,1.)-.5)*.022+(n1(x*9.,2.)-.5)*.016;c=texture2D(tx,vT.xy+vec2(0.,z),2.6).rgb*vC.rgb;float s=n1(x*4.3,4.),l=smoothstep(.05,.3,vA.y)*smoothstep(1.02,.7,vA.y)*.5+.5;c*=1.-.10*smoothstep(.62,.95,s)*l;c*=1.+.05*smoothstep(.6,.95,n1(x*7.7,7.))*l;float e=max(smoothstep(.12,0.,vA.x),smoothstep(.88,1.,vA.x))*smoothstep(.3,.8,vA.y);c*=1.-.13*e;}if(gl_FrontFacing){bool ft=vA.w>-1.5;float x=(ft?vA.x*9.:vA.x*7.)+vA.z*61.,fw=fwidth(x),f1=n1(x*2.3,1.+floor(vA.z*37.)),f2=n1(x*6.1,8.),f3=n1(x*13.,3.),al=smoothstep(.0,.25,vA.y);float k1=smoothstep(.5,.16,fw*2.3),k2=smoothstep(.5,.16,fw*6.1),k3=smoothstep(.5,.16,fw*13.);
 c*=1.-(.075*smoothstep(.70,.86,f1)*k1+.045*smoothstep(.66,.84,f2)*k2+.05*smoothstep(.6,.9,f3)*k3)*al;c*=1.+(.05*smoothstep(.72,.9,1.-f1)*k1+.06*smoothstep(.70,.88,1.-f2)*k2)*al;
 if(ft){float ed=smoothstep(.66,.70+fw*.02,vA.x+(f1-.5)*.30*k1)*smoothstep(.18,.55,vA.y);c*=mix(vec3(1.),vec3(.835,.815,.885),ed*.75*shine);float e2=smoothstep(.20,.16,vA.x+(f1-.5)*.16*k1)*smoothstep(.35,.7,vA.y);c=mix(c,min(c*1.10,vec3(1.)),e2*.7*shine);}
 vec3 v=normalize(cameraPosition-vW);float hd=dot(n,normalize(v+vec3(0.,1.15,0.)))+(f1-.5)*.07*k1+(f2-.5)*.04*k2;float sp=smoothstep(.915,.945,hd)*smoothstep(.995,.965,hd);c+=(vec3(1.)-c)*sp*.17*(.45+.55*smoothstep(.35,.7,mix(.5,f2,k2)))*shine;}
 if(!gl_FrontFacing&&(vA.w>-.5||vA.w<-1.5)){float q=atan(vO.x,vO.z+.02),hy=smoothstep(1.52,1.36,vO.y+.25*vO.x),s1=n1(q*26.,3.),s2=n1(q*70.,5.);vec3 k=mix(hi0,hi1,hy)*(.93+.09*s1+.05*s2);k*=1.-.13*smoothstep(.66,.80,n1(q*19.,9.));c=mix(c,k,.9);}c=mix(c,mix(hi0,hi1,.4),max(0.,vA.w)*.55);gl_FragColor=vec4(c,1.);}`,
  eye:
    H +
    `uniform float time;uniform vec4 pu;uniform vec4 hi;uniform float hr;uniform vec4 hs;uniform float lid;uniform vec2 look;uniform vec3 ei0,ei1,ei2,ew;void main(){vec2 u=vA.xy-look*vec2(1.,-1.)*4.;float r=length(u),an=atan(u.x,u.y);
 float dz=vA.z+(vA.x)*3.;vec3 w=mix(vec3(.585,.525,.53),vec3(.925,.885,.87),smoothstep(20.,27.,dz)*.55+smoothstep(6.,58.,dz)*.45);w=mix(w,vec3(.86,.70,.66),smoothstep(.80,1.02,vC.x)*.6);w*=1.-.16*smoothstep(1.32,1.0,r);
 float fb=n1(an*11.,1.)*.6+n1(an*27.,4.)*.4,fade=smoothstep(.25,.9,r);vec3 i=mix(ei0,ei1,smoothstep(-.20,.72,u.y));i=mix(i,ei2,smoothstep(.55,.9,abs(u.x))*.5*smoothstep(-.5,.2,u.y));i*=1.+(fb-.5)*.55*fade*smoothstep(-.3,.3,u.y);i+=ei1*.20*smoothstep(.62,.0,length((u-vec2(.05,.62))/vec2(.62,.26)));
 float aw=fwidth(r)*1.3;i=mix(i,ei0*.24,smoothstep(.74,.87,r+.03*(fb-.5)));i=mix(i,vec3(.075,.045,.05),smoothstep(.12,-.45,u.y+.35*abs(u.x)));
 vec2 p=(u-pu.xy)/pu.zw;float pr=length(p);i=mix(i,ei0*.55,.6*(1.-smoothstep(1.0,1.38,pr)));i=mix(i,vec3(.055,.034,.04),1.-smoothstep(.88,1.02,pr));
 vec3 c=mix(i,w,smoothstep(1.-aw,1.+aw,r));vec2 q=u-hi.xy;float a=hr;q=vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a))/hi.zw;float hl=length(q);c=mix(c,vec3(.74,.66,.72),.55*(1.-smoothstep(.9,1.35,hl)));c=mix(c,vec3(1.,.975,.98),1.-smoothstep(.86,.98,hl));
 vec2 h2_=(u-hs.xy)/(hs.zw*vec2(1.,1.35));c=mix(c,vec3(.56,.53,.56),.8*(1.-smoothstep(.55,1.05,length(h2_))));c=mix(c,vec3(.92,.86,.84),.75*(1.-smoothstep(.6,1.,length((u-vec2(.40,.50))/vec2(.13,.10)))));
 float lw=fwidth(vC.x);c=mix(c,ew,1.-smoothstep(lid*1.02-lw,lid*1.02+lw,vC.x+(lid<.02?.1:0.)));gl_FragColor=vec4(c,1.);}`,
  lens:
    H +
    `uniform float time;
float dash(vec2 p,vec2 o,vec2 s){vec2 d=(p-o);d.x+=d.y*.22;return 1.-smoothstep(.42,1.05,length(d/s));}
float star(vec2 p,vec2 o,float s){vec2 d=abs(p-o)/s;float r=length(d);return max(exp(-r*r*5.),(1.-smoothstep(.0,.10,min(d.x,d.y)*(1.+r)))*smoothstep(1.,.1,r));}
void main(){float n=vA.z;vec2 p=vA.xy;float a;vec3 c;if(n<.5){float g=smoothstep(560.,735.,p.x)*smoothstep(770.,880.,p.y+(p.x-640.)*.30);a=.12+.70*g;c=mix(vec3(.80,.58,.62),vec3(.77,.62,.93),g);
 float e=smoothstep(40.,0.,abs(p.y-(884.-.0016*(p.x-560.)*(p.x-560.)*.9)))*smoothstep(560.,700.,p.x);c=mix(c,vec3(.93,.80,1.),e*.55);a+=e*.22;
 float s=0.;s=max(s,dash(p,vec2(640.,848.),vec2(5.,10.)));s=max(s,dash(p,vec2(655.,838.),vec2(4.5,13.)));s=max(s,dash(p,vec2(668.,843.),vec2(5.,11.)));s=max(s,dash(p,vec2(674.,820.),vec2(5.,13.)));s=max(s,dash(p,vec2(686.,831.),vec2(5.5,14.)));s=max(s,dash(p,vec2(693.,806.),vec2(4.5,14.)));s=max(s,dash(p,vec2(702.,820.),vec2(5.,12.)));s=max(s,dash(p,vec2(707.,794.),vec2(4.5,13.)));s=max(s,dash(p,vec2(625.,860.),vec2(4.,8.)));
 c=mix(c,vec3(1.,.80,.88),s*.85);a=max(a,s*.88);float b=p.x+p.y*.55,k=smoothstep(3.,.0,abs(b-1118.))*.5+smoothstep(7.,5.,abs(b-1136.))*.28;c=mix(c,vec3(1.),k);a=max(a,a+k*.35);
 float t1=.75+.25*sin(time*2.1),t2=.7+.3*sin(time*2.7+2.);float z=max(star(p,vec2(714.,828.),26.)*t1,max(star(p,vec2(664.,866.),15.)*t2,star(p,vec2(696.,786.),13.)*t1));c=mix(c,vec3(1.,.97,1.),z);a=max(a,z);}
 else{float o=smoothstep(4.,-4.,p.x-(300.+(p.y-890.)*.36));float g=smoothstep(330.,250.,p.x+(p.y-900.)*-.35);float b=smoothstep(880.,945.,p.y);a=.16+.10*b+o*(.34+.30*b);c=mix(vec3(.80,.60,.64),vec3(.60,.49,.74),o);c=mix(c,vec3(.95,.89,1.),b*mix(.25,.95,o));
 float s=max(dash(p,vec2(352.,897.),vec2(4.,10.)),max(dash(p,vec2(337.,880.),vec2(3.5,8.)),dash(p,vec2(366.,905.),vec2(3.5,8.))));c=mix(c,vec3(1.,.84,.86),s*.7);a=max(a,s*.5);float d=p.x-p.y*.4,k=smoothstep(9.,2.,abs(d+88.))*.16;c=mix(c,vec3(1.),k);a+=k*.3;
 float z=star(p,vec2(268.,926.),20.)*(.75+.25*sin(time*2.4+1.));c=mix(c,vec3(1.),z);a=max(a,z);}
 gl_FragColor=vec4(c,min(a,1.));}`,
};
export const vs0 = 0;
