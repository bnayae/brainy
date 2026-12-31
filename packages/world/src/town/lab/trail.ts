// A thin broken line of light in the ground that shows the way through a street. It is a ribbon of its own, so its curve is smooth and the ground costs nothing more.
import * as T from "three";
import type { LabUniforms, Trail } from "./data";

export function trail({ points, colours, low }: Trail & Pick<LabUniforms, "low">) {
  const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0.012, z))),
    long = curve.getLength(),
    n = Math.ceil(long / 0.35),
    wide = 0.9,
    P: number[] = [],
    Q: number[] = [],
    C: number[] = [],
    I: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = curve.getPointAt(t),
      d = curve.getTangentAt(t),
      k = t * (colours.length - 1),
      j = Math.min(colours.length - 2, Math.floor(k)),
      c = (colours[j] ?? []).map((v, m) => v + ((colours[j + 1]?.[m] ?? v) - v) * (k - j));
    for (const s of [-1, 1]) {
      P.push(p.x - d.z * s * wide, p.y, p.z + d.x * s * wide);
      Q.push(s * wide, t * long);
      C.push(...c);
    }
    if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
  g.setAttribute("q", new T.Float32BufferAttribute(Q, 2));
  g.setAttribute("c", new T.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { low },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: T.AdditiveBlending,
      vertexShader:
        "attribute vec2 q;attribute vec3 c;varying vec2 u;varying vec3 k,w;void main(){u=q;k=c;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 u;varying vec3 k,w;uniform float low;void main(){if(low>-1.)discard;float far=abs(u.x),s=abs(fract(u.y/1.24)-.5)*1.24,x=max(far-.042,s-.47),o=length(vec2(max(0.,far-.042),max(0.,s-.47))),a=max(.010,(fwidth(u.x)+fwidth(u.y))*.6);
 vec3 c=k*smoothstep(a,-a,x)+vec3(.85)*smoothstep(a,-a,x+.022)*.6+k*(exp(-o*o*46.)*.30+exp(-far*far*9.)*.12)*smoothstep(.9,.5,far);gl_FragColor=vec4(c*exp(-max(0.,distance(w,cameraPosition)-16.)*.010),1.);}`,
    }),
  );
  m.renderOrder = 1;
  return m;
}
