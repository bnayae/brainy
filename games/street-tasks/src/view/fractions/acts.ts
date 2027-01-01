import type { Act } from "@brainy/world/town";

/** A hammer: whatever lies there breaks into parts of one size. */
export const BREAK: Act = {
  name: "לשבור",
  drawing:
    "M4 9.500l5.500-5.500 4 4L8 13.500zM10.800 10.800L19.500 19.500M16 4.500l1.500-1.500M18.500 8l2-.500M12.500 3l-.300-.800",
};
export const CHECK: Act = { name: "לבדוק", drawing: "M4.500 12.500l5 5L19.500 7" };
/** A tick in a circle on the ground. */
export function tick(c: CanvasRenderingContext2D, w: number) {
  c.lineWidth = w * 0.07;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = "#fffaf0";
  c.beginPath();
  c.moveTo(w * 0.3, w * 0.52);
  c.lineTo(w * 0.44, w * 0.66);
  c.lineTo(w * 0.71, w * 0.37);
  c.stroke();
}
