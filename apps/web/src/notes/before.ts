/**
 * The screen as it was before the menu covered it, for whoever goes on to write to us. It is taken on the press that opens
 * the menu, stays in the memory of the device, and is thrown away with the next one. Here is only what has to happen in that
 * moment. Making a picture of it waits until the box is open (picture.ts).
 */
export interface Before {
  /** Where one was. */
  id: string;
  place: string;
  /** What was asked there. */
  ask?: string;
  /** How far one was. */
  done?: number;
  of?: number;
  width: number;
  height: number;
  /** What lay over the world: words and buttons. */
  over?: HTMLElement;
  /** The world itself, small, and where on the screen it was. */
  world?: Promise<{ picture: HTMLCanvasElement; at: DOMRect } | undefined>;
}
let before: Before | undefined;
export const screenBefore = () => before;

/** The longest side of the picture, in pixels. */
export const LONG = 800;
const words = (e?: Element | null) => e?.textContent?.replace(/\s+/g, " ").trim() || undefined;

/** The world is drawn anew for every picture and is gone right after, so it is copied in the very frame that drew it. */
function copy(canvas: HTMLCanvasElement): Before["world"] {
  return new Promise((done) =>
    requestAnimationFrame(() => {
      try {
        const small = Math.min(1, LONG / Math.max(canvas.width, canvas.height));
        const picture = document.createElement("canvas");
        picture.width = Math.round(canvas.width * small);
        picture.height = Math.round(canvas.height * small);
        picture.getContext("2d")?.drawImage(canvas, 0, 0, picture.width, picture.height);
        done({ picture, at: canvas.getBoundingClientRect() });
      } catch {
        done(undefined);
      }
    }),
  );
}

export function rememberScreen(where: { id: string; place: string }) {
  const frame = document.querySelector<HTMLElement>(".b-frame");
  const bar = frame?.querySelector('[role="progressbar"]');
  const canvas = [...(frame?.querySelectorAll("canvas") ?? [])].sort(
    (a, b) => b.width * b.height - a.width * a.height,
  )[0];
  before = {
    ...where,
    ask: words(
      frame?.querySelector("main .b-panel.b-over h2, main .qq-ask") ?? frame?.querySelector("main .tw-said"),
    ),
    done: bar ? Number(bar.getAttribute("aria-valuenow")) : undefined,
    of: bar ? Number(bar.getAttribute("aria-valuemax")) : undefined,
    width: innerWidth,
    height: innerHeight,
    over: frame?.cloneNode(true) as HTMLElement | undefined,
    world: canvas && copy(canvas),
  };
}
