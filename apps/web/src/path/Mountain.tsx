import { dir } from "@brainy/language";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Line } from "./line";
import { drawMountain, type Frame, lampAt, lookAt, type Pictures, picturesFor } from "./mountain";

/** So often it is drawn again while it lives, and so many pixels there are at most in one of the screen. */
const EVERY = 1000 / 30;
const SHARP = 2;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Something at the foot of the mountain, such as the name of a month. */
export interface Mark {
  x: number;
  text: string;
  now?: boolean;
}
const marked = (
  c: CanvasRenderingContext2D,
  all: readonly Mark[],
  at: (x: number) => number,
  y: number,
  css: CSSStyleDeclaration,
) => {
  c.font = `600 16px ${css.fontFamily}`;
  const halfOf = (m: Mark) => c.measureText(m.text).width / 2;
  // Today is always there, and a month that is too close to what comes after it isn't written.
  const shown = all.reduceRight<Mark[]>((kept, m) => {
    const after = kept[0];
    return after && at(after.x) - at(m.x) < halfOf(after) + halfOf(m) + 18 ? kept : [m, ...kept];
  }, []);
  const first = shown[0];
  const last = shown.at(-1);
  if (!first || !last) return;
  c.strokeStyle = c.fillStyle = css.color;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(at(first.x), y);
  c.lineTo(at(last.x), y);
  for (const { x } of shown) {
    c.moveTo(at(x), y - 5);
    c.lineTo(at(x), y + 5);
  }
  c.stroke();
  c.textAlign = "center";
  c.direction = dir;
  for (const { x, text, now } of shown) {
    c.fillStyle = now ? css.getPropertyValue("--sky-tie") : css.color;
    c.font = `${now ? 600 : 500} 16px ${css.fontFamily}`;
    const half = c.measureText(text).width / 2 + 8;
    // A name whose place is still in the picture is read whole.
    c.fillText(text, at(x) >= 0 ? Math.max(half, at(x)) : at(x), y + 26);
  }
};

/**
 * The mountain, as large as the box that it is in. Where it is longer than that, a finger or the wheel moves along the path.
 * `frame` says how it lies in a box of this size.
 */
