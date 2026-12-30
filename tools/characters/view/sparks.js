// Sparks that shoot off a line of light: few, thin, quick, no two alike. Each one is a needle between where it is and where it was a moment ago.
// It starts white hot, stops fast in the air, gets shorter and goes out in the colour of the light. Needs only three.
import * as T from "three";

const r = Math.random,
  mix = (a, b, t) => a + (b - a) * t;
export class Sparks {
  constructor(parent, { count = 96, color = [0.62, 0.2, 1.55], least = 1.1 } = {}) {
    this.N = count;
    this.P = Array.from({ length: count }, () => ({
      p: new T.Vector3(0, -9, 0),
      o: new T.Vector3(),
      v: new T.Vector3(),
      l: 0,
      m: 1,
    }));
    this.i = 0;
    const g = new T.BufferGeometry(),
      B = (n, s) => {
        const a = new T.BufferAttribute(new Float32Array(count * 4 * s), s);
        a.setUsage(T.DynamicDrawUsage);
        g.setAttribute(n, a);
        return a.array;
      };
    this.g = g;
    this.a = B("position", 3);
    this.b = B("tail", 3);
    this.k = B("k", 4);
    const I = [];
    for (let i = 0; i < count; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    g.setIndex(I);
    this.res = { value: new T.Vector2(800, 800) };
    this.least = { value: least };
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: { res: this.res, least: this.least, color: { value: new T.Color(...color) } },
        vertexShader: `attribute vec3 tail;attribute vec4 k;uniform vec2 res;uniform float least;varying vec2 q;varying float heat,al;
void main(){vec4 a=projectionMatrix*viewMatrix*vec4(tail,1.),b=projectionMatrix*viewMatrix*vec4(position,1.);vec2 d=(b.xy/b.w-a.xy/a.w)*res*.5;float L=length(d);d=L>.01?d/L:vec2(1.,0.);
 float w=k.x*projectionMatrix[1][1]*res.y*.5/b.w,f=max(w,least);al=min(1.,.35+.65*w/f);heat=k.y;vec4 p=k.z>.5?b:a;q=vec2(k.z,k.w*2.-1.);float o=f*4.;p.xy+=(vec2(-d.y,d.x)*q.y*o+d*(k.z>.5?1.:-1.)*f*1.5)/res*2.*p.w;gl_Position=k.y>0.?p:vec4(0.,0.,2.,1.);}`,
        fragmentShader: `varying vec2 q;varying float heat,al;uniform vec3 color;void main(){float y=abs(q.y)*4.,w=max(.12,pow(q.x,.75)*smoothstep(1.,.93,q.x)*1.05);float c=1.-smoothstep(w*.55,w,y),g=exp(-y*y/(w*w*3.2+.25))*q.x;float h=heat*heat;
 vec3 v=mix(color*1.5,vec3(3.6,3.,3.9),smoothstep(.25,.85,heat*(.45+.55*q.x)))*c+color*g*.55;float a=al*min(1.,heat*3.)*mix(.35,1.,q.x);gl_FragColor=vec4(v*a,c*a*.35);}`,
      }),
    );
    this.mesh = m;
    m.frustumCulled = false;
    m.renderOrder = 7;
    parent.add(m);
  }
  /** n sparks from a point. dir and cone: where they go (cone 0 one way, 1 all around). speed, life and tail are [least, most] */
  emit(
    at,
    n,
    {
      dir = null,
      cone = 1,
      speed = [0.5, 3],
      life = [0.1, 0.3],
      tail = [0.02, 0.055],
      wide = 0.0011,
      drag = 6,
      fall = 1.5,
      up = 0,
    } = {},
  ) {
    for (let i = 0; i < n; i++) {
      const s = this.P[this.i++ % this.N],
        a = r() * 6.283,
        z = r() * 2 - 1,
        q = Math.sqrt(1 - z * z);
      s.v.set(q * Math.cos(a), z, q * Math.sin(a));
      if (dir) s.v.multiplyScalar(cone).add(dir).normalize();
      const e = r();
      s.v.multiplyScalar(mix(speed[0], speed[1], e * e * e * 0.8 + e * 0.2));
      s.v.y += up;
      s.p.copy(at);
      s.o.copy(at);
      s.m = s.l = mix(life[0], life[1], r() * r());
      s.t = mix(tail[0], tail[1], r());
      s.w = wide * mix(0.55, 1.35, r());
      s.d = drag * mix(0.7, 1.4, r());
      s.f = fall;
      s.h = mix(0.7, 1, r());
    }
  }
  /** one that runs in to a point and ends there */
  pull(from, to, time = 0.24, wide = 0.001) {
    const s = this.P[this.i++ % this.N];
    s.p.copy(from);
    s.o.copy(from);
    s.v
      .copy(to)
      .sub(from)
      .multiplyScalar(1 / time);
    s.m = s.l = time;
    s.t = 0.05 + r() * 0.05;
    s.w = wide * mix(0.6, 1.3, r());
    s.d = 0;
    s.f = 0;
    s.h = 0.55;
  }
  step(dt) {
    const { a, b, k } = this;
    let any = 0;
    for (let i = 0; i < this.N; i++) {
      const s = this.P[i],
        j = i * 12,
        c = i * 16;
      let H = 0;
      if (s.l > 0) {
        s.l -= dt;
        any = 1;
        s.v.multiplyScalar(Math.exp(-dt * s.d));
        s.v.y -= s.f * dt;
        s.p.addScaledVector(s.v, dt);
        if (s.p.y < 0.02 && s.v.y < 0) {
          s.p.y = 0.02;
          s.v.y *= -0.3;
        }
        const u = Math.max(0, s.l / s.m),
          V = s.v.length(),
          L = Math.min(V * s.t * (0.35 + 0.65 * u), s.p.distanceTo(s.o)),
          x = V > 1e-4 ? L / V : 0;
        H = s.h * u ** 0.8;
        const w = s.w * (0.45 + 0.55 * u);
        for (let e = 0; e < 4; e++) {
          a[j + e * 3] = s.p.x;
          a[j + e * 3 + 1] = s.p.y;
          a[j + e * 3 + 2] = s.p.z;
          b[j + e * 3] = s.p.x - s.v.x * x;
          b[j + e * 3 + 1] = s.p.y - s.v.y * x;
          b[j + e * 3 + 2] = s.p.z - s.v.z * x;
          k[c + e * 4] = w;
          k[c + e * 4 + 1] = H;
          k[c + e * 4 + 2] = e >> 1;
          k[c + e * 4 + 3] = e & 1;
        }
      } else if (k[c + 1] !== 0) for (let e = 0; e < 4; e++) k[c + e * 4 + 1] = 0;
    }
    this.mesh.visible = !!any || this.was;
    this.was = !!any;
    if (this.mesh.visible) for (const n of ["position", "tail", "k"]) this.g.attributes[n].needsUpdate = true;
  }
  clear() {
    for (const s of this.P) s.l = 0;
  }
}
