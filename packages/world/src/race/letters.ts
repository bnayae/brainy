import * as T from "three";

const FONT = '"Rubik Variable", "Rubik latin", sans-serif';
const SIZE = 384;

/** A few letters as light, always towards whoever looks: the sound of a word, where there is no thing to go by. */
export class Letters {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #canvas = Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE });
  #map: T.CanvasTexture | null = null;
  lit = 0;
  show = 0;

  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
        uniforms: { map: { value: null }, much: { value: 0 }, lit: { value: 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform sampler2D map;uniform float much,lit;varying vec2 q;void main(){vec4 t=texture2D(map,q);gl_FragColor=vec4(t.rgb*(1.+.45*lit),t.a)*much;}",
      }),
    );
    this.mesh.renderOrder = 21;
    this.mesh.visible = false;
  }
  write(text: string) {
    const c = this.#canvas.getContext("2d") as CanvasRenderingContext2D;
    c.clearRect(0, 0, SIZE, SIZE);
    // A whole word gets as much room as one letter.
    const size = text.length > 2 ? 520 / text.length : text.length > 1 ? 190 : 250;
    const thin = text.length > 2 ? 0.6 : 1;
    c.font = `800 ${size}px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    const [x, y] = [SIZE / 2, SIZE / 2 + size * 0.03];
    // Dark behind, a wide light, a tube, and its white middle.
    c.shadowColor = "rgba(8,10,26,.95)";
    c.shadowBlur = 46;
    c.fillStyle = "rgba(10,12,30,.9)";
    c.fillText(text, x, y);
    c.shadowColor = "#1fd6ff";
    c.shadowBlur = 34;
    c.lineWidth = 26 * thin;
    c.strokeStyle = "#16b9e6";
    c.strokeText(text, x, y);
    c.shadowBlur = 0;
    c.lineWidth = 9 * thin;
    c.strokeStyle = "#d9fbff";
    c.strokeText(text, x, y);
    c.fillStyle = "#ffffff";
    c.fillText(text, x, y);
    this.#map?.dispose();
    this.#map = new T.CanvasTexture(this.#canvas);
    this.#map.colorSpace = T.NoColorSpace;
    this.#map.premultiplyAlpha = true;
    (this.mesh.material.uniforms.map as T.IUniform).value = this.#map;
  }
  step() {
    const { much, lit } = this.mesh.material.uniforms as Record<"much" | "lit", T.IUniform<number>>;
    much.value = this.show;
    lit.value = this.lit;
    this.mesh.visible = this.show > 0.01;
  }
  dispose() {
    this.#map?.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** A soft light behind what floats, and dark around it, so that one sees it in front of any house. */
export class Halo {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
        uniforms: { much: { value: 0 }, lit: { value: 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=position.xy*2.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);p.z-=.9;gl_Position=projectionMatrix*p;}",
        fragmentShader: `uniform float much,lit;varying vec2 q;void main(){float r=length(q),d=smoothstep(1.,.25,r)*.62;
 float edge=exp(-pow((r-.70)*17.,2.)),in_=smoothstep(.9,.0,r);vec3 c=vec3(.16,.8,1.)*(edge*(.55+.8*lit)+in_*(.10+.30*lit));
 gl_FragColor=vec4(vec3(.03,.04,.13)*d+c,d)*much;}`,
      }),
    );
    this.mesh.renderOrder = 18;
    this.mesh.visible = false;
  }
  set(much: number, lit: number) {
    const u = this.mesh.material.uniforms as Record<"much" | "lit", T.IUniform<number>>;
    u.much.value = much;
    u.lit.value = lit;
    this.mesh.visible = much > 0.01;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Rings that go out from a mouth while it speaks, towards whoever looks. */
export class Waves {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  /** How long ago the word began, and how long it is, in seconds. */
  #t = 9;
  #long = 1;
  constructor() {
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(4.2, 4.2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { t: { value: 9 }, len: { value: 1 } },
        vertexShader:
          "varying vec2 q;void main(){q=position.xy/2.1;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}",
        fragmentShader: `uniform float t,len;varying vec2 q;void main(){float r=length(q),a=0.;
 for(int i=0;i<4;i++){float b=t-float(i)*.16;if(b<0.||float(i)*.16>len)continue;float at=.14+b*1.15;a+=exp(-pow((r-at)*26.,2.))*(1.-smoothstep(.45,.98,at));}
 gl_FragColor=vec4(vec3(1.,.45,.78)*a,a);}`,
      }),
    );
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }
  /** `wait`: so many seconds from now. */
  speak(long: number, wait = 0) {
    this.#t = -wait;
    this.#long = long;
  }
  step(dt: number, calm: boolean) {
    this.#t += dt;
    const { t, len } = this.mesh.material.uniforms as Record<"t" | "len", T.IUniform<number>>;
    // Less motion: one ring stands there while the word is said.
    t.value = calm ? (this.#t > 0 && this.#t < this.#long ? 0.2 : 9) : this.#t;
    len.value = calm ? 0.1 : this.#long;
    this.mesh.visible = this.#t >= 0 && this.#t < this.#long + 1;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
