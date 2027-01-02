import {
  type Bone,
  type BufferGeometry,
  type Color,
  Group,
  LoadingManager,
  Matrix3,
  Matrix4,
  type Mesh,
  type MeshBasicMaterial,
  Quaternion,
  type ShaderMaterial,
  SkinnedMesh,
  SRGBColorSpace,
  Texture,
  Vector3,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader, type GLTFParser } from "three/addons/loaders/GLTFLoader.js";
import { gape, type Lip, lineOf } from "./gape";
import { gather } from "./gather";
import { dress, type Paint, type Tones } from "./paint";

/** What the face is made of: the eyes and what is drawn on the skin. */
const FACE = /^(eye|ink|lens)/;

/** The shapes that a face can take, each from 0 to 1. */
export type Shape = "blinkL" | "blinkR" | "focus" | "wide" | "smile";

/**
 * The body of a character: any glTF file with the shared skeleton and the same names of parts.
 * It knows its joints, its face and how it is painted, and not how it moves.
 */
export class Body {
  readonly group = new Group();
  readonly bones: Record<string, Bone> = {};
  /** Where each joint is while the body rests, in metres from the ground between the feet. */
  readonly rest: Record<string, Vector3> = {};
  #meshes: SkinnedMesh[] = [];
  #tones: Tones;
  /** How much it smiles. */
  #open = 0;

