import * as T from "three";
import { Many } from "../plays/things";
import type { MakeHint } from "./hint";

/** At the far side of the quay, away from the carts that are loaded there: a pile next to those would look like one more task. */
const AT = { x: 16.2, z: 16, turn: -1 };
const ROWS = 3;
const COLUMNS = 4;
const WIDE = 0.86;
const HIGH = 0.8;
/** The last one hangs so high, and comes down so far that one sees where it belongs, in metres. */
const HANGS = 2.1;
const OVER = 0.3;
const ROPE = 16;

/** To the multiplication table: the crates that are divided here stand in rows, and rows are what one multiplies. */
export const make: MakeHint = (o) => {
  const { kit } = o;
  const { x, z, turn } = AT;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const place = (column: number, row: number) => {
    const a = (column - (COLUMNS - 1) / 2) * WIDE;
    return { x: x + c * a, y: row * HIGH, z: z - s * a, turn };
  };
  const crates = Many.of(o, "crate", ROWS * COLUMNS);
  const last = ROWS * COLUMNS - 1;
  for (let i = 0; i < last; i++) crates.put(i, place(i % COLUMNS, Math.floor(i / COLUMNS)));
  const end = place(COLUMNS - 1, ROWS - 1);

  // Four ropes from its corners, and the one that it hangs on.
  const hemp = { tint: "#7a5a3c" };
  const ropes = kit.solid();
  const line = (from: T.Vector3, to: T.Vector3, r: number) => {
    const way = to.clone().sub(from);
    const g = new T.CylinderGeometry(r, r, way.length(), 7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.clone().normalize()));
    ropes.add(g, hemp, from.clone().addScaledVector(way, 0.5).toArray(), 0.006);
  };
  const knot = new T.Vector3(0, 1.45, 0);
  for (const a of [-0.38, 0.38]) for (const b of [-0.38, 0.38]) line(new T.Vector3(a, 0.78, b), knot, 0.018);
  line(knot, new T.Vector3(0, ROPE, 0), 0.026);
  const rope = ropes.build();

  const near = { value: 0 };
  // Light runs along the rows, and then up the columns.
  const grid = kit.pane(
    new T.PlaneGeometry(COLUMNS * WIDE, ROWS * HIGH).translate(0, (ROWS * HIGH) / 2, 0),
    `void main(){vec2 q=vU*vec2(${COLUMNS}.,${ROWS}.),e=abs(q-floor(q+.5));float a=smoothstep(.15,.75,near),b=smoothstep(.45,1.,near);float row=(smoothstep(.035,0.,e.y)+exp(-e.y*16.)*.42)*smoothstep(0.,.3,a*1.3-vU.x),col=(smoothstep(.030,0.,e.x)+exp(-e.x*18.)*.34)*smoothstep(0.,.3,b*1.3-vU.y);vec3 c=vec3(1.,.72,.25)*row+vec3(.35,.85,1.)*col;if(q.x>${COLUMNS - 1}.&&q.y>${ROWS - 1}.)c*=.75;gl_FragColor=vec4(c*(.78+.07*sin(time*2.)),1.);}`,
    { near },
    {
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
    },
  );
  grid.position.set(x + s * 0.44, 0, z + c * 0.44);
  grid.rotation.y = turn;
  grid.renderOrder = 6;
  const group = new T.Group();
  group.add(crates.mesh, rope, grid);
  return {
    group,
    at: new T.Vector3(x + s * 0.44, (ROWS * HIGH) / 2, z + c * 0.44),
    low: 1.34,
    wide: 1.9,
    wakes: [11, 8.5],
    stops: [x, z, turn, (COLUMNS * WIDE) / 2, 0.42, ROWS * HIGH],
    step({ t, dt, near: much }) {
      near.value = much;
      kit.time.value = t;
      grid.visible = much > 0;
      const y = end.y + OVER + HANGS * (1 - much);
      const way = turn + 0.1 + 0.05 * Math.sin(t) * (1 - 0.6 * much);
      crates.put(last, { ...end, y, turn: way });
      crates.step(dt);
      rope.position.set(end.x, y, end.z);
      rope.rotation.y = way;
    },
    dispose: () => crates.dispose(),
  };
};
