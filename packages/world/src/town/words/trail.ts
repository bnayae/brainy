import * as T from "three";

const WIDE = 0.8;
/** So much of the way is left free at each end, in metres. */
const FROM = 0.4;

/** Arrows on the ground that run from one place to another, so that one sees where to go. */
export class Trail {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #u = { t: { value: 0 }, reach: { value: 1 }, show: { value: 0 } };
  #to: readonly [x: number, z: number] = [0, 0];
  #free = FROM;
  /** It is there, and comes and goes softly. */
  shown = false;

  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        uniforms: this.#u,
        vertexShader:
          "uniform float reach;varying vec2 q;void main(){q=vec2(position.x*2.,position.z*reach);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform float t,reach,show;varying vec2 q;
float arrow(float y,float w){float k=abs(fract(y)-.5)*.8,p=fwidth(y)*.8+.004;return smoothstep(w+p,w-p,k);}
void main(){float x=abs(q.x),y=(q.y+x*.2-t*.9)/.8;
 float side=smoothstep(.86,.78,x);
 float a=arrow(y,.1)*side,dark=arrow(y,.19)*smoothstep(1.,.7,x)*.68;
 float ends=smoothstep(0.,.5,q.y)*smoothstep(0.,.5,reach-q.y)*show;
 float b=max(a,dark)*ends;
 gl_FragColor=vec4(mix(vec3(.05,.06,.12),vec3(1.,.98,.92),a)*b,b);}`,
      }),
    );
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }
  /** Where it leads to, and how far before that it ends. */
  to(x: number, z: number, free = FROM) {
    this.#to = [x, z];
    this.#free = free;
  }
  step(dt: number, from: { x: number; z: number }, calm: boolean) {
    const [x, z] = this.#to;
    const [dx, dz] = [x - from.x, z - from.z];
    const far = Math.hypot(dx, dz);
    const long = far - FROM - this.#free;
    const { show } = this.#u;
    const on = this.shown && long > 0.5 ? 0.95 : 0;
    show.value += (on - show.value) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    this.mesh.visible = show.value > 0.01 && long > 0.1;
    if (!this.mesh.visible) return;
    if (!calm) this.#u.t.value = (this.#u.t.value + dt) % 800;
    this.#u.reach.value = long;
    this.mesh.position.set(from.x + (dx / far) * FROM, 0.028, from.z + (dz / far) * FROM);
    this.mesh.rotation.y = Math.atan2(dx, dz);
    this.mesh.scale.set(WIDE, 1, long);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
