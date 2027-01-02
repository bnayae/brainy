import { dir } from "@brainy/language";
import * as T from "three";
import { lettering } from "../street/marks";

/** A word or a number that stands in the world: white or golden, with a soft shade and no box. */
export interface Word {
  key: string;
  text: string;
  at: T.Vector3;
  /** How high its letters are, in pixels of the page. */
  size?: number;
  gold?: boolean;
  /** Another colour, such as the one of an element. */
  colour?: string;
  /** Whoever stands before it hides it. */
  lies?: true;
  /** From 0 to 1. */
  show?: number;
}
export const FONT = `"Rubik Variable", "Rubik", sans-serif`;
const PX = 64;
/** An amount such as 2 2/3. */
const FRACTION = /^(?:(\d+) )?(\d+)\/(\d+)$/;

export class Words {
  readonly group = new T.Group();
  readonly #made = new Map<string, { mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>; wide: number }>();
  readonly #plane = new T.PlaneGeometry(1, 1);

  /** One over the other, with a line between them, and what is whole to their left. */
  #fraction(
    c: HTMLCanvasElement,
    x: CanvasRenderingContext2D,
    [whole, over, under]: readonly [string, string, string],
    look: { back: string; text: string; font: string },
  ) {
    const small = PX * 0.7;
    const first = whole ? x.measureText(whole).width + 8 : 0;
    x.font = `700 ${small}px ${FONT}`;
    const wide = Math.max(x.measureText(over).width, x.measureText(under).width) + 8;
    [c.width, c.height] = [Math.ceil(first + wide) + 76, 128];
    const right = c.width - 38 - wide / 2;
    lettering(x, over, [right, 38, c.width, 100], small, look);
    lettering(x, under, [right, 88, c.width, 100], small, look, 700, 0.4);
    if (whole) lettering(x, whole, [38 + first / 2 - 4, 62, first + 60, 110], PX, look, 700, 0.5);
    x.fillStyle = look.text;
    x.strokeStyle = look.back;
    x.lineWidth = 4;
    x.beginPath();
    x.rect(right - wide / 2, 60, wide, 6);
    x.stroke();
    x.fill();
  }
  #make({ key, text, gold, colour, lies }: Word) {
    const ink = colour ?? (gold ? "#ffe08a" : "#ffffff");
    const id = `${key} ${text} ${ink}`;
    const had = this.#made.get(id);
    if (had) return had;
    const c = document.createElement("canvas");
    const x = c.getContext("2d") as CanvasRenderingContext2D;
    x.font = `700 ${PX}px ${FONT}`;
    const look = { back: "#0b1220", text: ink, font: FONT };
    const [, whole = "", over, under] = FRACTION.exec(text) ?? [];
    if (over && under) this.#fraction(c, x, [whole, over, under], look);
    else {
      [c.width, c.height] = [Math.ceil(x.measureText(text).width) + 76, 128];
      x.direction = dir;
      lettering(x, text, [c.width / 2, 64, c.width - 4, 124], PX, look);
    }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.NoColorSpace;
    map.anisotropy = 4;
    const mesh = new T.Mesh(
      this.#plane,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: !!lies,
        uniforms: { map: { value: map }, show: { value: 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));p.z+=.7;gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "varying vec2 q;uniform sampler2D map;uniform float show;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*show);}",
      }),
    );
    mesh.renderOrder = 9;
    this.group.add(mesh);
    const made = { mesh, wide: c.width / c.height };
    this.#made.set(id, made);
    return made;
  }
  /** Made before they are seen, so that nothing stops when they come. */
  ready(words: readonly Omit<Word, "at">[]) {
    for (const w of words) this.#make({ ...w, at: new T.Vector3() });
  }
  /** `high`: how high the page is. */
  step(words: readonly Word[], eye: T.PerspectiveCamera, high: number) {
    for (const { mesh } of this.#made.values()) mesh.visible = false;
    for (const w of words) {
      const { mesh, wide } = this.#make(w);
      const show = w.show ?? 1;
      mesh.visible = show > 0.01;
      mesh.position.copy(w.at);
      const metre = high / (2 * eye.position.distanceTo(w.at) * Math.tan((eye.fov * Math.PI) / 360));
      const tall = ((w.size ?? 19) * 2) / metre;
      mesh.scale.set(tall * wide, tall, 1);
      (mesh.material.uniforms.show as T.IUniform<number>).value = show;
    }
  }
  dispose() {
    for (const { mesh } of this.#made.values()) {
      (mesh.material.uniforms.map as T.IUniform<T.Texture>).value.dispose();
      mesh.material.dispose();
    }
    this.#plane.dispose();
  }
}
