import { BufferAttribute, Mesh, PlaneGeometry, type ShaderMaterial, type Texture } from "three";
import type { GateSpot } from "./data";
import type { What } from "./finished";
import type { TownPlace } from "./places";
import type { PlaceScene } from "./scene";

/** A picture on the ground of a place, behind the circle of a gate that has no ring. */
export class Lying {
  readonly #mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #map: Texture;
  constructor({ lying }: TownPlace, gates: readonly GateSpot[], place: PlaceScene, map: Texture) {
    const { to, wide, deep } = lying as What;
    const gate = gates.find((g) => g.to === to) as GateSpot;
    const shape = new PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(0, 0, -deep / 2);
    shape.setAttribute("shade", new BufferAttribute(new Float32Array(4).fill(1), 1));
    const painted = place.painted(map);
    painted.polygonOffset = true;
    painted.polygonOffsetFactor = -2;
    painted.polygonOffsetUnits = -2;
    this.#map = map;
    this.#mesh = new Mesh(shape, painted);
    this.#mesh.position.set(gate.x, 0.02, gate.z);
    this.#mesh.rotation.y = gate.turn;
    place.scene.add(this.#mesh);
  }
  dispose() {
    this.#mesh.geometry.dispose();
    this.#mesh.material.dispose();
    this.#map.dispose();
  }
}
