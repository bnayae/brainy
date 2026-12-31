import { type Object3D, PerspectiveCamera, type WebGLRenderer } from "three";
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
const canvas = document.getElementById("c") as HTMLCanvasElement;
localStorage.setItem("brainy.street.level", "2");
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
  gl.setPixelRatio(1);
  gl.setSize(1536, 1536 / WIDE, false);
  for (const o of hidden) o.visible = false;
  draw.call(this, gl, wide, hidden);
  const { x, y, z } = eye.position;
  const down = -Math.asin(Math.max(-1, Math.min(1, eye.getWorldDirection(eye.position.clone()).y)));
  take(canvas.toDataURL("image/png"), [x, y, z, down]);
  take = null;
};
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
