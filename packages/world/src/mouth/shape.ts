import { Group, Matrix4 } from "three";
import { neck, Roof, Room, Uvula } from "./inside";
import { Face, HINGE } from "./lips";
import type { Pose } from "./poses";
import type { Form, Sheet } from "./sheet";
import { gum, teeth } from "./teeth";
import { Tongue } from "./tongue";

/**
 * A mouth inside of her face, from the lips to the throat. All of it is our own work, with no model of anybody in it.
 * Lengths are in centimetres: x to the sides, y up, z out of the face, and 0,0,0 is the edge of the upper front teeth.
 */
export class Shape {
  readonly group = new Group();
  readonly lips = new Face();
  readonly tongue = new Tongue();
  readonly roof = new Roof();
  readonly room = new Room();
  readonly uvula = new Uvula();
  readonly gums = [gum(0), gum(1)] as const;
  readonly teeth = [teeth(0), teeth(1)] as const;
  readonly neck = neck();
  readonly #jaw = new Group();

  constructor() {
    const { lips, tongue, roof, room, uvula, gums, teeth } = this;
    for (const part of [this.neck, lips, tongue, roof, room, uvula, gums[0], teeth[0]])
      this.group.add(part.mesh);
    this.#jaw.matrixAutoUpdate = false;
    this.#jaw.add(gums[1].mesh, teeth[1].mesh);
    this.group.add(this.#jaw);
  }
  /** Everything that has a light of its own for each pose, in the order of the file (light.ts). */
  get lit(): readonly Form[] {
    return [this.lips, this.tongue, this.roof, this.room, this.uvula, ...this.gums, ...this.teeth];
  }
  /** What has another form in every pose. */
  get moves(): readonly Sheet[] {
    return [this.lips, this.tongue, this.roof, this.room, this.uvula];
  }
  set(pose: Pose) {
    this.open(pose.jaw);
    this.lips.set(pose);
    this.room.set(pose, this.lips);
    this.roof.set(pose);
    this.uvula.set(pose);
    this.tongue.set(pose);
  }
  /** Turns the lower jaw with its teeth round the hinge. */
  open(jaw: number) {
    this.#jaw.matrix
      .makeTranslation(0, HINGE.y, HINGE.z)
      .multiply(turn.makeRotationX(jaw))
      .multiply(back.makeTranslation(0, -HINGE.y, -HINGE.z));
    this.#jaw.matrixWorldNeedsUpdate = true;
  }
  /** From here on it is only drawn: whoever shows it moves the points, and a quarter of the triangles do. */
  simple() {
    for (const part of [...this.lit, this.neck]) part.simple();
  }
  dispose() {
    for (const part of [...this.lit, this.neck]) part.shape.dispose();
  }
}
const [turn, back] = [new Matrix4(), new Matrix4()];
