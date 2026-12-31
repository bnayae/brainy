const three = await import("/three.module.js");
const T = three;
const common = `
uniform float kind;uniform vec3 sun,sunC,shadeC,edgeC;varying vec3 vN,vW,vB,vH;varying vec4 vK;varying float vE;varying vec2 vS;
vec3 L(vec3 c){return pow(c,vec3(2.2));}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.55+n3(p*2.1)*.28+n3(p*4.3)*.17;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
`;
const coat = `
uniform vec3 mc,mr,sk,ec;uniform float er;
float bl(vec3 p,vec3 c,vec3 r){return length((p-c)/r);}
vec4 paintOf(){float lt=kind>9.5?(vK.w>.5?1.:0.):vS.y; // rgb, and how much it is skin
 vec3 b=vB,q=vH;float hd=vK.z,lg=vK.w;vec3 k=vec3(q.xy,abs(q.z));
 float hairB=n3(b*vec3(22.,70.,70.)),hairH=n3(vec3(q.x*30.,q.y*46.,q.z*60.));float hair=mix(hairB,hairH,hd);float jag=(hair-.5);
 vec3 w=b+.05*vec3(fb(b*5.),fb(b*5.+7.),fb(b*5.+13.));vec3 c;float pink=0.;
 float nose=bl(k,vec3(mc.x+mr.x*.42,mc.y+mr.y*.12,0.),vec3(mr.x*.80,mr.y*1.02,mr.z*1.03))+jag*.05;
 float inE=ss(.45,.75,vE)*ss(.1,.5,vN.x*0.+dot(vN,vF()));
 #if WHO==0
  vec3 A=vec3(.965,.93,.87),D=vec3(.255,.185,.185);
  float p=min(min(bl(b,vec3(-.22,.20,.24),vec3(.24,.22,.26)),bl(b,vec3(.30,-.02,.33),vec3(.17,.20,.16))),min(bl(b,vec3(-.46,-.10,.02),vec3(.14,.20,.24)),bl(b,vec3(.12,.30,-.20),vec3(.26,.2,.24))));p+=.30*(fb(b*6.)-.5)+jag*.10;
  c=mix(D,A,ss(.97,1.0,p));
  float f=min(bl(q,vec3(.02,.05,.17),vec3(.19,.19,.115)),bl(q,vec3(-.06,.02,-.20),vec3(.14,.24,.12)));f+=.16*(fb(q*9.)-.5)+jag*.08;vec3 H=mix(D,A,ss(.97,1.01,f));H=mix(H,D,ss(.4,.6,vE));c=mix(c,H,hd);
  c=mix(c,A,lg*ss(.12,.30,lt));vec3 P=vec3(.96,.66,.63);
 #elif WHO==1
  vec3 A=vec3(.83,.545,.335),D=vec3(.60,.345,.21),C=vec3(.97,.88,.76);
  c=mix(A,C,ss(-.10,-.26,b.y+jag*.06)*(1.-lg));c=mix(c,D,ss(.12,.30,b.y+jag*.05+.05*(fb(b*7.)-.5))*.75);c=mix(c,mix(A,C,ss(.42,.68,lt+jag*.07)),lg);
  vec3 H=mix(A,D,ss(.05,.20,q.y+jag*.04)*.7);H=mix(H,C,ss(1.32,1.24,nose));H=mix(H,C,ss(1.75,1.55,bl(k,ec,vec3(er))+jag*.12)*.85);H=mix(H,D,ss(.4,.6,vE)*.8);c=mix(c,H,hd);vec3 P=vec3(.42,.29,.29);
 #elif WHO==2
  vec3 A=vec3(.985,.935,.86),D=vec3(.875,.52,.30);
  float p=min(min(bl(b,vec3(-.06,.17,.10),vec3(.20,.15,.20)),bl(b,vec3(-.32,.02,.12),vec3(.10,.12,.12))),bl(b,vec3(.20,.02,.20),vec3(.09,.10,.09)));p+=.28*(fb(b*8.)-.5)+jag*.10;
  c=mix(D,A,ss(.97,1.0,p));float f=bl(q,vec3(.06,.03,.155),vec3(.165,.155,.12))+.12*(fb(q*9.)-.5)+jag*.08;vec3 H=mix(D,A,ss(.97,1.01,f));H=mix(H,D,ss(.4,.6,vE));c=mix(c,H,hd);
  c=mix(c,D,lg*ss(-.42,-.46,b.y+jag*.04)*.0);vec3 P=vec3(.975,.67,.64);
 #else
  vec3 A=vec3(.97,.93,.88),D=vec3(.35,.235,.215);
  float p=abs(b.x+.05+.03*sin(b.y*9.)+jag*.02)-.185;c=mix(A,D,ss(0.,.012,p));c=mix(c,D,lg);c=mix(c,A,lg*ss(.655,.67,lt+jag*.06));
  float f=abs(q.z+.012*sin(q.y*18.))-.040-.05*ss(.0,-.10,q.y)+jag*.02;vec3 H=mix(A,D,ss(0.,.010,f));H=mix(H,A,ss(1.22,1.17,min(nose,bl(k,vec3(mc.x-.05,mc.y-mr.y*.95,0.),vec3(mr.x*1.05,mr.y*.62,mr.z*.90))*1.17))*.92);c=mix(c,H,hd);vec3 P=vec3(.93,.64,.60);
 #endif
 c*=.93+.16*hair;c*=.96+.10*fb(b*9.+q*4.);
 float pad=bl(k,vec3(mc.x+mr.x*.95,mc.y+mr.y*.30,0.),vec3(mr.x*.95,mr.y*(.60+(q.y>mc.y+mr.y*.3?.10*smoothstep(0.,.5,k.z/mr.z):-.34*smoothstep(.12,.7,k.z/mr.z))),mr.z*PADW))+jag*.03;
 float nz=ss(1.03,.98,pad)*hd*(1.-ss(.3,.6,vE));
 vec3 pk=P*(.96+.08*fb(q*20.));c=mix(c,pk,nz);pink=nz;
 float ns=bl(k,vec3(mc.x+mr.x*.84,mc.y+mr.y*.34,mr.z*.56),vec3(.050,.022,.030));c=mix(c,pk*vec3(.33,.20,.24),ss(1.15,.8,ns)*hd);
 c=mix(c,mix(vec3(.78,.42,.41),vec3(.95,.66,.61),ss(.13,.26,k.z+.015*jag)),inE*.92);pink=max(pink,inE);
 // a blush on the cheeks
 c=mix(c,c*vec3(1.04,.80,.76),ss(1.,.2,bl(k,vec3(ec.x+.02,ec.y-.105,ec.z+.055),vec3(.09,.05,.06)))*hd*BLUSH);
 // the cavity of the mouth
 return vec4(c,pink);}
`;

