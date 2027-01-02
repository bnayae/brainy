import * as T from "three";
import { NOISE } from "../town/flame";
import { FILM } from "./light";

/** The stone that one passes on the way down: layer after layer, and a lamp here and there. */
export class Passing {
  readonly mesh: T.Mesh<T.CylinderGeometry, T.ShaderMaterial>;
  /** How many metres went by. */
  readonly went = { value: 0 };
  /** It comes out of the dark, and goes back into it. */
  readonly lit = { value: 1 };
  constructor(grain: T.Texture | undefined) {
    this.mesh = new T.Mesh(
      new T.CylinderGeometry(2.15, 2.15, 15, 64, 1, true),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: { went: this.went, lit: this.lit, grain: { value: grain } },
        vertexShader:
          "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `precision highp float;varying vec3 p;uniform float went,lit;uniform sampler2D grain;${NOISE}${FILM}
float high(vec2 s){return fbm(s*vec2(.7,1.15))+.45*fbm(s*vec2(2.1,2.9)+7.);}
void main(){float a=atan(p.z,p.x),y=p.y-went;vec2 s=vec2(a*2.1,y);
 // The layers are not even: some thick, some thin, and all of them lean a little.
 float bend=y*1.05+.55*fbm(s*.42)+.22*sin(a*1.3+y*.11)+.10*fbm(s*2.3);float k=floor(bend),f=bend-k;
 float cut=.28+.44*hash(vec2(k,9.));float id=k*2.+step(cut,f);float in_=f<cut?f/cut:(f-cut)/(1.-cut);
 float h0=hash(vec2(id,3.)),h1=hash(vec2(id,5.));
 vec3 c=mix(vec3(.150,.098,.072),vec3(.088,.082,.112),smoothstep(.35,.62,h0));c=mix(c,vec3(.205,.145,.090),smoothstep(.80,.9,h0));c*=.62+.7*h1;
 vec3 g=texture2D(grain,s*.5).rgb*.55+texture2D(grain,s*1.9+.3).rgb*.45;c*=.30+1.35*g.r;
 // Fine lines inside a layer, and a dark joint between two of them.
 c*=.84+.16*sin(bend*46.+3.*vn(s*3.));
 float edge=min(in_,1.-in_)*(f<cut?cut:1.-cut);c*=.30+.70*smoothstep(0.,.055,edge);
 // The stone stands out and steps back, and light from the side shows it.
 float e=.045,h=high(s);vec2 slope=vec2(high(s+vec2(e,0.))-h,high(s+vec2(0.,e))-h)/e+(g.gb-.5)*1.5-vec2(0.,.55*(1.-smoothstep(0.,.10,edge))*sign(in_-.5));
 float deep=smoothstep(.45,1.05,h);c*=.45+.75*deep;
 // The lamp of the lift, and those on the wall that come and go.
 float ly=mod(y+2.4,6.)-3.;float la=abs(mod(a-.75+3.1416,6.2832)-3.1416)*2.;
 float own=1.5/(1.+1.1*pow(p.y-.2,2.)+.25*pow(abs(a)*2.,2.)),pass=3.4/(1.+1.9*(ly*ly+la*la));
 float to=clamp(.9-.9*slope.y*sign(p.y-.2+.001)*.6-slope.x*.5*sign(a),.15,2.),by=clamp(1.+(slope.y*ly+slope.x*(a-.75)*2.)*.8/(.35+length(vec2(ly,la))),.1,2.4);
 vec3 l=vec3(1.,.60,.27)*(own*to+pass*by)+vec3(.05,.065,.14)*(.6+.5*slope.y);
 // Crystals wink in one of the layers when a lamp goes by.
 float ore=step(.80,hash(vec2(id,11.)))*smoothstep(.72,.95,vn(s*23.)*(.6+.5*vn(s*4.)));
 vec3 o=c*l*1.5+vec3(.45,.75,1.)*ore*(own+pass)*.28;
 // The lamp itself: a small flame and its glow.
 float d2=ly*ly+la*la;o+=vec3(1.,.62,.26)*(.55*exp(-9.*d2)+5.*exp(-420.*d2));
 gl_FragColor=vec4(film(o*lit),1.);}`,
      }),
    );
    // Wide enough for the one who looks to be inside it too.
    this.mesh.scale.set(1.85, 1, 1.05);
    this.mesh.visible = false;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
