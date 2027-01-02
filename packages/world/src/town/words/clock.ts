import * as T from "three";

const QUAD =
  "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const INK = "vec3(.17,.1,.08)";

/** A clock that hangs in the air and runs back to what was, or on to what will be. */
export class Clock {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #u = { on: { value: 0 }, back: { value: 0 }, show: { value: 0 }, runs: { value: 0 } };
  shown = false;
  /** How fast it runs, in turns of the long hand a second. Less than 0: back. */
  speed = 0;
  #speed = 0;

  constructor(x: number, y: number, z: number, back: boolean) {
    this.#u.back.value = back ? -1 : 1;
    this.#u.on.value = 10 + 1 / 6;
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        uniforms: this.#u,
        vertexShader:
          "varying vec2 q;void main(){q=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*1.02;gl_Position=projectionMatrix*p;}",
        fragmentShader: `uniform float on,back,show,runs;varying vec2 q;
float hand(vec2 p,float turn,float l,float w){float a=turn*6.2831853;vec2 d=vec2(sin(a),cos(a));float h=clamp(dot(p,d),-.06,l);return length(p-d*h)-w;}
void main(){float f=fwidth(q.x)*1.2,r=length(q);vec4 o=vec4(0.);
 float face=smoothstep(f,-f,r-.62);
 o=mix(o,vec4(${INK},1.),face);
 o=mix(o,vec4(1.,.965,.87,1.),smoothstep(f,-f,r-.555));
 float g=atan(q.x,q.y)/6.2831853*12.,n=abs(fract(g+.5)-.5)/12.*6.2831853*r;
 float big=step(abs(fract(g/3.+.5)-.5)*3.,.5);
 o=mix(o,vec4(${INK},1.),smoothstep(f,-f,n-mix(.014,.026,big))*smoothstep(-f,f,r-mix(.46,.41,big))*smoothstep(f,-f,r-.52));
 o=mix(o,vec4(${INK},1.),smoothstep(f,-f,hand(q,on/12.,.27,.042)));
 o=mix(o,vec4(.86,.25,.2,1.),smoothstep(f,-f,hand(q,fract(on),.42,.026)));
 o=mix(o,vec4(${INK},1.),smoothstep(f,-f,r-.055));
 vec2 p=vec2(q.x*back,q.y);float a=atan(p.x,p.y);
 float arc=max(abs(r-.79)-.045,abs(a+.15)-1.05);
 vec2 e=p-.79*vec2(sin(.9),cos(.9)),d=vec2(cos(.9),-sin(.9)),m=vec2(d.y,-d.x);
 float x=dot(e,d),y=abs(dot(e,m)),tip=max(y*.82+x*.57-.16,-x);
 float w=min(arc,tip);
 o=mix(o,vec4(${INK},1.)*.9,(1.-o.a)*smoothstep(f,-f,w-.04));
 o=mix(o,vec4(1.,.82,.36,1.),smoothstep(f,-f,w)*step(.63,r));
 gl_FragColor=o*show;}`,
      }),
    );
    this.mesh.position.set(x, y, z);
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }
  step(dt: number, calm: boolean) {
    const k = calm ? 1 : 1 - Math.exp(-dt * 7);
    this.#speed += (this.speed - this.#speed) * k;
    const { on, show } = this.#u;
    on.value = (on.value + this.#speed * dt + 1200) % 12;
    show.value += ((this.shown ? 1 : 0) - show.value) * k;
    this.mesh.visible = show.value > 0.01;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** The line of time on the ground, from what was on the right to what will be on the left. */
export function line(x: number, z: number, long: number) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(long, 0.5).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: { far: { value: long } },
      vertexShader: QUAD,
      fragmentShader: `uniform float far;varying vec2 q;void main(){vec2 p=vec2(q.x*far,(q.y-.5)*.5);
 float s=max(abs(p.y)-.035,.3-p.x),h=max(abs(p.y)*.86+(.06-p.x)*.5,p.x-.36),d=min(s,h),f=fwidth(d)+.003;
 float a=smoothstep(f,-f,d)*smoothstep(0.,.9,far-p.x)*.92,k=smoothstep(f+.05,-f,d-.02)*smoothstep(0.,.9,far-p.x)*.45;
 gl_FragColor=vec4(vec3(1.,.95,.8)*a,max(a,k));}`,
    }),
  );
  mesh.position.set(x, 0.024, z);
  mesh.renderOrder = 1;
  return mesh;
}
