import * as T from "three";
import { NOISE } from "./noise";
import type { Water } from "./waters";

/** Where the water comes over the roof: the middle part of the wall of the elements, which is lower than its two ends. */
export const ROOF = { x: -3.7, y: 13.3, z: -34.6, half: 4.2 } as const;
const { x: X, y: Y, z: Z, half: HALF } = ROOF;
/** Below the street: nothing hangs before the water. */
const LOW = -99;
/** Seconds until it reaches the ground. */
const DROPS = 1.75;
const num = (n: number) => n.toFixed(3);

/** Water that stands still: ribs that hang side by side, whiter where there is air in them, and each ends in a point. */
const FROZEN = `vec4 frozen(vec2 u,float v,vec4 w,float edge){float k=smoothstep(0.,.3,ice*1.35-v*.55-.25*vn(vec2(u.x*9.,v*3.))),x=u.x*(1.-.03*v)+.012*vn(vec2(u.x*14.,v*2.5));
 float a=1.-abs(vn(vec2(x*15.,v*.7+2.))*2.-1.),b=1.-abs(vn(vec2(x*37.,v*1.3+7.))*2.-1.),rib=clamp(pow(a,2.2)*.75+pow(b,3.)*.45,0.,1.),air=vn(vec2(u.x*26.,v*14.))*.6+vn(vec2(u.x*80.,v*50.))*.4;
 vec3 c=mix(vec3(.16,.42,.62),vec3(.62,.86,.98),rib*.75+.25*vn(vec2(x*110.,v*5.))*air);c=mix(c,vec3(.96,.99,1.),smoothstep(.58,.9,air+.35*rib)*.75);c=mix(c,vec3(.10,.30,.50),smoothstep(.35,.05,rib)*.55)+vec3(.8,.95,1.)*pow(rib,7.)*.22;
 float ends=smoothstep(.0,.05,.74+.34*vn(vec2(x*21.,3.))*(.35+.65*rib)-v+1.-k);return mix(w,vec4(c,edge*(.72+.24*rib)*ends),k);}`;
const FALLS = `precision highp float;${NOISE}uniform float time,show,run,wide,ice,gas;varying vec2 q;varying vec3 p;
${FROZEN}
vec4 fall(vec2 u,float v){float x=abs(u.x-.5)*2.,e=vn(vec2(v*5.-time*2.3,x*1.5+u.x))*.2+vn(vec2(v*17.-time*6.,u.x*9.))*.07,side=smoothstep(wide,wide-.1,x+e),sp=pow(v+.04,.62);
 float a=vn(vec2(u.x*30.,sp*9.-time*3.1)),b=vn(vec2(u.x*85.,sp*16.-time*5.2)),c=vn(vec2(u.x*170.,sp*34.-time*9.)),s=a*.42+b*.36+c*.22;
 float body=smoothstep(.26,.72,s),front=smoothstep(run+.02,run-.05-.1*a,v),foam=smoothstep(.56,.8,s)+smoothstep(.8,1.,v+a*.15)*.5;
 vec3 o=mix(vec3(.09,.33,.5),vec3(.42,.76,.9),body);o=mix(o,vec3(.95,.99,1.),clamp(foam*.8+smoothstep(.06,0.,abs(run-v))*.8,0.,1.));vec4 w=vec4(o,side*front*(.48+.46*body));
 if(ice>.001)w=frozen(u,v,w,smoothstep(wide,wide-.06,x+e*.5));if(gas>.001){float off=smoothstep(.0,.25,gas*1.3-(1.-v)*.35-.45*vn(vec2(u.x*7.,v*5.-time*.4)));w=mix(w,vec4(.93,.97,1.,0.),off);}return w;}`;
const STANDS =
  "varying vec2 q;varying vec3 p;void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";

/**
 * Many molecules of water together are water: it comes over the roof, falls down the wall of the elements and runs over
 * the stones of the street. It is there only as long as somebody has just built it.
 */