export function Mountain({
  line,
  character,
  frame,
  chosen = -1,
  young,
  marks,
  onPress,
  onRing,
}: {
  line: Line;
  character: string;
  frame(w: number, h: number): Frame;
  chosen?: number;
  /** Lanterns that are lit while one looks, by their order. */
  young?: readonly number[];
  /** What lies at the foot of it, and how high, from the top. */
  marks?: { all: readonly Mark[]; high(w: number, h: number): number };
  /** The lantern that was pressed: the last one and one more is the next step. Null: beside them. */
  onPress?(i: number | null): void;
  /** Where the chosen lantern is on the screen. */
  onRing?(at: [x: number, y: number] | null): void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pictures, setPictures] = useState<Pictures>();
  const way = useRef(1);
  const now = useRef({ line, frame, chosen, young, marks, onPress, onRing });
  now.current = { line, frame, chosen, young, marks, onPress, onRing };
  const draw = useRef<(again?: boolean) => void>(undefined);
  useEffect(() => {
    let here = true;
    picturesFor(character, document.documentElement.dataset.look === "sketch").then(
      (p) => here && setPictures(p),
      () => {
        // The words and the numbers say it all the same.
      },
    );
    return () => {
      here = false;
    };
  }, [character]);
  useEffect(() => {
    const e = canvas.current;
    const c = e?.getContext("2d");
    if (!e || !c || !pictures) return;
    const still = document.createElement("canvas");
    const s = still.getContext("2d") as CanvasRenderingContext2D;
    const css = getComputedStyle(e);
    let size: [number, number] = [0, 0];
    let fresh = true;
    let rang = "";
    const paint = (t: number) => {
      const [w, h] = size;
      if (!w || !h) return;
      const { line, frame, chosen, young, marks, onRing } = now.current;
      const look = lookAt(line, frame(w, h), way.current);
      if (fresh) drawMountain(s, pictures, line, look, { scale, part: "still" });
      fresh = false;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(still, 0, 0);
      drawMountain(c, pictures, line, look, { scale, t, chosen, young: calm() ? [] : young, part: "alive" });
      c.setTransform(scale, 0, 0, scale, 0, 0);
      if (marks && chosen < 0) marked(c, marks.all, (x) => (x - look.x) * look.unit, marks.high(w, h), css);
      const ring = chosen < 0 ? null : lampAt(line, look, chosen);
      if (`${ring}` !== rang) {
        rang = `${ring}`;
        onRing?.(ring);
      }
    };
    let scale = 1;
    const began = performance.now();
    const time = () => (calm() ? 0 : (performance.now() - began) / 1000);
    draw.current = (again = true) => {
      fresh ||= again;
      paint(time());
    };
    const fits = () => {
      size = [e.clientWidth, e.clientHeight];
      scale = Math.min(SHARP, devicePixelRatio || 1);
      for (const x of [e, still]) {
        x.width = Math.round(size[0] * scale);
        x.height = Math.round(size[1] * scale);
      }
      draw.current?.();
    };
    const seen = new ResizeObserver(fits);
    seen.observe(e);
    fits();
    let id = 0;
    let last = 0;
    const on = (ms: number) => {
      id = requestAnimationFrame(on);
      if (ms - last < EVERY || document.hidden) return;
      last = ms;
      paint(time());
    };
    if (!calm()) id = requestAnimationFrame(on);
    return () => {
      cancelAnimationFrame(id);
      seen.disconnect();
      draw.current = undefined;
      // A canvas that is gone may still hold its memory for a while on a phone.
      still.width = still.height = 0;
    };
  }, [pictures]);
  // Another subject begins at whoever plays, and a lantern that is told about comes into the picture.
  const was = useRef(line);
  useLayoutEffect(() => {
    if (was.current !== line) way.current = 1;
    was.current = line;
    const e = canvas.current;
    if (e && chosen >= 0) {
      const [w, h] = [e.clientWidth, e.clientHeight];
      const look = lookAt(line, frame(w, h), way.current);
      const [x] = lampAt(line, look, chosen);
      const over = Math.min(0, x - 0.2 * w) + Math.max(0, x - 0.8 * w);
      if (look.moves) way.current = Math.min(1, Math.max(0, way.current + over / look.moves));
    }
    draw.current?.();
  }, [line, chosen, frame]);

  const held = useRef<{ x: number; way: number; moved: boolean } | null>(null);
  const moves = () => {
    const e = canvas.current as HTMLCanvasElement;
    return lookAt(line, frame(e.clientWidth, e.clientHeight), way.current).moves;
  };
  const to = (next: number) => {
    way.current = Math.min(1, Math.max(0, next));
    draw.current?.();
  };
  return (
    <canvas
      ref={canvas}
      className="mt"
      data-ready={!!pictures || undefined}
      aria-hidden
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = { x: e.clientX, way: way.current, moved: false };
      }}
      onPointerMove={(e) => {
        const h = held.current;
        if (!h) return;
        h.moved ||= Math.abs(e.clientX - h.x) > 8;
        const far = moves();
        if (h.moved && far) to(h.way - (e.clientX - h.x) / far);
      }}
      onPointerCancel={() => {
        held.current = null;
      }}
      onPointerUp={(e) => {
        const h = held.current;
        held.current = null;
        if (!h || h.moved || !onPress) return;
        const box = e.currentTarget.getBoundingClientRect();
        const look = lookAt(line, frame(box.width, box.height), way.current);
        let best: [number, number] = [40, -1];
        for (let i = 0; i <= line.lanterns.length; i++) {
          const [x, y] = lampAt(line, look, i);
          const d = Math.hypot(x - (e.clientX - box.left), y - (e.clientY - box.top));
          if (d < best[0]) best = [d, i];
        }
        onPress(best[1] < 0 ? null : best[1]);
      }}
      onWheel={(e) => {
        const far = moves();
        if (far) to(way.current + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / far);
      }}
    />
  );
}
