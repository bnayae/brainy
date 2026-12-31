import {
  type BufferAttribute,
  type BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "three";
import { shade } from "./shade";

/** A sheet of water: a grid of points that is laid again in every frame. */
export class Water {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly p: BufferAttribute;
  readonly nu: number;
  readonly nv: number;
  constructor(nu: number, nv: number, inked: boolean, color: string) {
    this.nu = nu;
    this.nv = nv;
    const g = new PlaneGeometry(1, 1, nu - 1, nv - 1);
    this.p = g.getAttribute("position") as BufferAttribute;
    this.p.setUsage(DynamicDrawUsage);
    (g.getAttribute("normal") as BufferAttribute).setUsage(DynamicDrawUsage);
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        side: DoubleSide,
        uniforms: {
          color: { value: new Color(color) },
          inked: { value: inked ? 1 : 0 },
          time: { value: 0 },
          much: { value: 1 },
          foam: { value: 0.16 },
          round: { value: 0 },
        },
        vertexShader: `varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*normal;vV=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform vec3 color;uniform float inked,time,much,foam,round;varying vec2 vU;varying vec3 vN,vV;${shade}
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 u=vU;float side=round>.5?1.:min(u.x,1.-u.x);
float wob=n2(vec2(u.x*6.,time*2.4))*.45+n2(vec2(u.x*15.,time*3.+7.))*.14;
float head=round>.5?1.-u.y:1.-u.y; // 0 at the crest
float f=head-foam*(.35+wob);float w=fwidth(f)*1.2;float crest=1.-smoothstep(-w,w,f);
float edge=1.-smoothstep(.03,.05+fwidth(side),side+.05*(n2(vec2(u.y*14.-time*3.,3.))-.5));if(round>.5)edge=0.;
float bow=u.y+.22*pow(abs(u.x-.5)*2.,2.);float str=round>.5?n2(vec2(u.x*13.,u.y*5.-time*2.6)):n2(vec2(u.x*5.+time*.3,bow*17.-time*5.));float a1=smoothstep(.64,.66,str)*(1.-smoothstep(.72,.74,str)),a2=smoothstep(.4,.38,str);
vec3 n=normalize(vN);vec3 v=normalize(vV);if(dot(n,v)<0.)n=-n;
vec3 deep=mix(color*color*.6,vec3(.02,.16,.5),.55);
vec3 c=toon(mix(color,vec3(.09,.5,.95),.62),n,v,0.,0.);
c=mix(c,deep,a2*.55);c=mix(c,mix(color,vec3(1.),.35),a1*.75);
if(round<.5)c=mix(c,deep,.55*smoothstep(.75,.05,u.y));float white=max(crest,edge);c=mix(c,vec3(1.),white);
if(inked>.5){float l=max(a1*step(.5,fract(u.y*30.)),0.);float rim=smoothstep(w*3.,0.,abs(f));c=vec3(1.-max(l*.7,rim));if(a2>.5)c*=.86;}
float tail=round>.5?1.:smoothstep(0.,.28,u.y+.12*(str-.5));
float al=much*tail*(white>.5?1.:.84);if(al<.02)discard;
gl_FragColor=vec4(c,al);
#include <colorspace_fragment>
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 18;
    this.mesh.visible = false;
  }
  set(k: string, v: number) {
    (this.mesh.material.uniforms[k] as { value: number }).value = v;
  }
  /** u across, v from the tail (0) to the crest (1). */
  lay(f: (u: number, v: number, out: Vector3) => void) {
    for (let j = 0; j < this.nv; j++)
      for (let i = 0; i < this.nu; i++) {
        f(i / (this.nu - 1), 1 - j / (this.nv - 1), W);
        this.p.setXYZ(j * this.nu + i, W.x, W.y, W.z);
      }
    this.p.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    this.mesh.visible = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const W = new Vector3();
