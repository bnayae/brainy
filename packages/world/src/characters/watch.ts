import {
  CanvasTexture,
  Color,
  CustomBlending,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import { type Coat, inside, Maker, outline } from "../instruments/maker";
import { Lacquer } from "../instruments/paint";
import type { Body } from "./body";
import type { Side } from "./hands";
import type { Paint } from "./paint";

/** How far the watch sits up the arm from the wrist, and how thick the sleeve is there, in metres. */
const UP = 0.014;
const THICK = [0.043, 0.037] as const;
/** How much higher its glass is than the band, so the sleeve doesn't cover it. */
const LIFT = 0.011;

const plate = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy * 2.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
/** A dial of light: a ring of marks, an arc as long as the share that was set, and the number inside. */
const dial = /* glsl */ `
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

/** The watch of power on the wrist: a dark band, a glass of light, and a ring that turns. Open, it shows a dial in the air. */
export class Watch {
  /** The watch on the arm, and its dial. Both go into the world. */
  readonly group = new Group();
  /** The middle of its glass, and the way out of it, in the world. */
  readonly at = new Vector3();
  readonly out = new Vector3(0, 1, 0);
  /** From 0 to 1: the light in the glass, and how far the dial is open. */
  lit = 0.4;
  open = 0;
  /** Where the dial is from the watch, to the right and up as we see it, in metres. */
  beside: readonly [number, number] = [-0.55, 0.3];
  /** How wide the dial is, in metres of her size. */
  size = 0.62;
  #body: Body;
  #side: Side;
  #tall: number;
  #lacquer: Lacquer;
  #band = new Group();
  #ring: Group;
  #dial: Mesh<PlaneGeometry, ShaderMaterial>;
  #canvas = document.createElement("canvas");
  #words: CanvasTexture;
  #text = "";
  #font: string;
  #time = 0;

  constructor(body: Body, side: Side, tall: number, paint: Paint, color: string, font = "sans-serif") {
    this.#body = body;
    this.#side = side;
    this.#tall = tall;
    this.#font = font;
    this.#lacquer = new Lacquer(paint);
    const glow: Coat = { color, finish: "glow" };
    const metal: Coat = { color: "#a7a3b8", finish: "metal" };
    const dark: Coat = { color: "#2b2338", finish: "gloss", edge: "#5d4c80" };
    // Along z is the arm, to the hand. y is out of the glass.
    const m = new Maker();
    const [w, h] = THICK;
    const N = 20;
    const hoop = (z: number, more: number) =>
      Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2;
        return [Math.cos(a) * (w + more), Math.sin(a) * (h + more), z] as const;
      });
    m.loft(
      [hoop(-0.0165, 0.0005), hoop(-0.0145, 0.0045), hoop(0.0145, 0.0045), hoop(0.0165, 0.0005)],
      dark,
      true,
    );
    m.loft([hoop(-0.002, 0.0052), hoop(0.002, 0.0052)], glow, true);
    m.group({ at: [0, h + LIFT, 0] }, () => {
      m.lathe(
        [
          [0, 0.012],
          [0.026, 0.012],
          [0.029, 0.009],
          [0.031, -LIFT - 0.004],
        ],
        24,
        dark,
      );
      // The glass, with her triangle in it.
      m.lathe(
        [
          [0, 0.0135],
          [0.0205, 0.0132],
        ],
        24,
        { color: "#171126", finish: "gloss" },
      );
      const t = outline(
        [0, 1, 2].map((i) => [
          Math.sin((i * Math.PI * 2) / 3) * 0.0135,
          Math.cos((i * Math.PI * 2) / 3) * 0.0135,
        ]),
      );
      m.group({ at: [0, 0.0142, 0], turn: [90, 0, 0] }, () => m.ribbon(inside(t, 0.001), 0, 0.0028, glow));
    });
    this.#band.add(this.#lacquer.mesh(m.done()));
    const r = new Maker();
    r.lathe(
      [
        [0.0215, 0.013],
        [0.0225, 0.0165],
        [0.0275, 0.0155],
        [0.0305, 0.009],
      ],
      24,
      metal,
    );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      r.box([0.003, 0.0045, 0.0032], 0.0008, i ? metal : glow, {
        at: [Math.sin(a) * 0.029, 0.0125, Math.cos(a) * 0.029],
        turn: [0, (a * 180) / Math.PI, 0],
      });
    }
    this.#ring = this.#lacquer.mesh(r.done(), { shadow: false });
    this.#ring.position.y = h + LIFT;
    this.#band.add(this.#ring);
    this.#band.matrixAutoUpdate = false;
    this.#canvas.width = 256;
    this.#canvas.height = 256;
    this.#words = new CanvasTexture(this.#canvas);
    this.#words.colorSpace = SRGBColorSpace;
    this.#dial = new Mesh(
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
          inked: { value: paint.inked ? 1 : 0 },
          words: { value: this.#words },
        },
        vertexShader: plate,
        fragmentShader: dial,
      }),
    );
    this.#dial.renderOrder = 21;
    this.#dial.frustumCulled = false;
    this.#dial.onBeforeRender = (_gl, _scene, camera) => {
      this.#dial.quaternion.copy(camera.quaternion);
      // Beside her head, and not over her face. The camera decides what beside means.
      const [x, y] = this.beside;
      this.#dial.position
        .copy(this.at)
        .add(v1.set(x * this.#tall, y * this.#tall, 0.1).applyQuaternion(camera.quaternion));
      this.#dial.updateMatrixWorld(true);
      this.#dial.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, this.#dial.matrixWorld);
    };
    this.group.add(this.#band, this.#dial);
    this.step(0);
  }

  /** What was set: `turn` in rounds of the ring, `share` of the dial that is full, and what is written in it. */
  set(turn: number, share: number, text: string) {
    const { uniforms } = this.#dial.material;
    (uniforms.turn as { value: number }).value = turn;
    (uniforms.share as { value: number }).value = Math.min(1, Math.max(0, share));
    this.#ring.rotation.y = -turn * Math.PI * 2;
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

  /** How many times bigger than her drawing she is here. */
  get tall() {
    return this.#tall;
  }
  /** After the body has moved. */
  step(dt: number) {
    this.#time += dt;
    const b = this.#body;
    const s = this.#side;
    const wrist = b.at(`${s}Hand`);
    const elbow = b.at(`${s}ForeArm`);
    const arm = v1.copy(wrist).sub(elbow).normalize();
    // Out of the back of the hand.
    const palm = v2
      .copy(b.at(`${s}HandIndex1`))
      .sub(wrist)
      .cross(v3.copy(b.at(`${s}HandPinky1`)).sub(wrist));
    if (s === "Right") palm.negate();
    palm.addScaledVector(arm, -palm.dot(arm)).normalize();
    const side = v3.crossVectors(palm, arm);
    const m = this.#band.matrix.makeBasis(side, palm, arm);
    m.setPosition(v4.copy(wrist).addScaledVector(arm, -UP));
    m.premultiply(m4(b, `${s}ForeArm`));
    this.#band.matrixWorldNeedsUpdate = true;
    this.out.set(0, 1, 0).transformDirection(m);
    this.at.set(0, THICK[1] + LIFT + 0.014, 0).applyMatrix4(m);
    this.#lacquer.bright = Math.max(this.lit, this.open);
    const { uniforms } = this.#dial.material;
    (uniforms.much as { value: number }).value = this.open;
    (uniforms.time as { value: number }).value = this.#time;
    this.#dial.visible = this.open > 0.01;
    this.#dial.scale.setScalar(this.size * this.#tall);
  }
  dispose() {
    this.#words.dispose();
    this.#dial.geometry.dispose();
    this.#dial.material.dispose();
    this.#lacquer.dispose();
  }
}
/** From the resting body to where a joint has brought it. */
function m4(body: Body, joint: string) {
  const r = body.at(joint);
  return tmp.copy(body.joint(joint).matrixWorld).multiply(tmp2.makeTranslation(-r.x, -r.y, -r.z));
}
const [tmp, tmp2] = [new Matrix4(), new Matrix4()];
const [v1, v2, v3, v4] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
