import * as T from "three";
import type { PlaceData } from "./data";
import { f, V } from "./light";

/** The same number for the same thing every time, between 0 and 1. */
const by = (i: number, k: number) => Math.abs((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1);

/** Small lights that drift over the grass. `height` is how many pixels high the picture is. */
export function flies(
  { count, area: [x0, x1, z0, z1], high: [low, top], colour }: NonNullable<PlaceData["flies"]>,
  time: T.IUniform<number>,
  height: T.IUniform<number>,
) {
  const at = Array.from({ length: count }, (_, i) => [
    x0 + by(i, 1) * (x1 - x0),
    low + by(i, 2) ** 1.6 * (top - low),
    z0 + by(i, 3) * (z1 - z0),
  ]).flat();
  const g = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(at, 3));
  const m = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time, h: height },
      vertexShader:
        "uniform float h,time;varying float k;void main(){float i=position.x*7.+position.z*3.;vec3 q=position+vec3(sin(time*.31+i)*.9,sin(time*.53+i*1.7)*.35,cos(time*.27+i*.6)*.9);k=.25+.75*smoothstep(-.2,.9,sin(time*1.3+i*5.));vec4 p=modelViewMatrix*vec4(q,1.);gl_PointSize=clamp(h*projectionMatrix[1][1]*.13/max(.1,-p.z),2.,h*.05);gl_Position=projectionMatrix*p;}",
      fragmentShader: `varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(${V(colour)},vec3(1.),smoothstep(.35,.0,r))*pow(max(0.,1.-r),1.8)*k,1.);}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

/** Leaves that come down slowly and turn as they fall, or snow. One that would pass right before the eye shrinks away. */
export function leaves(
  { count, area: [x0, x1, z0, z1], high, size = 0.085, colours }: NonNullable<PlaceData["leaves"]>,
  time: T.IUniform<number>,
) {
  const at: number[] = [];
  const corner: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < count; i++) {
    const n = i * 4;
    for (const [a, b] of [
      [-1, -0.55],
      [1, -0.55],
      [1, 0.55],
      [-1, 0.55],
    ] as const) {
      at.push(x0 + by(i, 1) * (x1 - x0), by(i, 2) * high, z0 + by(i, 3) * (z1 - z0));
      corner.push(a, b, by(i, 4));
      colour.push(...(colours[i % colours.length] ?? [1, 1, 1]));
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("corner", new T.Float32BufferAttribute(corner, 3));
  g.setAttribute("col", new T.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { time },
      vertexShader: `uniform float time;attribute vec3 corner,col;varying vec3 c;varying vec2 q;void main(){c=col;q=corner.xy;float s=corner.z*6.28,t=time*(.7+.4*corner.z),y=mod(position.y-t*.55,${f(high)}),a=t*1.6+s,b=.7*sin(t*1.3+s);if(y<.04){a=s;b=0.;}vec3 e=vec3(cos(a),b*.6,sin(a)),u=normalize(cross(e,vec3(sin(s+t),1.,cos(s))));vec3 p=vec3(position.x+sin(t*.9+s)*.7,max(y,.03),position.z+cos(t*.7+s*2.)*.6);p+=(e*corner.x+u*corner.y)*${f(size)}*smoothstep(1.4,2.8,-(viewMatrix*vec4(p,1.)).z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:
        "varying vec3 c;varying vec2 q;void main(){float r=abs(q.y)/(.55*(1.-q.x*q.x)+.02);if(r>1.)discard;gl_FragColor=vec4(c*(.72+.28*step(.12,abs(q.y)))*(r>.8?.6:1.),1.);}",
    }),
  );
  m.frustumCulled = false;
  return m;
}