export class Fall {
  readonly group = new T.Group();
  readonly #u = {
    time: { value: 0 },
    show: { value: 0 },
    run: { value: 0 },
    wide: { value: 0 },
    ice: { value: 0 },
    gas: { value: 0 },
    lens: { value: LOW },
  };
  readonly #spray: T.Mesh[];
  readonly #cloud: T.Mesh;
  /** Its own time. In ice it stands still. */
  #runs = 0;

  constructor() {
    const over = { transparent: true, depthWrite: false, uniforms: this.#u } as const;
    const g = new T.PlaneGeometry(1, 1, 24, 32);
    const at = g.getAttribute("position");
    // A little way over the roof, and then down, further from the wall the lower it is.
    for (let i = 0; i < at.count; i++) {
      const u = at.getX(i) + 0.5;
      const v = 0.5 - at.getY(i);
      const x = X + (u - 0.5) * 2 * HALF * (1 + 0.07 * v);
      if (v < 0.06) {
        const k = v / 0.06;
        at.setXYZ(i, x, Y + 0.25 * Math.sin(k * Math.PI) - 0.1 * k, Z - 1.2 + k * 1.75);
      } else {
        const k = (v - 0.06) / 0.94;
        const y = Y - 0.1 - k ** 1.12 * (Y - 0.15);
        at.setXYZ(i, x, y, Z + 0.55 + 1.25 * Math.sqrt(k) + 0.09 * Math.sin(u * 47));
      }
    }
    const curtain = new T.Mesh(
      g,
      new T.ShaderMaterial({
        ...over,
        side: T.DoubleSide,
        vertexShader: STANDS,
        // Behind the molecules it is darker, so that one sees them.
        fragmentShader: `${FALLS}uniform float lens;void main(){vec4 c=fall(q,1.-q.y);float k=lens<0.?0.:smoothstep(4.6,1.2,length((p.xy-vec2(-2.35,lens*1.32-.4))*vec2(.9,1.)));gl_FragColor=vec4(mix(c.rgb,c.rgb*vec3(.28,.38,.5),k*.8),c.a*show);}`,
      }),
    );
    curtain.renderOrder = 4;
    // On the ground: the wet street shows it upside down, it foams where it lands, and rings run outwards.
    const ground = new T.Mesh(
      new T.PlaneGeometry(26, 15).rotateX(-Math.PI / 2).translate(X, 0.02, Z + 9),
      new T.ShaderMaterial({
        ...over,
        vertexShader: STANDS,
        fragmentShader: `${FALLS}void main(){float d=p.z-(${num(Z + 1.7)}),x=p.x-(${num(X)}),reach=smoothstep(.8,1.,run)*show,far=run>1.?(run-1.)*11.:0.;
 float n=vn(p.xz*vec2(1.2,2.1)+vec2(0.,-time*1.5))*.6+vn(p.xz*vec2(3.1,5.)-vec2(0.,time*2.6))*.4,r=length(vec2(max(0.,abs(x)-${num(HALF * 0.8)}),d));if(reach<.01||r>11.)discard;
 vec2 m=vec2((x+(n-.5)*(.35+d*.1))/(${num(HALF * 2)}*(1.-d*.022))+.5,clamp(1.-d*.085+(n-.5)*.05,0.,1.));vec4 w=fall(m,m.y);
 float moves=(1.-ice)*(1.-gas),foam=moves*smoothstep(2.6,.2,r-n*1.5)*smoothstep(.34,.62,n+.3-r*.1),line=moves*smoothstep(.035,0.,abs(n-.55))*smoothstep(far,far-2.5,r)*smoothstep(9.,2.,r);
 vec3 c=mix(w.rgb*.72,vec3(.93,.98,1.),clamp(foam+line*.5,0.,1.));gl_FragColor=vec4(c,max(w.a*.62*smoothstep(11.,2.,d),max(foam*.92,line*.42))*reach*smoothstep(-.2,.3,d));}`,
      }),
    );
    ground.renderOrder = 2;
    this.#spray = [this.#air(36, MIST), this.#air(110, DROPLETS)];
    this.#cloud = this.#air(26, CLOUD);
    this.group.add(ground, curtain, ...this.#spray, this.#cloud);
    for (const o of this.group.children) o.frustumCulled = false;
    this.group.visible = false;
  }
  /** Many small flat pictures in one go. */
  #air(many: number, [move, colour]: readonly [string, string]) {
    const one = new T.PlaneGeometry(1, 1);
    const g = new T.InstancedBufferGeometry();
    g.index = one.index;
    g.setAttribute("position", one.getAttribute("position"));
    g.setAttribute("uv", one.getAttribute("uv"));
    g.setAttribute(
      "i",
      new T.InstancedBufferAttribute(
        Float32Array.from({ length: many }, (_, i) => i),
        1,
      ),
    );
    g.instanceCount = many;
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.#u,
        vertexShader: `${NOISE}attribute float i;uniform float time,run,ice,gas;varying vec2 q;varying float A;void main(){q=uv-.5;float moves=(1.-ice)*(1.-gas);vec3 c;float size;${move}
 vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*size;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `${NOISE}uniform float show,time;varying vec2 q;varying float A;void main(){float d=length(q)*2.;${colour}}`,
      }),
    );
    mesh.renderOrder = 6;
    return mesh;
  }
  /** One picture on. */
  step(dt: number, { t, show, calm, ice = 0, gas = 0, lens = LOW }: Water) {
    this.group.visible = show > 0.01 && (t > 0 || calm);
    const u = this.#u;
    u.show.value = show;
    this.#runs = this.group.visible ? this.#runs + dt * (1 - ice) : 0;
    u.ice.value = ice;
    u.gas.value = gas;
    u.lens.value = lens;
    for (const o of this.#spray) o.visible = ice < 1 && gas < 1;
    this.#cloud.visible = gas > 0;
    u.time.value = calm ? 3 : this.#runs;
    u.run.value = calm ? 3 : Math.min(1, (t / DROPS) ** 1.7) + Math.max(0, t - DROPS) * 0.35;
    u.wide.value = calm ? 1.07 : 0.35 + 0.72 * T.MathUtils.smootherstep(t, 0, 2.4);
  }
  dispose() {
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
const ACROSS = `${num(X)}+(hh(vec2(i,1.))-.5)*${num(HALF * 2)}`;
const MIST = [
  `float r=hh(vec2(i,3.)),l=fract(time*(.28+.2*r)+hh(vec2(i,7.)));c=vec3(${ACROSS}*1.,.2+l*(1.2+2.2*r),${num(Z + 2.1)}+hh(vec2(i,5.))*1.4+l*1.3);A=sin(l*3.1416)*(.1+.16*r)*smoothstep(.9,1.05,run)*moves;size=1.3+3.*l;`,
  "gl_FragColor=vec4(.86,.95,1.,smoothstep(1.,.1,d+.3*vn(q*4.+time))*A*show);",
] as const;
const DROPLETS = [
  `float r=hh(vec2(i,2.)),l=fract(time*(.9+.5*r)+hh(vec2(i,9.))),s=l*1.05;c=vec3(${ACROSS}+(hh(vec2(i,4.))-.5)*3.*s,.05+(3.+3.4*hh(vec2(i,6.)))*s-4.9*s*s,${num(Z + 1.8)}+(.6+2.6*hh(vec2(i,8.)))*s);A=smoothstep(0.,.05,c.y)*smoothstep(.95,1.05,run)*moves;size=.07+.08*r;`,
  "gl_FragColor=vec4(.92,.98,1.,smoothstep(1.,.3,d)*A*show*.85);",
] as const;
/** The vapour itself isn't seen. Over the roof it is colder, and it turns into small drops: a cloud. */
const CLOUD = [
  `float r=hh(vec2(i,13.)),l=fract(time*(.07+.05*r)+hh(vec2(i,17.))),w=(i+.5)/13.-1.;c=vec3(${num(X)}+w*(4.2+3.4*l)+sin(time*.5+i)*.5,10.+7.*l+1.2*hh(vec2(i,15.)),${num(Z)}+.9+hh(vec2(i,19.))*1.5);A=sin(l*3.1416)*(.3+.2*r)*gas;size=4.2+4.6*l;`,
  "float n=vn(q*3.+time*.15+A*9.)*.5+vn(q*8.-time*.2)*.3;gl_FragColor=vec4(mix(vec3(.72,.72,.9),vec3(1.,.97,.98),smoothstep(-.4,.5,q.y+n*.4)),smoothstep(1.,.15,d+n*.6)*A*show);",
] as const;
