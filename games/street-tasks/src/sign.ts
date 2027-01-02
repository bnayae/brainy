/**
 * What the app knows of the streets in which one learns by walking: the name of each street, and that something comes
 * there. All the rest of it comes with the street and not before, so nothing is brought here (docs/speed.md).
 */
export const streets = {
  fractions: () => import("./view/fractions"),
  times: () => import("./view/market"),
  harbour: () => import("./view/quays"),
  biology: () => import("./view/biology"),
  body: () => import("./view/bones"),
  chemistry: () => import("./view/table"),
  countries: () => import("./view/countries"),
  geometry: () => import("./view/geometry"),
  square: () => import("./view/plaza"),
};
