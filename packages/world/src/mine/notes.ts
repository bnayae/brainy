import * as T from "three";

const MOST = 8;
/** How long a note flies to its place, in seconds. */
const FLIES = 0.7;

/** Every note that she sang stays over her as a small golden sign, so that one can count the song also without hearing it. */
export class Notes {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  /** How one note looks. */
  readonly map: T.Texture;
  readonly #born = Array.from({ length: MOST }, () => -1);
  readonly #show = { value: new Float32Array(MOST) };
  readonly #way = { value: new Float32Array(MOST) };
  readonly #from = { value: new T.Vector3() };
  readonly #many = { value: 0 };
  #gone = 0;
  #goes = false;
  constructor() {
    const c = document.createElement("canvas");
    c.width = c.height = 96;
    const x = c.getContext("2d") as CanvasRenderingContext2D;
    const draw = (colour: string, blur: number) => {
      x.fillStyle = x.strokeStyle = colour;
      x.shadowColor = colour;
      x.shadowBlur = blur;
      x.lineWidth = 7;
      x.lineCap = "round";
      x.beginPath();
      x.ellipse(37, 67, 14, 10.5, -0.35, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.moveTo(49.5, 63);
      x.lineTo(49.5, 22);
      x.bezierCurveTo(54, 36, 69, 33, 66, 50);
      x.stroke();
    };
    draw("#ffb53a", 20);
    draw("#fff1c4", 0);
    const map = new T.CanvasTexture(c);
    this.map = map;
    map.colorSpace = T.NoColorSpace;
    const k: number[] = [];
    const index: number[] = [];
    for (let i = 0; i < MOST; i++) {
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) k.push(u as number, v as number, i); // biome-ignore format: in a line
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(k, 3));
    g.setIndex(index);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          map: { value: map },
          show: this.#show,
          way: this.#way,
          from: this.#from,
          many: this.#many,
          high: { value: 0.5 },
          size: { value: 0.1 },
          time: { value: 0 },
        },
        vertexShader: `uniform vec3 from;uniform float show[${MOST}],way[${MOST}],many,high,size,time;varying vec2 q;varying float a;
void main(){int i=int(position.z+.5);float n=position.z,w=way[i];q=position.xy;a=show[i];vec4 v=viewMatrix*vec4(from,1.);
 float wide=min(8.,many);float x=(mod(n,8.)-(wide-1.)*.5)*size*.94;
 vec2 to=vec2(x,high-.030*(x*x)/(size*size*3.)+.010*sin(time*2.2+n));
 float e=w*w*(3.-2.*w);v.xy+=to*e+vec2(.05*sin(w*9.+n),0.)*(1.-e);
 v.xy+=(position.xy-.5)*size*(.35+.65*e+.5*sin(3.1416*w)*.5);v.z+=.25;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `precision mediump float;varying vec2 q;varying float a;uniform sampler2D map;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*a);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }
  /** So many are going to come, so that the row is in the middle from the first one on. */
  begin(many: number) {
    this.#many.value = many;
    this.#born.fill(-1);
    this.#goes = false;
    this.#gone = 0;
  }
  add(i: number) {
    if (i < MOST) this.#born[i] = 0;
  }
  clear() {
    this.#goes = true;
  }
  /** `from`: where she is, in the world. `near`: how big they are. */
  step(dt: number, from: T.Vector3, near = 1) {
    this.#from.value.copy(from);
    const u = this.mesh.material.uniforms as Record<"size" | "high" | "time", T.IUniform<number>>;
    u.size.value = 0.1 * near;
    u.high.value = 0.5 + 0.06 * near;
    u.time.value += dt;
    if (this.#goes) this.#gone = Math.min(1, this.#gone + dt / 0.5);
    let any = false;
    this.#born.forEach((b, i) => {
      if (b >= 0) this.#born[i] = b + dt;
      const t = Math.min(1, Math.max(0, (this.#born[i] as number) / FLIES));
      this.#way.value[i] = t;
      this.#show.value[i] = b < 0 ? 0 : Math.min(1, t * 5) * (1 - this.#gone);
      any ||= (this.#show.value[i] as number) > 0.01;
    });
    this.mesh.visible = any;
  }
  dispose() {
    (this.mesh.material.uniforms.map as T.IUniform<T.Texture>).value.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** How long a broken note is seen, in seconds. */
const BREAKS = 1.7;
/**
 * A note that didn't come out: it rises a little, loses its gold, breaks in two and falls. It is smaller than those one
 * counts and never stays, so nobody counts it.
 */
export class Broken {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #t = { value: 9 };
  readonly #from = { value: new T.Vector3() };
  readonly #size = { value: 0.1 };
  constructor(map: T.Texture) {
    const g = new T.BufferGeometry();
    const k: number[] = [];
    for (const half of [0, 1]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) k.push(u as number, v as number, half); // biome-ignore format: in a line
    g.setAttribute("position", new T.Float32BufferAttribute(k, 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: { map: { value: map }, t: this.#t, from: this.#from, size: this.#size },
        vertexShader: `uniform vec3 from;uniform float t,size;varying vec2 q;varying float half_;
void main(){q=position.xy;half_=position.z;float side=half_*2.-1.,up=1.-exp(-t*5.),apart=smoothstep(.34,.60,t),falls=max(t-.42,0.);
 vec2 p=(position.xy-.5)*size*1.25;float a=side*(.5*apart+1.5*falls);p=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a));
 vec4 v=viewMatrix*vec4(from,1.);v.xy+=p+vec2(side*size*(.10*apart+.34*falls)+.012*sin(t*40.)*(1.-apart),size*.95*up-1.6*size*falls*falls*1.9);v.z+=.26;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `precision highp float;varying vec2 q;varying float half_;uniform sampler2D map;uniform float t;
void main(){vec4 c=texture2D(map,q);float cut=.50+.07*sin(q.x*26.)+.16*(q.x-.5);if((q.y>cut)!=(half_>.5))discard;
 float g=dot(c.rgb,vec3(.33)),pale=smoothstep(.15,.50,t);vec3 k=mix(c.rgb,vec3(.74,.70,.98)*(.34+.85*g),pale);gl_FragColor=vec4(k,c.a*smoothstep(0.,.08,t)*smoothstep(${BREAKS.toFixed(2)},${(BREAKS - 0.5).toFixed(2)},t));}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    this.mesh.visible = false;
  }
  burst() {
    this.#t.value = 0;
  }
  step(dt: number, from: T.Vector3, near = 1) {
    if (this.#t.value === 0) this.#from.value.copy(from);
    this.#t.value += dt;
    this.#size.value = 0.1 * near;
    this.mesh.visible = this.#t.value < BREAKS;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
