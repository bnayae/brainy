import * as T from "three";

const N = 92;
/** The whole way of the water, in small dots of light, and a light that goes along it. */
export function loop(time: T.IUniform<number>) {
  const at = new T.BufferAttribute(new Float32Array(N * 3), 3);
  const g = new T.BufferGeometry();
  g.setAttribute("position", at);
  g.setAttribute(
    "along",
    new T.Float32BufferAttribute(
      Float32Array.from({ length: N }, (_, i) => i / (N - 1)),
      1,
    ),
  );
  const u = { time, seen: { value: 0 }, high: { value: 1 }, still: { value: 0 } };
  const dots = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: u,
      vertexShader: `attribute float along;uniform float time,seen,high,still;varying float k,b,last;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
  float d=fract(along-time*.11);b=still>.5?0.:smoothstep(.10,0.,1.-d)+smoothstep(.02,0.,d);k=smoothstep(along-.01,along+.01,seen*1.02);
  last=step(.995,along);gl_PointSize=high*(.0104+.006*b+.030*last);}`,
      fragmentShader: `varying float k,b,last;void main(){float r=length(gl_PointCoord-.5)*2.;float w=smoothstep(.62,.48,r);vec2 q=gl_PointCoord-.5;if(last>.5)w=smoothstep(.10,.06,abs(q.x-abs(q.y)*.85+.16))*step(abs(q.y),.34);float s=exp(-r*r*3.2)*.42*(1.-w);
  gl_FragColor=vec4(mix(vec3(.02,.09,.2),mix(vec3(1.),vec3(.80,.95,1.),b),w/max(w+s,.01)),(w+s)*k*smoothstep(1.,.9,r));}`,
    }),
  );
  dots.frustumCulled = false;
  dots.renderOrder = 6;
  const put = (points: readonly (readonly [number, number, number])[]) => {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      false,
      "centripetal",
    );
    // Evenly for whoever looks, and not in metres: what is far is small.
    const eye = new T.Vector3(0, 1.93, 4.9);
    const fine = curve.getPoints(600);
    let sum = 0;
    const far = fine.map((p, i) => {
      const q = fine[i - 1];
      if (q) sum += p.clone().sub(eye).angleTo(q.clone().sub(eye));
      return sum;
    });
    let k = 0;
    for (let i = 0; i < N; i++) {
      const goal = (i / (N - 1)) * sum;
      while (k < fine.length - 1 && (far[k] ?? 0) < goal) k++;
      const p = fine[k] as T.Vector3;
      at.setXYZ(i, p.x, p.y, p.z);
    }
    at.needsUpdate = true;
  };
  return { dots, u, put };
}
