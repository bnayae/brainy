import * as T from "three";
import { HOUR, ink, LIT, NOISE } from "./light";
import { BRASS, bar, joined, turned, VERTEX } from "./stand";
import type { Now } from "./valley";

const WIDE = 0.78;
/** On a long foot, so that it is seen over whoever stands before it. */
const AT = { x: 0.42, y: 2.24, z: -2.9 };

/**
 * A big magnifying glass in a frame of brass: the snow from so near that one sees its grains, and what fills the room
 * between them. It follows the snow of the mountain, so that one finds there what the slope doesn't show.
 */
export class Lens {
  readonly group = new T.Group();
  readonly #all: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = [];
  #show = 0;
  /** Whether it stands there. */
  on = false;

  constructor(now: Now) {
    const add = (g: T.BufferGeometry, o: T.ShaderMaterialParameters) => {
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...now, fire: { value: 0 } }, ...o }));
      this.#all.push(m);
      this.group.add(m);
    };
    add(new T.CircleGeometry(WIDE, 72), {
      vertexShader:
        "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `precision highp float;varying vec2 p;uniform float wet,melt,time;${HOUR}${NOISE}${LIT}
vec2 h22(vec2 v){return vec2(h2(v+3.1),h2(v*1.3+17.7));}
// How deep a point lies in the grain that it belongs to: 0 at its edge. And which grain it is.
vec4 grains(vec2 q){vec2 c=floor(q),near=q,id=c;float f1=9.,f2=9.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=c+vec2(i,j),o=g+.5+(h22(g)-.5)*.64;float d=length((q-o)*mix(vec2(.86,1.14),vec2(1.14,.86),h2(g+5.)))-.12*h2(g+7.);if(d<f1){f2=f1;f1=d;near=o;id=g;}else if(d<f2)f2=d;}return vec4(f2-f1,q-near,h2(id+1.7));}
vec3 ice(vec4 g,float room,vec2 q){float in_=min(g.x-room,(.60-length(g.yz))*1.1),dome=sqrt(clamp(in_*1.9,0.,1.));vec3 n=normalize(vec3(g.yz*1.5*(1.3-dome),.30+dome*.75));n.xy+=(vn(q*4.+g.w*9.)-.5)*.30;n=normalize(n);
float l=dot(n,SUN)*.5+.5;vec3 c=mix(vec3(.36,.50,.83),vec3(.80,.88,1.),smoothstep(.28,.72,l));c=mix(c,vec3(1.,.985,.95),smoothstep(.66,.90,l));
// Light comes through its thin far edge, and glints on its top.
c=mix(c,vec3(.58,.84,.97),smoothstep(.22,.0,in_)*(.35+.65*smoothstep(.55,.2,l))*.8);c+=vec3(1.)*pow(max(0.,dot(n,normalize(vec3(-.45,.50,.74)))),60.)*.75;return c*(.94+.10*g.w);}
void main(){float r=length(p)/${WIDE.toFixed(3)};vec2 q=p*(4.1-.7*r*r)+vec2(11.3,4.1);
vec4 back=grains(q*1.5+7.),front=grains(q);float a=fwidth(q.x)*1.4,room=.17+.08*melt,lies=min(front.x-room,(.60-length(front.yz))*1.1),on=smoothstep(-a,a,lies);
// Between the grains one looks at others that lie deeper, in blue shade.
vec3 deep=mix(vec3(.045,.065,.19),ice(back,.16,q*1.5)*vec3(.24,.32,.56),smoothstep(.14,.24,back.x));
// Water creeps into the room between the grains, from the narrow corners first.
float fills=smoothstep(.0,.16,wet*1.25-vn(q*1.1+3.)*.65-.30*smoothstep(.0,.2,front.x)+.02-p.y*.18*(1.-wet));
float wave=vn(q*3.+time*.5)*.6+vn(q*7.-time*.7)*.4;vec3 water=mix(vec3(.03,.33,.56),vec3(.20,.70,.86),smoothstep(.3,.72,wave+.25*(-lies)));water=mix(water,vec3(.86,.98,1.),smoothstep(.70,.76,wave)*.75);
water=mix(water,vec3(.90,1.,1.),smoothstep(.06,.015,abs(lies+.035))*.55);
vec3 c=mix(mix(deep,deep*.3+water*.82,fills),ice(front,room,q),on);
c*=mix(1.,.72,smoothstep(-.13,-.01,lies)*(1.-on)*(1.-.7*fills));
// The glass itself: darker at its edge, with the sky and the snow in it.
c*=1.-.55*smoothstep(.70,1.02,r);float arc=smoothstep(.035,.0,abs(length(p-vec2(.07,-.08))-.74*${WIDE.toFixed(3)}))*smoothstep(.25,.75,dot(normalize(p),normalize(vec2(-1.,.9))));c+=vec3(.90,.95,1.)*arc*.34;c+=vec3(1.,.9,.75)*smoothstep(.90,.985,r)*smoothstep(.55,1.,dot(normalize(p),normalize(vec2(.8,-1.))))*.28;gl_FragColor=vec4(hour(c),1.);}`,
    });
    const foot = -AT.y + 0.01;
    const metal = joined([
      new T.TorusGeometry(WIDE + 0.035, 0.05, 18, 90),
      new T.TorusGeometry(WIDE - 0.006, 0.016, 10, 90).translate(0, 0, 0.04),
      bar([0, foot + 0.1, 0], [0, -WIDE - 0.1, 0], 0.034, 0.028),
      turned([
        [0.001, 0],
        [0.24, 0],
        [0.265, 0.022],
        [0.235, 0.05],
        [0.12, 0.075],
        [0.055, 0.12],
        [0.034, 0.2],
      ]).translate(0, foot, 0),
      turned([
        [0.03, 0],
        [0.062, 0.03],
        [0.04, 0.07],
        [0.07, 0.12],
        [0.03, 0.17],
      ]).translate(0, -WIDE - 0.19, 0),
    ]);
    add(metal, { vertexShader: VERTEX, fragmentShader: BRASS });
    add(metal, { side: T.BackSide, ...ink("vec3(.10,.06,.11)", 0.0085) });
    this.group.position.set(AT.x, AT.y, AT.z);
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
    // It grows up from its foot.
    const big = Math.max(0.001, 1 + 1.9 * (k - 1) ** 3 + 0.9 * (k - 1) ** 2);
    this.group.scale.setScalar(big);
    this.group.position.y = AT.y * big;
  }
  dispose() {
    for (const m of this.#all) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
