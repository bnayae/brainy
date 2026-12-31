// Glass tubes full of light: a white heart, its colour at the edge, and what it throws on the board behind it.
import * as T from "three";
import type { LabUniforms, Neon, Three } from "./data";

export function neon({ tubes, bubbles, out, back, time, low }: Neon & Pick<LabUniforms, "time" | "low">) {
  const [P, N, C, I, hP, hQ, hC, hI] = Array.from({ length: 8 }, (): number[] => []) as [
    number[],
    number[],
    number[],
    number[],
    number[],
    number[],
    number[],
    number[],
  ];
  const O = new T.Vector3(...out);
  const SIDES = 8;
  const add = (list: Three[], c: Three, r: number, own: number) => {
    const n0 = P.length / 3,
      L = list.map((p) => new T.Vector3(...p));
    // round ends: the tube goes on for half its thickness, closing
    const spot = (i: number) => (L[Math.min(L.length - 1, Math.max(0, i))] as T.Vector3).clone();
    const way = (i: number) =>
      spot(i + 1)
        .sub(spot(i - 1))
        .normalize();
    type Ring = [p: T.Vector3, d: T.Vector3, w: number, a: number];
    const rings: Ring[] = [];
    const cap = (p: T.Vector3, d: T.Vector3, sign: number) =>
      [0.95, 0.6].map(
        (a): Ring => [p.clone().addScaledVector(d, sign * r * a), d, Math.sqrt(1 - a * a), sign * a],
      );
    rings.push(...cap(spot(0), way(0), -1));
    L.forEach((p, i) => {
      rings.push([p, way(i), 1, 0]);
    });
    rings.push(...cap(spot(L.length), way(L.length - 1), 1).reverse());
    rings.forEach(([p, d, w, a], i) => {
      const side = new T.Vector3().crossVectors(d, O).normalize();
      for (let k = 0; k < SIDES; k++) {
        const t = (k / SIDES) * Math.PI * 2,
          n = side
            .clone()
            .multiplyScalar(Math.cos(t))
            .addScaledVector(O, Math.sin(t))
            .multiplyScalar(w)
            .addScaledVector(d, a);
        P.push(p.x + (n.x - d.x * a) * r, p.y + (n.y - d.y * a) * r, p.z + (n.z - d.z * a) * r);
        N.push(n.x, n.y, n.z);
        C.push(...c, own);
        if (i) {
          const u = n0 + (i - 1) * SIDES + k,
            v = n0 + (i - 1) * SIDES + ((k + 1) % SIDES);
          I.push(u, v, u + SIDES, v, v + SIDES, u + SIDES);
        }
      }
    });
  };
  // every piece of a tube lights the board by how far a place is from it, so ends and corners come out round
  const halo = (list: Three[], c: Three, sign: number) => {
    const L = list.map((p) => new T.Vector3(...p).addScaledVector(O, -back * sign)),
      wide = 0.62;
    for (let i = 1; i < L.length; i++) {
      const start = L[i - 1] as T.Vector3,
        d = (L[i] as T.Vector3).clone().sub(start),
        long = d.length(),
        n0 = hP.length / 3;
      d.normalize();
      const s = new T.Vector3().crossVectors(d, O);
      for (const [u, v] of [
        [-wide, -wide],
        [long + wide, -wide],
        [long + wide, wide],
        [-wide, wide],
      ] as const) {
        const p = start.clone().addScaledVector(d, u).addScaledVector(s, v);
        hP.push(p.x, p.y, p.z);
        hQ.push(u, v, long);
        hC.push(...c);
      }
      hI.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
    }
  };
  // the front and the back of the sign look opposite ways
  const mid = new T.Vector3();
  for (const [, , , , p] of tubes) mid.add(new T.Vector3(...(p[0] as Three)));
  mid.divideScalar(tubes.length);
  tubes.forEach(([r, g, b, thick, p], i) => {
    add(p, [r, g, b], thick, (i * 0.37) % 1);
    halo(p, [r, g, b], Math.sign(new T.Vector3(...(p[0] as Three)).sub(mid).dot(O)) || 1);
  });
  for (const [x, y, z, r] of bubbles)
    add(
      [
        [x - 0.001, y, z],
        [x + 0.001, y, z],
      ],
      [1, 0.74, 0.16],
      r,
      0,
    );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(N, 3));
  g.setAttribute("c", new T.Float32BufferAttribute(C, 4));
  g.setIndex(I);
  const glass = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { time, low },
      side: T.DoubleSide,
      vertexShader:
        "attribute vec4 c;varying vec4 k;varying vec3 n,e,w;void main(){k=c;w=position;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "uniform float time,low;varying vec4 k;varying vec3 n,e,w;void main(){if(w.y<low)discard;float f=abs(dot(normalize(n),normalize(e))),h=smoothstep(.45,.98,f),s=.97+.03*sin(time*31.+k.a*40.);vec3 c=mix(k.rgb*(.62+.55*f),mix(k.rgb,vec3(1.),.80),h);gl_FragColor=vec4(c*s,1.);}",
    }),
  );
  const q = new T.BufferGeometry();
  q.setAttribute("position", new T.Float32BufferAttribute(hP, 3));
  q.setAttribute("q", new T.Float32BufferAttribute(hQ, 3));
  q.setAttribute("c", new T.Float32BufferAttribute(hC, 3));
  q.setIndex(hI);
  const light = new T.Mesh(
    q,
    new T.ShaderMaterial({
      uniforms: { low },
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      // where two pieces meet only the stronger one counts, or a corner would burn out
      blending: T.CustomBlending,
      blendEquation: T.MaxEquation,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      vertexShader:
        "attribute vec3 q,c;varying vec3 x,k,w;void main(){x=q;k=c;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "uniform float low;varying vec3 x,k,w;void main(){if(w.y<low)discard;float r=length(vec2(max(max(-x.x,x.x-x.z),0.),x.y))/.62;gl_FragColor=vec4((k*.62+.06)*exp(-r*r*5.)*smoothstep(1.,.55,r),1.);}",
    }),
  );
  light.renderOrder = 1;
  return [glass, light];
}
