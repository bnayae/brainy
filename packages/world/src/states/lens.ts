import * as T from "three";
import type { Now } from "./valley";

const WIDE = 0.78;
/** On a long foot, so that it is seen over whoever stands before it. */
const AT = { x: 0.42, y: 2.24, z: -2.9 };

/**
 * A big magnifying glass on a foot: the snow from so near that one sees its grains, and what fills the room between them.
 * It follows the snow of the mountain, so that one finds there what the slope doesn't show.
 */
export class Lens {
  readonly group = new T.Group();
  readonly #glass: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  #show = 0;
  /** Whether it stands there. */
  on = false;

  constructor(now: Now) {
    this.#glass = new T.Mesh(
      new T.PlaneGeometry(2 * WIDE * 1.2, 2 * WIDE * 1.2 + 1.62).translate(0, -0.81, 0),
      new T.ShaderMaterial({
        transparent: true,
        uniforms: { wet: now.wet, melt: now.melt, time: now.time, show: { value: 0 } },
        vertexShader:
          "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 p;uniform float wet,melt,time,show;
vec2 h22(vec2 v){vec3 a=fract(v.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.xx+a.yz)*a.zy);}
float box(vec2 q,vec2 b){vec2 d=abs(q)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}
void main(){float r=length(p)/${WIDE.toFixed(3)};
float foot=min(box(p-vec2(0.,-1.54),vec2(.045,.68)),box(p-vec2(0.,-2.18),vec2(.26,.045)))-.02,ring=abs(r-1.05)*${WIDE.toFixed(3)}-.055;
float metal=min(foot,ring);if(min(metal-.018,r-1.02)>0.)discard;
vec2 q=p*3.3+vec2(11.3,4.1),c=floor(q);float f1=9.,f2=9.;vec2 near=q,id=c;
for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=c+vec2(i,j),o=g+.5+(h22(g)-.5)*.62;float d=length(q-o)-.10*h22(g+7.).x;if(d<f1){f2=f1;f1=d;near=o;id=g;}else if(d<f2)f2=d;}
float gap=f2-f1,shrink=.20+.07*melt,grain=smoothstep(shrink,shrink+.035,gap),ink=smoothstep(shrink-.075,shrink-.03,gap)*(1.-grain);
vec2 n=(q-near)*1.5;float lit=clamp(.62-n.x*.34+n.y*.42,0.,1.);
vec3 ice=mix(vec3(.50,.64,.90),vec3(.97,.99,1.),lit);ice=mix(ice,vec3(1.),smoothstep(.20,.10,length(n-vec2(-.30,.34)))*.9);ice+=.05*sin(dot(q,vec2(9.,5.))+h22(id).x*9.);
float fills=smoothstep(.0,.16,wet*1.25-h22(floor(q*1.7)).x*.55-.30*smoothstep(.0,.2,gap)-.12+p.y*-.18*(1.-wet));
vec3 air=vec3(.10,.13,.28),water=mix(vec3(.10,.48,.74),vec3(.40,.84,.98),smoothstep(.16,.02,gap)*.7+.22*sin(time*1.6+q.x*3.+q.y*2.)*.5);
vec3 k=mix(mix(air,water,fills),ice,grain);k=mix(k,vec3(.07,.06,.16),ink*.92);k*=1.-.30*smoothstep(.72,1.,r);k+=.10*smoothstep(.06,.0,abs(length(p-vec2(.10,-.12))-.72*${WIDE.toFixed(3)}))*step(0.,p.y-p.x);
vec3 gold=mix(vec3(.46,.27,.13),vec3(1.,.80,.44),clamp(.5+(p.y-p.x)*.55,0.,1.));
k=mix(k,gold,step(metal,0.));k=mix(k,vec3(.055,.04,.085),smoothstep(-.014,-.004,metal)*step(metal,.018));
gl_FragColor=vec4(k,show);}`,
      }),
    );
    this.#glass.renderOrder = 3;
    this.group.position.set(AT.x, AT.y, AT.z);
    this.group.add(this.#glass);
    this.group.visible = false;
  }
  /** Where the letters of the snow stand beside it. */
  get label() {
    return new T.Vector3(AT.x, AT.y + WIDE + 0.22, AT.z + 0.1);
  }
  /** From 0 to 1. */
  get shown() {
    return this.#show;
  }
  step(dt: number, calm: boolean) {
    const to = Number(this.on);
    this.#show = calm ? to : Math.min(1, Math.max(0, this.#show + (to ? dt : -dt) * 2.6));
    const k = this.#show;
    this.group.visible = k > 0;
    this.group.scale.setScalar(1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2);
    const show = this.#glass.material.uniforms.show;
    if (show) show.value = Math.min(1, k * 2);
  }
  dispose() {
    this.#glass.geometry.dispose();
    this.#glass.material.dispose();
  }
}
