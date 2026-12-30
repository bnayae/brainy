// Where a player may stand and where the camera may be. Only numbers: no pictures and no three.js, so the looks can change without it.
// walk = { room: [x0, x1, z0, z1], posts: [[x, z, r]], boxes: [[x, z, turn, half width, half depth]] }, in metres. The room ends at the house fronts.
const cl = (v, a, b) => Math.min(b, Math.max(a, v));
export const BODY = 0.34;
/** the point nearest to (x, z) where a body fits */
export function stand(walk, x, z, body = BODY) {
  for (let k = 0; k < 3; k++) {
    for (const [px, pz, r] of walk.posts) {
      const dx = x - px,
        dz = z - pz,
        q = Math.hypot(dx, dz),
        R = r + body;
      if (q < 1e-6) x = px + R;
      else if (q < R) {
        x = px + (dx / q) * R;
        z = pz + (dz / q) * R;
      }
    }
    for (const [bx, bz, turn, w, d] of walk.boxes) {
      const c = Math.cos(turn),
        s = Math.sin(turn),
        dx = x - bx,
        dz = z - bz;
      let u = dx * c - dz * s,
        v = dx * s + dz * c;
      const W = w + body,
        D = d + body;
      if (Math.abs(u) >= W || Math.abs(v) >= D) continue;
      if (W - Math.abs(u) < D - Math.abs(v)) u = u < 0 ? -W : W;
      else v = v < 0 ? -D : D;
      x = bx + u * c + v * s;
      z = bz - u * s + v * c;
    }
    x = cl(x, walk.room[0] + body, walk.room[1] - body);
    z = cl(z, walk.room[2] + body, walk.room[3] - body);
  }
  return [x, z];
}
