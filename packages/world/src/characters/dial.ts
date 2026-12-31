import {
  CanvasTexture,
  Color,
  CustomBlending,
  DoubleSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";

const plate = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
/** A dial of light: a ring of marks, an arc as long as the share that was set, and the number inside. */
const face = /* glsl */ `
#include <common>
uniform vec3 color;
uniform float share, much, turn, time, inked;
uniform sampler2D words;
varying vec2 vAt;
float ring(float r, float at, float w) {
  float e = fwidth(r);
  return smoothstep(w + e, w, abs(r - at));
}
void main() {
  float r = length(vAt);
  float a = atan(vAt.x, vAt.y);
  // It opens from the middle.
  float open = smoothstep(0.0, 1.0, much);
  float full = r / max(0.05, open);
  if (full > 1.0) discard;
  float round_ = fract(a / PI2 + 1.0);
  float thin = ring(full, 0.955, 0.006) + 0.7 * ring(full, 0.6, 0.005);
  // Marks that turn with the bezel. Every tenth one is longer.
  float k = (round_ - turn) * 50.0;
  float mark = fract(k + 0.5) - 0.5;
  bool ten = mod(floor(k + 0.5) + 500.0, 5.0) < 0.5;
  float wide = (ten ? 0.012 : 0.006) / max(0.2, full);
  float marks = smoothstep(wide + fwidth(k) * 0.02, wide, abs(mark) / 50.0 * PI2) * step(ten ? 0.845 : 0.885, full) * step(full, 0.935);
  // How much is in: an arc from the top, with a bright end.
  float on = step(round_, share) * step(0.0005, share);
  float arc = on * smoothstep(0.64, 0.65, full) * smoothstep(0.8, 0.79, full);
  float end = smoothstep(0.02, 0.0, abs(round_ - share)) * step(0.64, full) * step(full, 0.8) * step(0.0005, share);
  float bed = smoothstep(0.64, 0.65, full) * smoothstep(0.8, 0.79, full);
  float word = texture2D(words, vAt * 0.5 / max(0.05, open) + 0.5).a * step(0.9, open);
  float sweep = 0.75 + 0.25 * sin(a * 3.0 - time * 5.0);
  if (inked > 0.5) {
    float ink = clamp(thin + marks + arc + word, 0.0, 1.0);
    float paper = 0.88 * smoothstep(1.0, 0.98, full);
    gl_FragColor = vec4(vec3((1.0 - ink) * max(paper, ink)), max(paper, ink)) * open;
    return;
  }
  vec3 c = color * (thin * 0.9 + marks * 0.9 + arc * (0.85 + 0.35 * sweep) + bed * 0.16);
  c += vec3(1.0, 0.96, 1.0) * (word + end * 0.8 + 0.25 * marks);
  // A dark glass behind the light, so the number is read in front of anything.
  float glass = 0.62 * smoothstep(1.0, 0.99, full);
  gl_FragColor = vec4(c * open, clamp(glass + word + arc * 0.4, 0.0, 1.0) * open);
  gl_FragColor.rgb = sRGBTransferOETF(vec4(gl_FragColor.rgb, 1.0)).rgb;
}`;

/** A dial of light in the air, that shows how much was set. It belongs to something in the world, and faces the camera. */
export class Dial {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  /** What it belongs to, in the world. */
  readonly at = new Vector3();
  /** From 0 to 1: how far it is open. */
  open = 0;
  /** Where it is from there, to the right and up as we see it, and how wide it is. In metres of the resting body. */
  beside: readonly [number, number] = [-0.55, 0.3];
  size = 0.62;
  /** How many times bigger than its drawing the character is here. */
  readonly tall: number;
  #canvas = document.createElement("canvas");
  #words: CanvasTexture;
  #text = "";
  #font: string;
  #time = 0;

  constructor(tall: number, inked: boolean, color: string, font = "sans-serif") {
    this.tall = tall;
    this.#font = font;
    this.#canvas.width = 256;
    this.#canvas.height = 256;
    this.#words = new CanvasTexture(this.#canvas);
    this.#words.colorSpace = SRGBColorSpace;
    this.mesh = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          color: { value: new Color(color) },
          share: { value: 0 },
          much: { value: 0 },
          turn: { value: 0 },
          time: { value: 0 },
          inked: { value: inked ? 1 : 0 },
          words: { value: this.#words },
        },
        vertexShader: plate,
        fragmentShader: face,
      }),
    );
    this.mesh.renderOrder = 21;
    this.mesh.frustumCulled = false;
    this.mesh.onBeforeRender = (_gl, _scene, camera) => {
      this.mesh.quaternion.copy(camera.quaternion);
      // Beside whoever set it, and not over the face. The camera decides what beside means.
      const [x, y] = this.beside;
      this.mesh.position
        .copy(this.at)
        .add(v1.set(x * this.tall, y * this.tall, 0.1).applyQuaternion(camera.quaternion));
      this.mesh.updateMatrixWorld(true);
      this.mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, this.mesh.matrixWorld);
    };
  }

  /** What was set: `turn` in rounds of the ring, `share` of the dial that is full, and what is written in it. */
  set(turn: number, share: number, text: string) {
    const { uniforms } = this.mesh.material;
    (uniforms.turn as { value: number }).value = turn;
    (uniforms.share as { value: number }).value = Math.min(1, Math.max(0, share));
    if (text === this.#text) return;
    this.#text = text;
    const c = this.#canvas.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `800 ${text.length > 2 ? 74 : 98}px ${this.#font}`;
    c.fillText(text, 128, 134);
    this.#words.needsUpdate = true;
  }

  step(dt: number) {
    this.#time += dt;
    const { uniforms } = this.mesh.material;
    (uniforms.much as { value: number }).value = this.open;
    (uniforms.time as { value: number }).value = this.#time;
    this.mesh.visible = this.open > 0.01;
    this.mesh.scale.setScalar(this.size * this.tall);
  }
  dispose() {
    this.#words.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const v1 = new Vector3();
