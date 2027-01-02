import * as T from "three";
import { fire, NOISE } from "../town/flame";
import { FILM } from "./light";

/** Light that one sees in the air itself: a shaft of day, and dust that drifts through it. */
export class Shaft {
  readonly mesh: T.Mesh<T.CylinderGeometry, T.ShaderMaterial>;
  readonly #much = { value: 1 };
  constructor(
    x: number,
    z: number,
    r: number,
    high: number,
    time: T.IUniform<number>,
    colour: [number, number, number],
  ) {
    this.mesh = new T.Mesh(
      new T.CylinderGeometry(r * 0.86, r * 1.28, high, 40, 1, true).translate(0, high / 2, 0),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: {
          time,
          much: this.#much,
          colour: { value: new T.Vector3(...colour) },
          high: { value: high },
        },
        vertexShader: `varying vec3 P,N;varying vec2 q;void main(){q=uv;vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;N=normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `precision highp float;varying vec3 P,N;varying vec2 q;uniform float time,much,high;uniform vec3 colour;${NOISE}
void main(){vec3 V=normalize(cameraPosition-P);float f=abs(dot(normalize(vec3(N.x,0.,N.z)),normalize(vec3(V.x,0.,V.z))));
 // Thick in the middle, and nothing at its rim. Rays of their own run down in it.
 float body=pow(f,2.4);float a=q.x*40.;
 float rays=.45+.55*vn(vec2(a*.8,time*.05))+.55*pow(vn(vec2(a*2.3+4.,time*.09)),3.);
 float cloud=.72+.5*fbm(vec2(q.x*14.+time*.03,q.y*3.-time*.06));
 float d=smoothstep(0.,.10,q.y)*.35+.65;
 float v=body*rays*cloud*d*mix(.30,1.,smoothstep(0.,1.,q.y))*much*.30;
 gl_FragColor=vec4(pow(colour*v,vec3(.72)),1.);}`,
      }),
    );
    this.mesh.position.set(x, 0, z);
    this.mesh.renderOrder = 5;
  }
  set much(v: number) {
    this.#much.value = v;
    this.mesh.visible = v > 0.01;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** The glow around every lamp, and the small flame in it. */
export class Glows {
  readonly mesh: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #power: T.BufferAttribute;
  constructor(at: readonly (readonly [number, number, number])[], far: number, time: T.IUniform<number>) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at.flat(), 3));
    this.#power = new T.Float32BufferAttribute(new Float32Array(at.length).fill(1), 1);
    g.setAttribute("power", this.#power);
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { time, high: { value: 800 }, far: { value: far } },
        vertexShader: `attribute float power;uniform float high,far,time;varying float m;void main(){vec4 v=modelViewMatrix*vec4(position,1.);
 m=power*(1.+.05*sin(time*9.+position.x*7.)+.04*sin(time*13.3+position.z*5.));v.xyz*=1.-.12/max(.3,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=min(far*projectionMatrix[1][1]*high/-v.z,high*.9);}`,
        fragmentShader: `precision highp float;varying float m;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;
 // A flame as long as a finger, white in its heart, and two soft rings of light around it.
 vec2 f=vec2(p.x*(1.+p.y*2.),p.y)*vec2(1.5,.95);float flame=exp(-pow(length(f)*19.,2.));
 float halo=exp(-r*9.)*.62+exp(-r*3.6)*.17*(1.-r);
 vec3 c=vec3(1.,.93,.72)*flame*1.5+vec3(1.,.55,.20)*halo;
 gl_FragColor=vec4(c*m,1.);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }
  set(i: number, power: number) {
    if (this.#power.getX(i) === power) return;
    this.#power.setX(i, power);
    this.#power.needsUpdate = true;
  }
  /** `high`: how many real pixels high the picture is. */
  step(high: number) {
    (this.mesh.material.uniforms.high as T.IUniform<number>).value = high / 2;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A fire in a basket of iron: flames, sparks that go up the shaft, and the warm air over it. */
export class Hearth {
  readonly group = new T.Group();
  readonly #heat = { value: 0 };
  readonly #sparks: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  #much = 0;
  constructor(x: number, z: number, time: T.IUniform<number>) {
    const flames = fire(
      [
        [[x, 0.92, z], 0.85, 1.25, 1],
        [[x - 0.17, 0.9, z + 0.1], 0.55, 0.85, 1],
        [[x + 0.19, 0.9, z + 0.06], 0.52, 0.95, 1],
        [[x + 0.03, 0.88, z + 0.22], 0.5, 0.62, 1],
      ],
      time,
      this.#heat,
    );
    const n = 46;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute(
      "k",
      new T.Float32BufferAttribute(
        Array.from({ length: n * 2 }, (_, i) => (Math.sin(i * 127.1) * 43758.5) % 1).map(Math.abs),
        2,
      ),
    );
    this.#sparks = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { time, heat: this.#heat, high: { value: 800 }, foot: { value: new T.Vector3(x, 1.1, z) } },
        vertexShader: `attribute vec2 k;uniform float time,heat,high;uniform vec3 foot;varying float a;void main(){float t=fract(time*(.16+.16*k.y)+k.x);float w=k.x*40.;
 vec3 p=foot+vec3(sin(w+t*7.+k.y*9.)*(.16+.42*t),t*(3.2+3.5*k.y),cos(w*1.7+t*6.)*(.16+.42*t));a=smoothstep(0.,.06,t)*pow(1.-t,1.3)*heat*(.6+.4*sin(time*20.+w));
 vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(1.5,.026*projectionMatrix[1][1]*high/-v.z);}`,
        fragmentShader: `precision mediump float;varying float a;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(vec3(1.,.52,.16)*smoothstep(1.,.1,r)*a*1.4,1.);}`,
      }),
    );
    this.#sparks.frustumCulled = false;
    this.#sparks.renderOrder = 7;
    this.group.add(flames, this.#sparks);
    this.much = 0;
  }
  get much() {
    return this.#much;
  }
  set much(v: number) {
    this.#much = v;
    this.#heat.value = v;
    this.group.visible = v > 0.02;
    this.group.scale.set(1, 1, 1);
    const flames = this.group.children[0] as T.Mesh;
    flames.visible = v > 0.05;
  }
  step(high: number) {
    (this.#sparks.material.uniforms.high as T.IUniform<number>).value = high / 2;
  }
  dispose() {
    for (const o of this.group.children as T.Mesh[]) {
      o.geometry.dispose();
      (o.material as T.Material).dispose();
    }
  }
}

/** Dust, which one sees only where light falls on it. The wind takes it along. */
export class Dust {
  readonly mesh: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #drift = { value: new T.Vector3() };
  #wants = new T.Vector3();
  #speed = new T.Vector3();
  constructor(
    time: T.IUniform<number>,
    shaft: T.Vector3,
    lamps: readonly (readonly [number, number, number])[],
  ) {
    const n = 260;
    const g = new T.BufferGeometry();
    const hash = (i: number) => Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1);
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: n * 3 }, (_, i) => hash(i + 1)),
        3,
      ),
    );
    const l = [...lamps.slice(0, 5)];
    while (l.length < 5) l.push([0, -99, 0]);
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: {
          time,
          high: { value: 800 },
          drift: this.#drift,
          shaft: { value: shaft },
          lamps: { value: l.map((p) => new T.Vector3(...p)) },
        },
        vertexShader: `uniform float time,high;uniform vec3 drift,shaft,lamps[5];varying vec3 c;void main(){vec3 s=vec3(12.,6.5,15.);
 vec3 p=fract(position+drift/s+vec3(.012*sin(time*.21+position.y*30.),.010*sin(time*.17+position.x*40.)-time*.0016,.012*cos(time*.19+position.z*35.)))*s+vec3(-6.,.1,-7.);
 // Many of them float where the day comes down.
 if(position.x<.42){float a=position.z*40.,r=1.5*sqrt(position.x/.42);p=vec3(shaft.x+cos(a+time*.05)*r,fract(position.y-time*.012)*7.5,shaft.z+sin(a+time*.05)*r);}
 float d=length(p.xz-shaft.xz);c=vec3(.42,.66,1.)*.85*smoothstep(1.9,.9,d);
 for(int i=0;i<5;i++){vec3 l=lamps[i]-p;c+=vec3(1.,.60,.27)*.34/(.35+dot(l,l));}
 vec4 v=viewMatrix*vec4(p,1.);c*=(.55+.45*sin(time*.9+position.x*90.))*smoothstep(.5,1.6,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp(.013*(.6+position.y)*projectionMatrix[1][1]*high/-v.z,1.2,14.);}`,
        fragmentShader: `precision mediump float;varying vec3 c;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(c*smoothstep(1.,.0,r)*.8,1.);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** Where the wind takes it, in metres a second. */
  blow(x: number, y: number, z: number) {
    this.#wants.set(x, y, z);
  }
  step(dt: number, high: number) {
    this.#speed.lerp(this.#wants, 1 - Math.exp(-dt * 0.9));
    this.#drift.value.addScaledVector(this.#speed, dt);
    (this.mesh.material.uniforms.high as T.IUniform<number>).value = high / 2;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** What hides in one of the tunnels. It has no colour, and is painted here only so that one sees where it is. */
export class Gas {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly much = { value: 0 };
  /** How far the wind has pushed it out, from 0 to 1. */
  readonly gone = { value: 0 };
  /** Before which tunnel: x, z, and how far it bends. */
  readonly #at = { value: new T.Vector3() };
  constructor(time: T.IUniform<number>) {
    const at: number[] = [];
    const k: number[] = [];
    const index: number[] = [];
    for (let i = 0; i < 13; i++) {
      const t = i / 12;
      const a = i * 2.4;
      const p = [Math.cos(a) * 0.32, 0.55 + 0.45 * Math.sin(a * 1.3) + 0.45, 0.4 - t * 6.5];
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const) {
        // biome-ignore format: in a line
        at.push(...p);
        k.push(u, v, i, t);
      }
      const n = i * 4;
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("k", new T.Float32BufferAttribute(k, 4));
    g.setIndex(index);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time, much: this.much, gone: this.gone, at: this.#at },
        vertexShader: `attribute vec4 k;uniform float time,gone;uniform vec3 at;varying vec4 j;varying float f;void main(){j=k;vec3 p=position+vec3(at.x+at.z*k.w*1.1,0.,at.y);float g=clamp(gone*1.7-(1.-k.w)*.7,0.,1.);p.z-=g*7.;p.y+=g*.5+.08*sin(time*.5+k.z);p.x+=.10*sin(time*.37+k.z*2.);f=1.-smoothstep(.2,1.,g);
 vec4 v=viewMatrix*vec4(p,1.);v.xy+=k.xy*(1.15+.15*sin(k.z*3.));gl_Position=projectionMatrix*v;}`,
        fragmentShader: `precision highp float;varying vec4 j;varying float f;uniform float time,much;${NOISE}${FILM}
void main(){vec2 p=j.xy;float r=length(p);float n=fbm(p*1.7+vec2(j.z*5.1,-time*.10))*.65+fbm(p*3.6+vec2(-time*.07,j.z*2.))*.5;
 float a=smoothstep(1.,.12,r)*smoothstep(.30,.85,n+.25*(1.-r))*.50*much*f;
 vec3 c=mix(vec3(.30,.17,.52),vec3(.72,.50,.95),smoothstep(.35,.95,n));gl_FragColor=vec4(c,a);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  hides({ x, z, bend }: { x: number; z: number; bend: number }) {
    this.#at.value.set(x, z, bend);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