  constructor(scene: Group, paint: Paint, glow: string, cut = false) {
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!(o as Bone).isBone) return;
      this.bones[o.name] = o as Bone;
      this.rest[o.name] = o.getWorldPosition(new Vector3());
    });
    const found: SkinnedMesh[] = [];
    scene.traverse((o) => {
      if (o instanceof SkinnedMesh) found.push(o);
    });
    const { meshes, tones } = dress(found, paint, glow, cut);
    this.#tones = tones;
    this.#meshes = meshes;
    this.group.add(scene);
  }

  joint(name: string): Bone {
    const b = this.bones[name];
    if (!b) throw new Error(`The character has no joint "${name}"`);
    return b;
  }
  at(name: string): Vector3 {
    this.joint(name);
    return this.rest[name] as Vector3;
  }

  #set(name: string, much: number) {
    for (const m of this.#meshes) {
      const i = m.morphTargetDictionary?.[name];
      if (i !== undefined && m.morphTargetInfluences) m.morphTargetInfluences[i] = much;
    }
  }
  shape(name: Shape, much: number) {
    if (name === "blinkL") this.#tones.lids.value.x = much;
    if (name === "blinkR") this.#tones.lids.value.y = much;
    this.#set(name, much);
    // Who is drawn with an open mouth smiles by opening it, and closes it a little when there is nothing to smile about.
    if (name === "smile") {
      this.#open = much;
      if (this.#gape) this.#gape.visible = false;
    }
    if (name === "focus") this.#set("shut", Math.min(1, Math.max(0, 0.5 - 0.5 * this.#open + 0.5 * much)));
  }
  /** How far the mouth is open while somebody speaks, from 0 to 1, whatever it was drawn like. */
  mouth(open: number) {
    this.#set("shut", 1 - open);
    this.#set("smile", open);
    if (this.#opens || open < 0.02) return;
    this.#gape ??= this.#gapes();
    if (!this.#gape) return;
    this.#gape.visible = !this.#faint;
    this.#gape.material.uniforms.open = { value: open };
  }
  /** Whether its mouth was drawn open. */
  get #opens() {
    return this.#meshes.some((m) => m.morphTargetDictionary?.shut !== undefined);
  }
  #gape?: Mesh<BufferGeometry, ShaderMaterial>;
  /** A mouth that opens, where only its line was drawn. */
  #gapes() {
    const head = this.joint("Head");
    for (const m of this.#meshes) {
      const i = m.morphTargetDictionary?.smile;
      const moves = i === undefined ? undefined : m.geometry.morphAttributes.position?.[i];
      const back = m.skeleton.boneInverses[m.skeleton.bones.indexOf(head)];
      if (!moves || !back) continue;
      const at = m.geometry.getAttribute("position");
      const turn = new Matrix3().setFromMatrix4(m.bindMatrix);
      const points: Lip[] = [];
      for (let n = 0; n < at.count; n++) {
        const smile = new Vector3().fromBufferAttribute(moves, n);
        if (!smile.length()) continue;
        points.push({
          at: new Vector3().fromBufferAttribute(at, n).applyMatrix4(m.bindMatrix),
          smile: smile.applyMatrix3(turn),
        });
      }
      if (!points.length) continue;
      const mouth = gape(lineOf(points), new Matrix4().copy(back), new Matrix3().setFromMatrix4(back));
      head.add(mouth);
      return mouth;
    }
  }
  /** Where the lips are, in the world: in the middle of all that moves when the mouth does. It goes with the head. */
  lips(to = new Vector3()): Vector3 {
    this.#lips ??= this.#mouthAt();
    return this.joint("Head").localToWorld(to.copy(this.#lips));
  }
  #lips?: Vector3;
  #mouthAt() {
    const head = this.joint("Head");
    const [sum, p, d] = [new Vector3(), new Vector3(), new Vector3()];
    let all = 0;
    for (const m of this.#meshes) {
      const i = m.morphTargetDictionary?.shut ?? m.morphTargetDictionary?.smile;
      const moves = i === undefined ? undefined : m.geometry.morphAttributes.position?.[i];
      const back = m.skeleton.boneInverses[m.skeleton.bones.indexOf(head)];
      if (!moves || !back) continue;
      const at = m.geometry.getAttribute("position");
      for (let n = 0; n < at.count; n++) {
        const much = d.fromBufferAttribute(moves, n).length();
        if (!much) continue;
        sum.addScaledVector(p.fromBufferAttribute(at, n).applyMatrix4(m.bindMatrix).applyMatrix4(back), much);
        all += much;
      }
    }
    // Without a mouth that moves it is where a mouth is.
    return all ? sum.divideScalar(all) : sum.set(0, 0.04, 0.1);
  }
  /** How far behind the hands their line lies, in metres. A hand that folds could show it through the fold. */
  line(deep: number) {
    for (const m of this.#meshes)
      if (m.name === "toon-line") (m.material as ShaderMaterial).uniforms.deep = { value: deep };
  }
  /** Parts that look alike become one. Only for somebody who is seen together with others. */
  gather() {
    const was = this.#meshes;
    this.#meshes = gather(was);
    // What they hang on is shared with their shadows, which nobody sees here.
    for (const m of was) if (!this.#meshes.includes(m)) this.#old.push(m);
  }
  readonly #old: SkinnedMesh[] = [];
  #faint = false;
  /** Without the small parts of the face, for somebody who is so far away that each of them is less than a point. */
  faint(on: boolean) {
    if (on === this.#faint) return;
    this.#faint = on;
    for (const m of this.#meshes) {
      const { transparent } = m.material as ShaderMaterial;
      if (FACE.test(m.name) || (m.name === "parts" && transparent)) m.visible = !on;
    }
  }
  /** Where the eyes look, in shares of an eye. */
  look(x: number, y: number) {
    this.#tones.gaze.value.set(x, y);
  }
  /** The light of the energy on the body: where it comes from, and how strong it is. `colour`: of another light. */
  glow(at: Vector3, much: number, colour?: Color) {
    this.#own ??= this.#tones.energy.value.clone();
    this.#tones.energy.value.copy(colour ?? this.#own);
    this.#tones.lamp.value.copy(at);
    this.#tones.lampPower.value = much;
  }

  #own?: Color;

  /** Only what is lower than this in the world is seen, for someone who is built out of light. Asked for in `readBody`. */
  cut(high: number) {
    this.#tones.cut.value = high;
  }

  /** The elbows and knees have small joints between, which take a part of the bend so that the cloth stays full. */
  soften() {
    for (const side of ["Left", "Right"]) {
      const share = (small: string, of: string, k: number) => {
        const b = this.bones[side + small];
        if (b) b.quaternion.slerpQuaternions(still, this.joint(side + of).quaternion, k);
      };
      share("Elbow1", "ForeArm", 1 / 3);
      share("Elbow2", "ForeArm", 2 / 3);
      share("Knee", "Leg", 1 / 2);
    }
  }
  dispose() {
    this.#gape?.geometry.dispose();
    this.#gape?.material.dispose();
    for (const m of [...this.#meshes, ...this.#old]) {
      m.geometry.dispose();
      m.skeleton.dispose();
      const { map } = (m.material as { uniforms?: { map?: { value: Texture | null } } }).uniforms ?? {};
      map?.value?.dispose();
      (m.material as MeshBasicMaterial).dispose();
    }
  }
}
const still = new Quaternion();

/**
 * Reads a glTF file. The pictures inside it are opened straight from its bytes: the usual way asks the page for an
 * address of each one, and the site lets a page talk only to itself.
 * `glow` is the colour of the light that its power throws on it, and with `cut` it can be shown only up to a height.
 * `far`: nobody comes close to it, so its pictures are half as wide and take a quarter of the room on the graphics chip.
 */
export async function readBody(
  file: ArrayBuffer,
  paint: Paint,
  glow: string,
  cut = false,
  far = false,
): Promise<Body> {
  const loader = new GLTFLoader(new LoadingManager());
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser: GLTFParser) => ({
    // The same name as the reader of webp pictures that comes with the loader, to stand in its place.
    name: "EXT_texture_webp",
    async loadTexture(index: number) {
      const { json } = parser;
      const t = json.textures[index];
      const image = json.images[t.extensions?.EXT_texture_webp?.source ?? t.source];
      const bytes = (await parser.getDependency("bufferView", image.bufferView)) as ArrayBuffer;
      const as = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
      let bitmap = await createImageBitmap(new Blob([bytes], { type: image.mimeType }), as);
      if (far) {
        const whole = bitmap;
        const [resizeWidth, resizeHeight] = [whole.width / 2, whole.height / 2];
        bitmap = await createImageBitmap(whole, { ...as, resizeWidth, resizeHeight, resizeQuality: "high" });
        whole.close();
      }
      const texture = new Texture(bitmap);
      texture.flipY = false;
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      texture.onUpdate = () => bitmap.close();
      return texture;
    },
  }));
  const { scene } = await loader.parseAsync(file, "");
  return new Body(scene, paint, glow, cut);
}
