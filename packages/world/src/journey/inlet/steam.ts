import * as T from "three";

const MANY = 90;
const vertexShader = `attribute vec3 at;attribute vec4 as;varying vec2 v;varying float k,own;
void main(){v=position.xy*2.;k=as.y;own=as.z;float a=as.w;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy;vec4 p=modelViewMatrix*vec4(at,1.);p.xy+=q*as.x;gl_Position=projectionMatrix*p;}`;
// A piece of steam: thick where it came from, and then wider, torn and thin. The light of the sky is in it.
const fragmentShader = `uniform vec3 dim;varying vec2 v;varying float k,own;
float luck(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(luck(i),luck(i+vec2(1,0)),f.x),mix(luck(i+vec2(0,1)),luck(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(v);if(r>1.||k<=0.||k>=1.)discard;vec2 q=v*1.7+own*17.;
 float s=soft(q+k*.8)*.6+soft(q*2.3-k)*.4,a=smoothstep(1.,.15,r+.5*(s-.5))*smoothstep(0.,.14,k)*(1.-k)*(1.-k)*smoothstep(.2+.35*k,.75,s+.3*(1.-r));
 vec3 c=mix(vec3(.74,.83,.92),vec3(1.,.99,.96),smoothstep(-.6,.8,v.y+.6*(s-.5)));if(a<.004)discard;gl_FragColor=vec4(c*dim,a*.62);
 #include <colorspace_fragment>
}`;

/** Steam, and smoke: pieces that rise, get wide and melt away. It is in the measure of the group that it is in. */
export class Steam {
  readonly mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  readonly #all = Array.from({ length: MANY }, () => ({
    at: new T.Vector3(),
    v: new T.Vector3(),
    age: 1,
    lives: 1,
    size: 0,
    own: Math.random(),
    turn: 0,
  }));
  readonly #flat = new T.PlaneGeometry(1, 1);
  #next = 0;
  #owed = 0;

  constructor(dim: T.Color, order: number) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", this.#flat.getAttribute("position"));
    g.setIndex(this.#flat.getIndex());
    for (const [name, n] of [
      ["at", 3],
      ["as", 4],
    ] as const) {
      const a = new T.InstancedBufferAttribute(new Float32Array(MANY * n), n);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
    }
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { dim: { value: dim } },
      vertexShader,
      fragmentShader,
    });
    this.mesh = new T.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  /** One piece more. `size` is how wide it is at first. */
  puff(at: T.Vector3, v: T.Vector3, size: number, lives: number) {
    const p = this.#all[this.#next];
    this.#next = (this.#next + 1) % MANY;
    if (!p) return;
    p.at.copy(at);
    p.v.copy(v);
    Object.assign(p, { age: 0, lives, size, turn: Math.random() * 6.3 });
  }
  /** So many pieces come in a second, each from where `from` says. */
  rises(dt: number, many: number, from: () => { at: T.Vector3; v: T.Vector3; size: number; lives: number }) {
    this.#owed = many > 0 ? this.#owed + dt * many : 0;
    for (; this.#owed >= 1; this.#owed--) {
      const { at, v, size, lives } = from();
      this.puff(at, v, size, lives);
    }
  }
  step(dt: number) {
    const [at, as] = ["at", "as"].map((n) => this.mesh.geometry.getAttribute(n)) as [
      T.InstancedBufferAttribute,
      T.InstancedBufferAttribute,
    ];
    this.#all.forEach((p, i) => {
      p.age = Math.min(1, p.age + dt / p.lives);
      p.at.addScaledVector(p.v, dt);
      p.v.multiplyScalar(Math.exp(-dt * 0.5));
      at.setXYZ(i, p.at.x, p.at.y, p.at.z);
      as.setXYZW(
        i,
        p.size * (1 + 2.1 * Math.sqrt(p.age)),
        p.age,
        p.own,
        p.turn + p.age * (p.own - 0.5) * 1.6,
      );
    });
    at.needsUpdate = as.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.#flat.dispose();
  }
}
