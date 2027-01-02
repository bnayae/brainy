import * as T from "three";

export const NOISE = `float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.3+vn(p*4.3+9.)*.15;}`;

/** Where a flame stands, how wide and high it is, and whether it is the one of the furnace, that grows with the heat. */
export type Flame = [at: readonly [x: number, y: number, z: number], wide: number, high: number, big: 0 | 1];
/** All the flames in one mesh. Each one is a small picture that turns to whoever looks at it, and burns by itself. */
export function fire(flames: readonly Flame[], time: T.IUniform<number>, heat: T.IUniform<number>) {
  const g = new T.BufferGeometry();
  const at: number[] = [];
  const box: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  flames.forEach(([p, w, h, big], i) => {
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ] as const) {
      at.push(...p);
      box.push(a, b, w / 2, h);
      kind.push(big, i * 7.3);
    }
    const n = i * 4;
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("box", new T.Float32BufferAttribute(box, 4));
  g.setAttribute("kind", new T.Float32BufferAttribute(kind, 2));
  g.setIndex(index);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { time, heat },
      vertexShader: `attribute vec4 box;attribute vec2 kind;uniform float heat;varying vec2 q,k;void main(){q=box.xy;k=kind;
 float grow=mix(1.,.72+.5*heat,kind.x);vec2 d=normalize(cameraPosition.xz-position.xz+1e-4);
 vec3 p=position+vec3(d.y*q.x*box.z*mix(1.,.85+.2*heat,kind.x),q.y*box.w*grow,-d.x*q.x*box.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `precision highp float;varying vec2 q,k;uniform float time,heat;${NOISE}
void main(){float t=time*1.35+k.y;vec2 p=vec2(q.x*1.25,q.y*1.7);
 float up=fbm(p*1.6+vec2(k.y,-t*1.5)),lick=fbm(p*3.1+vec2(-k.y,-t*2.3));
 float x=q.x+(up-.5)*.75*q.y,edge=(1.-q.y)*.92+.06;edge*=smoothstep(-.02,.16,q.y)*.35+.65;
 float body=smoothstep(edge,edge*.25,abs(x))*smoothstep(1.02,.35,q.y+(lick-.35)*.75);
 float core=smoothstep(.45,.95,body*(1.15-q.y*.8));
 vec3 c=mix(vec3(.86,.22,.04),vec3(1.,.56,.12),smoothstep(.15,.6,body));c=mix(c,vec3(1.,.92,.62),core);
 float a=smoothstep(.06,.5,body)*mix(1.,.8+.2*heat,k.x);gl_FragColor=vec4(c*a,a*.72);}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}
