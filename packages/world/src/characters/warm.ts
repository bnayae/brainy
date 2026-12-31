import {
  type Camera,
  type InstancedBufferGeometry,
  type Material,
  type Mesh,
  type Object3D,
  Scene,
  type ShaderMaterial,
  Vector4,
} from "three";

/**
 * Whatever isn't seen yet, such as the light of a power, is drawn once ahead of time, so that the picture doesn't stop
 * when it is needed. A little at a time, on a single pixel, just before the real picture is drawn over it.
 */
export class Warm {
  #list: { mesh: Mesh; done?(): void }[] = [];
  #scene = new Scene();
  #was = new Vector4();
  #frame = 0;

  constructor() {
    this.#scene.matrixWorldAutoUpdate = false;
  }
  /** Ends when everything in the group was drawn once. */
  all(group: Object3D): Promise<void> {
    return new Promise((done) => {
      // What is drawn in the same way is drawn once for all of them, and what is seen was drawn already.
      const ways = new Map<string, Mesh>();
      const look = (o: Object3D, seen: boolean) => {
        const now = seen && o.visible;
        const mesh = o as Mesh;
        if (!now && mesh.geometry && own(mesh.material) && !ways.has(wayOf(mesh)))
          ways.set(wayOf(mesh), mesh);
        for (const child of o.children) look(child, now);
      };
      look(group, true);
      const meshes = [...ways.values()];
      if (!meshes.length) return done();
      meshes.forEach((mesh, i) => {
        this.#list.push(i === meshes.length - 1 ? { mesh, done } : { mesh });
      });
    });
  }
  /** In a frame, before the picture. */
  step(gl: Renderer, camera: Camera) {
    if (++this.#frame % EVERY) return;
    if (!this.#list.length) return;
    // The first one waits until the chip has finished the pictures before it. The next ones don't have to wait again, so
    // they come along as long as they are quick.
    this.#draw(gl, camera);
    const from = performance.now();
    while (this.#list.length && performance.now() - from < QUICK) this.#draw(gl, camera);
  }
  #draw(gl: Renderer, camera: Camera) {
    const { mesh, done } = this.#list.shift() as { mesh: Mesh; done?(): void };
    const scene = this.#scene;
    const { visible, frustumCulled } = mesh;
    // What has no parts yet gets one, or nothing would be drawn.
    const parts = mesh as { count?: number };
    const geometry = mesh.geometry as InstancedBufferGeometry;
    const [count, many] = [parts.count, geometry.instanceCount];
    mesh.visible = true;
    mesh.frustumCulled = false;
    if (count === 0) parts.count = 1;
    if (many === 0) geometry.instanceCount = 1;
    gl.getViewport(this.#was);
    gl.setViewport(0, 0, 1, 1);
    // It stays where it is: only this picture has it as its own.
    scene.children = [mesh];
    gl.render(scene, camera);
    scene.children = [];
    gl.setViewport(this.#was);
    mesh.visible = visible;
    mesh.frustumCulled = frustumCulled;
    if (count === 0) parts.count = count;
    if (many === 0) geometry.instanceCount = many;
    done?.();
  }
  /** Nothing waits any more. */
  stop() {
    for (const { done } of this.#list.splice(0)) done?.();
  }
}
/** Not in every frame, so that a slow device keeps up. */
const EVERY = 4;
/** In milliseconds, much less than one picture. */
const QUICK = 3;
/** Only what needs neither the lamps nor the air of the place, because here it is drawn without them. */
const own = (m?: Material | Material[]) => {
  const s = m as ShaderMaterial | undefined;
  return !!s?.isShaderMaterial && !s.lights && !s.fog;
};
/** How the graphics chip draws it: the program, and what it is set to. */
function wayOf(mesh: Mesh) {
  const m = mesh.material as ShaderMaterial;
  const how = [m.type, m.side, m.blending, m.transparent, m.depthWrite, m.depthTest, m.stencilWrite];
  return [
    ...how,
    (mesh as { isInstancedMesh?: boolean }).isInstancedMesh,
    m.vertexShader,
    m.fragmentShader,
  ].join("|");
}
interface Renderer {
  getViewport(v: Vector4): Vector4;
  setViewport(x: number | Vector4, y?: number, w?: number, h?: number): void;
  render(scene: Scene, camera: Camera): void;
}
