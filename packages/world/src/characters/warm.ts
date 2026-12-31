import { type Camera, type InstancedBufferGeometry, type Mesh, type Object3D, Scene, Vector4 } from "three";

/**
 * Whatever isn't seen yet, such as the light of a power, is drawn once ahead of time, so that the picture doesn't stop
 * when it is needed. One thing in a frame, on a single pixel, just before the real picture is drawn over it.
 */
export class Warm {
  #list: { mesh: Mesh; done?(): void }[] = [];
  #scene = new Scene();
  #was = new Vector4();

  constructor() {
    this.#scene.matrixWorldAutoUpdate = false;
  }
  /** Ends when everything in the group was drawn once. */
  all(group: Object3D): Promise<void> {
    return new Promise((done) => {
      const meshes: Mesh[] = [];
      group.traverse((o) => {
        if ((o as Mesh).material && (o as Mesh).geometry) meshes.push(o as Mesh);
      });
      if (!meshes.length) return done();
      meshes.forEach((mesh, i) => {
        this.#list.push(i === meshes.length - 1 ? { mesh, done } : { mesh });
      });
    });
  }
  /** In a frame, before the picture. */
  step(gl: Renderer, camera: Camera) {
    const next = this.#list.shift();
    if (!next) return;
    const { mesh, done } = next;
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
interface Renderer {
  getViewport(v: Vector4): Vector4;
  setViewport(x: number | Vector4, y?: number, w?: number, h?: number): void;
  render(scene: Scene, camera: Camera): void;
}