const J = await (await fetch("/low.json")).json(),
  B = await (await fetch("/low.bin")).arrayBuffer();
const S = +new URLSearchParams(location.search).get("s");
const g = new T.BufferGeometry();
const get = (k) => new T.BufferAttribute(new Float32Array(B, J.at[k][0], J.n * J.at[k][1]), J.at[k][1]);
for (const [a, b] of [
  ["position", "uv"],
  ["n", "n"],
  ["qb", "qb"],
  ["qh", "qh"],
  ["k", "k"],
  ["ear", "ear"],
  ["st", "st"],
  ["kind_", "kind"],
])
  g.setAttribute(a, get(b));
g.setIndex(new T.BufferAttribute(new Uint32Array(B, J.t, J.tris * 3), 1));
const V = (a) => new T.Vector3(...a);
const u = {
  mc: { value: new T.Vector3(...J.mc, 0) },
  mr: { value: V(J.mr) },
  sk: { value: V(J.skull) },
  ec: { value: V(J.ec) },
  er: { value: J.eyes[0].r / J.hs },
};
const m = new T.ShaderMaterial({
  side: T.DoubleSide,
  depthTest: false,
  depthWrite: false,
  uniforms: u,
  vertexShader: `attribute vec3 n,qb,qh;attribute vec4 k;attribute float ear,kind_;attribute vec2 st;varying vec2 vS;varying vec3 vN,vW,vB,vH;varying vec4 vK;varying float vE,vKind;void main(){vB=qb;vH=qh;vK=k;vE=ear;vS=st;vN=n;vW=position;vKind=kind_;gl_Position=vec4(position.xy*2.-1.,0.,1.);}`,
  fragmentShader:
    `#define WHO 0
#define PADW .80
#define BLUSH .55
` +
    common.replace("uniform float kind;", "varying float vKind;\n#define kind vKind\n") +
    `
vec3 vF(){return normalize(vec3(1.,.05,0.));}
` +
    coat +
    `
void main(){vec4 p=vec4(1.);float hair=0.;
if(kind<.5||kind>7.5&&kind<8.5||kind>9.5){p=paintOf();if(kind>9.5)p.rgb*=mix(1.,.80+.25*n3(vec3(vS.x*9.,vS.y*2.,vH.x*40.)),.8);else if(kind>.5)p=vec4(p.rgb*vec3(.93,.84,.84),.2);}
else if(kind<1.5)p=vec4(vec3(.33,.27,.25)*(.9+.2*n3(vB*40.)),0.);
else if(kind<2.5)p=vec4(.95,.67,.63,1.);
else if(kind<3.5){vec3 A=vec3(.33,.225,.205);float t=n3(vec3(vS.x*7.,vS.y*2.2,dot(vB,vec3(3.,1.,2.))));float t2=n3(vec3(vS.x*17.+3.,vS.y*3.,dot(vB,vec3(2.,3.,1.))));p=vec4(A*(.80+.26*t+.14*t2)*mix(.72,1.,ss(.0,.35,vS.y)),0.);p.rgb*=1.-.45*ss(.80,.90,n3(vec3(vS.x*11.,vS.y*1.3+4.,dot(vB,vec3(4.,1.,3.)))));hair=1.;}
else if(kind<4.5)p=vec4(mix(vec3(.96,.89,.76),vec3(.60,.47,.38),ss(.27,.33,vH.y)),0.);
else if(kind<5.5)p=vec4(.95,.91,.85,0.);
else if(kind<6.5){p=vec4(vec3(.33,.225,.205)*(.80+.36*n3(vec3(vS.x*8.,vS.y*2.,vB.y*9.))),0.);hair=1.;}
else if(kind<7.5)p=vec4(.90,.45,.47,1.);
else p=vec4(vec3(.09,.055,.07),0.);
vec3 c=L(p.rgb);
if(hair>.5){float st=n3(vec3(vS.x*12.,vS.y*1.5,dot(vB,vec3(5.,2.,3.))));float y=vS.y+.10*(st-.5)+.05*vS.x*vS.x;c+=c*1.25*smoothstep(.34,.39,y)*smoothstep(.56,.50,y)*smoothstep(.95,.70,abs(vS.x))*.86;}
gl_FragColor=MODE==0?vec4(pow(c,vec3(1./2.2)),1.):vec4(vec3(p.a),1.);}`,
});
const r = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
r.setSize(S, S);
document.body.append(r.domElement);
r.outputColorSpace = T.LinearSRGBColorSpace;
r.setClearColor(0, 0);
const cam = new T.Camera(),
  sc = new T.Scene();
const mesh = new T.Mesh(g, m);
mesh.frustumCulled = false;
sc.add(mesh);
globalThis.make = (mode) => {
  m.defines = { MODE: mode };
  m.needsUpdate = true;
  r.render(sc, cam);
  return r.domElement.toDataURL("image/png");
};
globalThis.ready = 1;
