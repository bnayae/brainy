import * as T from "three";
import { type Air, NOISE } from "./paint";

const MOST = 190;
interface Drop {
  x: number;
  y: number;
  z: number;
  a: number;
  b: number;
  c: number;
  life: number;
  long: number;
}
/** The column of water that the whirlpool blows out: it streams up, and falls apart at its top. */
function jet(air: Air) {
  const g = new T.LatheGeometry(
    (
      [
        [1.5, 0],
        [0.95, 0.5],
        [0.72, 1.4],
        [0.74, 2.6],
        [1.0, 3.7],
        [1.6, 4.6],
        [2.3, 4.9],
        [2.9, 4.5],
      ] as const
    ).map(([a, b]) => new T.Vector2(a, b)),
    26,
  );
  const u = { ...air, blow: { value: 0 } };
  const m = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    uniforms: u,
    vertexShader:
      "uniform float blow,time;varying vec2 vU;varying vec3 vN,vP;void main(){vU=uv;vec3 p=position;p.y*=blow*(1.+.06*sin(time*11.+p.x*3.));p.xz*=.55+.45*blow;p.xz+=.10*uv.y*vec2(sin(time*7.+uv.y*6.),cos(time*6.+uv.y*5.));vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: `uniform float blow,time;varying vec2 vU;varying vec3 vN,vP;${NOISE}
void main(){vec2 q=vec2(vU.x*13.,vU.y*3.4-time*3.1);float a=vn(q)*.6+vn(q*vec2(2.3,1.9)+7.)*.4,e=abs(dot(normalize(vN),normalize(cameraPosition-vP))),hole=a-smoothstep(.45,1.05,vU.y)*.62-(1.-blow)*.5;if(hole<.10)discard;
 vec3 c=mix(vec3(.30,.62,.72),vec3(.97,.99,1.),smoothstep(.34,.56,a));c=mix(c,vec3(.10,.24,.36),max(smoothstep(.15,.11,hole)*.9,smoothstep(.24,.10,e)*.7));c=mix(c,vec3(1.,.80,.70),smoothstep(.2,.9,normalize(vN).z*-1.)*.35);gl_FragColor=vec4(c,.94);}`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.renderOrder = 4;
  mesh.visible = false;
  return { mesh, blow: u.blow };
}
/** Water in the air: what the whirlpool blows out, and splashes. */
export class Spray {
  readonly #jet: ReturnType<typeof jet>;
  /** All of it. The water shows none of it again. */
  readonly all: readonly T.Object3D[];
  readonly mesh: T.Points;
  /** How hard the whirlpool blows now. */
  blow = 0;
  readonly #at: T.BufferAttribute;
  readonly #much: T.BufferAttribute;
  readonly #high = { value: 800 };
  readonly #mid: readonly [number, number];
  readonly #drops: Drop[] = Array.from({ length: MOST }, () => ({
    x: 0,
    y: -9,
    z: 0,
    a: 0,
    b: 0,
    c: 0,
    life: 9,
    long: 1,
  }));
  #next = 0;
  #owed = 0;
  #seed = 7;

  constructor(x: number, z: number, air: Air) {
    this.#mid = [x, z];
    this.#jet = jet(air);
    this.#jet.mesh.position.set(x, 0.1, z);
    const g = new T.BufferGeometry();
    this.#at = new T.BufferAttribute(new Float32Array(MOST * 3), 3);
    this.#much = new T.BufferAttribute(new Float32Array(MOST), 1);
    g.setAttribute("position", this.#at);
    g.setAttribute("much", this.#much);
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { high: this.#high },
        vertexShader:
          "attribute float much;varying float k;uniform float high;void main(){k=much;vec4 q=modelViewMatrix*vec4(position,1.);gl_PointSize=min(90.,high*projectionMatrix[1][1]*(.05+.13*much)/max(.5,-q.z));gl_Position=projectionMatrix*q;}",
        // A drop as it is drawn here: white, with an edge.
        fragmentShader:
          "varying float k;void main(){if(k<=0.)discard;vec2 u=gl_PointCoord*2.-1.;float r=length(u);if(r>1.)discard;vec3 c=mix(vec3(.72,.88,.96),vec3(1.),smoothstep(.3,-.6,u.y));c=mix(c,vec3(.10,.22,.34),smoothstep(.74,.90,r));gl_FragColor=vec4(c,min(1.,k*2.2)*.92);}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.all = [this.mesh, this.#jet.mesh];
  }
  #chance() {
    this.#seed = (this.#seed * 16807) % 2147483647;
    return this.#seed / 2147483647;
  }
  #one(x: number, y: number, z: number, out: number, up: number, long: number) {
    const d = this.#drops[this.#next] as Drop;
    this.#next = (this.#next + 1) % MOST;
    const a = this.#chance() * Math.PI * 2;
    const r = out * (0.3 + 0.7 * this.#chance());
    Object.assign(d, {
      x: x + Math.cos(a) * r * 0.2,
      y,
      z: z + Math.sin(a) * r * 0.2,
      a: Math.cos(a) * r,
      b: up * (0.55 + 0.45 * this.#chance()),
      c: Math.sin(a) * r,
      life: 0,
      long,
    });
  }
  splash(x: number, y: number, z: number, big: number) {
    for (let i = 0; i < 22 + 16 * big; i++) this.#one(x, y, z, 1.7 * big, 4.2 * Math.sqrt(big), 1);
  }
  step(dt: number, _t: number, high: number) {
    this.#high.value = high;
    this.#jet.blow.value = this.blow;
    this.#jet.mesh.visible = this.blow > 0.02;
    this.#owed += dt * this.blow * 80;
    for (; this.#owed > 1; this.#owed--) this.#one(this.#mid[0], 3.6, this.#mid[1], 2.9, 6.5, 1.6);
    this.#drops.forEach((d, i) => {
      d.life += dt;
      const on = d.life < d.long && d.y > -0.6;
      if (on) {
        d.b -= 9.5 * dt;
        d.x += d.a * dt;
        d.y += d.b * dt;
        d.z += d.c * dt;
      }
      this.#at.setXYZ(i, d.x, on ? d.y : -9, d.z);
      this.#much.setX(i, on ? 1 - d.life / d.long : 0);
    });
    this.#at.needsUpdate = true;
    this.#much.needsUpdate = true;
  }
}
