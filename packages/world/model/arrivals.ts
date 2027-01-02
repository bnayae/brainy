import "@fontsource-variable/rubik/index.css";
import { type Object3D, PerspectiveCamera, Vector3, type WebGLRenderer } from "three";
import { Forge, forge } from "../src/forge";
import { Sound } from "../src/street/sound";
import { placeById, places, type Stage, Town } from "../src/town";
import { PlaceScene } from "../src/town/scene";
import { spots } from "../src/ways/spots";

// A street, as one sees it on arriving there from the square, without whoever arrives. arrivals.mjs opens this page.
/**
 * The tangent of half the height of the picture, and how wide it is next to that. It is more than any screen shows in the
 * end, because on the way there one sees more of the ground.
 */
const [TALL, WIDE] = [0.9, 1.28];
const asked = new URLSearchParams(location.search);
const id = asked.get("place") ?? "";
/** Out of a mirror instead: the way through that it is, seen from its glass. */
const from = spots[id]?.[asked.get("mirror") ?? ""];
/** Instead of that: as it is seen through a gate (`view`), or from high up for the near map (`map`). */
const kind = asked.get("kind");
const canvas = document.getElementById("c") as HTMLCanvasElement;
// From high up everything is far away, and would be lost in the mist.
if (kind === "map") {
  const given = WebGL2RenderingContext.prototype.shaderSource;
  WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
    given.call(this, shader, text.replace("vec3 mist(vec3 c,vec3 p){", "$&return c;"));
  };
}
// The street of words is shown in the language that one learns there.
localStorage.setItem("brainy.language", "en");
localStorage.setItem("brainy.street.detail", "2");
let take: ((picture: string, eye: number[]) => void) | null = null;
const draw = PlaceScene.prototype.draw;
PlaceScene.prototype.draw = function (gl: WebGLRenderer, eye: PerspectiveCamera, hidden: Object3D[] = []) {
  if (!take) return draw.call(this, gl, eye, hidden);
  // From behind the gate that one came out of: it isn't in the picture, as a sideways screen doesn't see it either.
  const wide = new PerspectiveCamera(
    (Math.atan(TALL) * 360) / Math.PI,
    WIDE,
    from ? 0.1 : Math.min(2.3, (eye.position.y / TALL) * 0.95),
    900,
  );
  wide.position.copy(eye.position);
  wide.quaternion.copy(eye.quaternion);
  if (from) {
    const [s, c] = [Math.sin(from.turn), Math.cos(from.turn)];
    wide.position.set(from.x + s * 0.7, 1.5, from.z + c * 0.7);
    wide.lookAt(from.x + s * 9, 1.5, from.z + c * 9);
  }
  let size = [1536, 1536 / WIDE];
  if (kind === "view") {
    // `eye`: from elsewhere, where something stands before the sign of the place: from x, y, z to x, y, z.
    const [x = -0.9, y = 2.5, z = 24.6, tx = 0.7, ty = 2.9, tz = 0] = (asked.get("eye") ?? "")
      .split(",")
      .filter(Boolean)
      .map(Number);
    wide.position.set(x, y, z);
    wide.lookAt(tx, ty, tz);
    wide.fov = 50;
    wide.aspect = 16 / 9;
    wide.near = 0.25;
    wide.updateProjectionMatrix();
    size = [2048, 1152];
  }
  if (kind === "map") size = above(wide);
  gl.setPixelRatio(1);
  gl.setSize(size[0] as number, size[1] as number, false);
  for (const o of hidden) o.visible = false;
  draw.call(this, gl, wide, hidden);
  const { x, y, z } = eye.position;
  const down = -Math.asin(Math.max(-1, Math.min(1, eye.getWorldDirection(eye.position.clone()).y)));
  take(canvas.toDataURL("image/png"), [x, y, z, down]);
  take = null;
};
const raw = await new Response(
  (await fetch((placeById(id) ?? places[0]).file)).body?.pipeThrough(new DecompressionStream("gzip")),
).arrayBuffer();
/** What one can walk in. */
const { room } = JSON.parse(
  new TextDecoder().decode(new Uint8Array(raw, 4, new DataView(raw).getUint32(0, true))),
).place.walk as { room: [number, number, number, number] };
/** Twenty degrees of a far camera, as design/2026-12-30-painted/view/bird.mjs has it: `maps.json` belongs to this picture. */
function above(cam: PerspectiveCamera) {
  const [x0, x1, z0, z1] = room;
  const [x, far, a] = [(x0 + x1) / 2, 150 + (z1 - z0), (50 * Math.PI) / 180];
  Object.assign(cam, { fov: 20, aspect: 1, near: 1 });
  cam.position.set(x, far * Math.sin(a), (z0 + z1) / 2 + far * Math.cos(a));
  cam.lookAt(x, 0, (z0 + z1) / 2);
  cam.updateMatrixWorld(true);
  // The houses on our side are cut off, or their roofs would hide what is behind them.
  cam.near = -new Vector3(x, 0, z1).applyMatrix4(cam.matrixWorldInverse).z - 1.8;
  cam.updateProjectionMatrix();
  const on = [x0 - 2, x1 + 2].flatMap((x) =>
    [z0 - 11, z1 + 0.4].map((z) => new Vector3(x, 0, z).project(cam)),
  );
  const [l, r] = [Math.min(...on.map((v) => v.x)), Math.max(...on.map((v) => v.x))];
  const [t, b] = [Math.min(...on.map((v) => -v.y)), Math.max(...on.map((v) => -v.y))];
  const scale = 1300 / Math.max(r - l, b - t);
  const size = [Math.round((r - l) * scale), Math.round((b - t) * scale)] as const;
  cam.setViewOffset(2 * scale, 2 * scale, (l + 1) * scale, (t + 1) * scale, ...size);
  return size.map((n) => n * 2);
}
// The forge is a game, with what lives in it. Its circles wake only once one is there.
const own = id === "forge" && { place: forge, live: (stage: Stage) => new Forge(stage) };
const town = new Town(canvas, {
  place: placeById(id) ?? places[0],
  ...own,
  from: "square",
  calm: false,
  adapt: false,
  sound: new Sound(),
});
await town.load();
Object.assign(window, {
  // The camera has settled behind the player by then.
  arrival: async () => {
    await new Promise((done) => setTimeout(done, 15_000));
    return new Promise((done) => {
      take = (picture, [x = 0, y = 0, z = 0, tilt = 0]) => {
        const back = Math.hypot(x - town.at.x, z - town.at.z);
        done({ picture, seen: { high: y, back, tilt, tall: TALL, wide: WIDE } });
      };
    });
  },
});
