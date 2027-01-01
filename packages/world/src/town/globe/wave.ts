import * as T from "three";

/**
 * From the street to a landscape and back. What one saw before lies over the new picture, and goes away from the foot of
 * the globe outwards, with the edge of a brush and a warm light on it.
 */
export class Wave {
  readonly scene = new T.Scene();
  readonly camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly #before = new T.FramebufferTexture(8, 8);
  readonly #size = new T.Vector2();
  readonly #u = {
    t: { value: this.#before },
    from: { value: new T.Vector2() },
    far: { value: 0 },
    asp: { value: 1 },
  };
  readonly #mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: this.#u,
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 from;uniform float far,asp;
float H(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 d=(v-from)*vec2(asp,1.);d.y*=d.y<0.?1.5:.92;
 float r=length(d)+(N(v*vec2(asp,1.)*9.)-.5)*.10+(N(v*vec2(asp,1.)*34.)-.5)*.035,e=r-far;
 float keep=smoothstep(-.012,.012,e),glow=exp(-abs(e)*26.)*step(.002,far);
 gl_FragColor=vec4(mix(texture2D(t,v).rgb,vec3(1.,.95,.78),glow*.6),max(keep,glow*.55));}`,
    }),
  );

  constructor() {
    this.#before.minFilter = this.#before.magFilter = T.LinearFilter;
    this.#mesh.frustumCulled = false;
    this.scene.add(this.#mesh);
  }
  /** Keeps the picture as it is now. */
  keep(gl: T.WebGLRenderer) {
    const { x, y } = gl.getDrawingBufferSize(this.#size);
    const { image } = this.#before;
    if (image.width !== x || image.height !== y) {
      this.#before.dispose();
      Object.assign(image, { width: x, height: y });
      this.#before.needsUpdate = true;
    }
    gl.copyFramebufferToTexture(this.#before);
  }
  /** Nobody looks back at it, so it takes no room. */
  rest() {
    const { image } = this.#before;
    if (image.width < 9) return;
    this.#before.dispose();
    Object.assign(image, { width: 8, height: 8 });
  }
  /** Lays it over the picture of now. `share` of the way is done, and it goes out from `foot`. */
  draw(gl: T.WebGLRenderer, share: number, foot: T.Vector3, camera: T.PerspectiveCamera) {
    const f = foot.clone().project(camera);
    const { from, far, asp } = this.#u;
    from.value.set(f.x * 0.5 + 0.5, f.y * 0.5 + 0.5);
    asp.value = camera.aspect;
    // As far as the furthest corner, and the edge of the brush.
    const [x, y] = [
      Math.max(from.value.x, 1 - from.value.x) * camera.aspect,
      Math.max((1 - from.value.y) * 0.92, from.value.y * 1.5),
    ];
    far.value = share * (Math.hypot(x, y) + 0.12);
    const { autoClear } = gl;
    gl.autoClear = false;
    gl.render(this.scene, this.camera);
    gl.autoClear = autoClear;
  }
  dispose() {
    this.#before.dispose();
    this.#mesh.geometry.dispose();
    this.#mesh.material.dispose();
  }
}
