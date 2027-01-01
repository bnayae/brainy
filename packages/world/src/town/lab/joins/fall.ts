import * as T from "three";
import { NOISE } from "./noise";

/** Where the water comes over the roof: the middle part of the wall of the elements, which is lower than its two ends. */
export const ROOF = { x: -3.7, y: 13.3, z: -34.6, half: 4.2 } as const;
const { x: X, y: Y, z: Z, half: HALF } = ROOF;
/** Seconds until it reaches the ground. */
const DROPS = 1.75;
const num = (n: number) => n.toFixed(3);

const FALLS = `precision highp float;${NOISE}uniform float time,show,run,wide;varying vec2 q;varying vec3 p;
vec4 fall(vec2 u,float v){float x=abs(u.x-.5)*2.,e=vn(vec2(v*5.-time*2.3,x*1.5+u.x))*.2+vn(vec2(v*17.-time*6.,u.x*9.))*.07,side=smoothstep(wide,wide-.1,x+e),sp=pow(v+.04,.62);
 float a=vn(vec2(u.x*30.,sp*9.-time*3.1)),b=vn(vec2(u.x*85.,sp*16.-time*5.2)),c=vn(vec2(u.x*170.,sp*34.-time*9.)),s=a*.42+b*.36+c*.22;
 float body=smoothstep(.26,.72,s),front=smoothstep(run+.02,run-.05-.1*a,v),foam=smoothstep(.56,.8,s)+smoothstep(.8,1.,v+a*.15)*.5;
 vec3 o=mix(vec3(.09,.33,.5),vec3(.42,.76,.9),body);o=mix(o,vec3(.95,.99,1.),clamp(foam*.8+smoothstep(.06,0.,abs(run-v))*.8,0.,1.));return vec4(o,side*front*(.48+.46*body));}`;
const STANDS =
  "varying vec2 q;varying vec3 p;void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";

/**
 * Many molecules of water together are water: it comes over the roof, falls down the wall of the elements and runs over
 * the stones of the street. It is there only as long as somebody has just built it.
 */
export class Fall {
  readonly group = new T.Group();
  readonly #u = { time: { value: 0 }, show: { value: 0 }, run: { value: 0 }, wide: { value: 0 } };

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
        fragmentShader: `${FALLS}void main(){vec4 c=fall(q,1.-q.y);gl_FragColor=vec4(c.rgb,c.a*show);}`,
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
 float foam=smoothstep(2.6,.2,r-n*1.5)*smoothstep(.34,.62,n+.3-r*.1),line=smoothstep(.035,0.,abs(n-.55))*smoothstep(far,far-2.5,r)*smoothstep(9.,2.,r);
 vec3 c=mix(w.rgb*.72,vec3(.93,.98,1.),clamp(foam+line*.5,0.,1.));gl_FragColor=vec4(c,max(w.a*.62*smoothstep(11.,2.,d),max(foam*.92,line*.42))*reach*smoothstep(-.2,.3,d));}`,
      }),
    );
    ground.renderOrder = 2;
    this.group.add(ground, curtain, this.#air(36, MIST), this.#air(110, DROPLETS));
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
        vertexShader: `${NOISE}attribute float i;uniform float time,run;varying vec2 q;varying float A;void main(){q=uv-.5;vec3 c;float size;${move}
 vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*size;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `${NOISE}uniform float show,time;varying vec2 q;varying float A;void main(){float d=length(q)*2.;${colour}}`,
      }),
    );
    mesh.renderOrder = 6;
    return mesh;
  }
  /** `t`: seconds since the first drop. `show`: how much of it there is. `calm`: it is there, and doesn't move. */
  step(t: number, show: number, calm: boolean) {
    this.group.visible = show > 0.01 && (t > 0 || calm);
    const u = this.#u;
    u.show.value = show;
    u.time.value = calm ? 3 : t;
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
  `float r=hh(vec2(i,3.)),l=fract(time*(.28+.2*r)+hh(vec2(i,7.)));c=vec3(${ACROSS}*1.,.2+l*(1.2+2.2*r),${num(Z + 2.1)}+hh(vec2(i,5.))*1.4+l*1.3);A=sin(l*3.1416)*(.1+.16*r)*smoothstep(.9,1.05,run);size=1.3+3.*l;`,
  "gl_FragColor=vec4(.86,.95,1.,smoothstep(1.,.1,d+.3*vn(q*4.+time))*A*show);",
] as const;
const DROPLETS = [
  `float r=hh(vec2(i,2.)),l=fract(time*(.9+.5*r)+hh(vec2(i,9.))),s=l*1.05;c=vec3(${ACROSS}+(hh(vec2(i,4.))-.5)*3.*s,.05+(3.+3.4*hh(vec2(i,6.)))*s-4.9*s*s,${num(Z + 1.8)}+(.6+2.6*hh(vec2(i,8.)))*s);A=smoothstep(0.,.05,c.y)*smoothstep(.95,1.05,run);size=.07+.08*r;`,
  "gl_FragColor=vec4(.92,.98,1.,smoothstep(1.,.3,d)*A*show*.85);",
] as const;
