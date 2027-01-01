// The planks over the gates between the living garden and the street of the body. Their picture is made by boards.py.
import { squeeze } from "../place-file.mjs";

/** Where each plank is in the picture: from the left and from below. */
const ON = {
  body: { u: [8 / 512, 504 / 512], v: [135 / 256, 249 / 256] },
  biology: { u: [8 / 512, 504 / 512], v: [7 / 256, 121 / 256] },
};
/** Half of its width, height and depth, in metres. */
const [w, h, d] = [1.35, 0.31, 0.05];

/** The sign over a ring: the word on both sides, and plain wood at its edges. `ring` is the part with the rings. */
export function sign(to, sheet, ring, spot) {
  const y = ring.at[0][1] + ring.at[1][1] * 65535 + h - 0.07;
  const [P, U, S, I] = [[], [], [], []];
  const { u, v } = ON[to];
  const side = (corners, [a, b]) => {
    const n = S.length;
    corners.forEach(([px, py, pz], i) => {
      P.push(px * w, y + py * h, pz * d);
      U.push(i === 0 || i === 3 ? a : b, v[i < 2 ? 0 : 1]);
      S.push(255);
    });
    I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const plain = [u[0] + 0.012, u[0] + 0.02];
  side([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], u); // biome-ignore format: a face in a line
  side([[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], u); // biome-ignore format: the same
  side([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], plain); // biome-ignore format: the same
  side([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], plain); // biome-ignore format: the same
  side([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], plain); // biome-ignore format: the same
  side([[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], plain); // biome-ignore format: the same
  const [p, q] = [squeeze(P, 3), squeeze(U, 2)];
  return {
    name: `sign-to-${to}`,
    sheet,
    spots: [spot],
    at: p.at,
    on: q.at,
    own: { P: p.data, U: q.data, S: Uint8Array.from(S), I: Uint16Array.from(I) },
  };
}
