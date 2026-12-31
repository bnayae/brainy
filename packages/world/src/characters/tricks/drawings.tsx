import type { ReactNode } from "react";
import type { TrickName } from "./index";

/**
 * What the action button says while each of the powers is next: a name for a screen reader, and a drawing in lines for
 * the eyes. A new power can't be left without them.
 */
export const drawings: Record<TrickName, { name: { he: string; en: string }; lines: ReactNode }> = {
  birds: {
    name: { he: "לשלוח להקת ציפורים", en: "Send a flock of birds" },
    lines: (
      <g strokeWidth="3">
        <path d="M4 20c6-4 10-2 13 4 3-7 8-9 14-7-6 2-10 7-13 15-2-6-7-11-14-12zM28 34c3-2 5-1 7 2 2-4 5-5 9-4-4 2-6 4-8 9-1-4-4-6-8-7z" />
      </g>
    ),
  },
  bow: {
    name: { he: "לירות חץ של אור", en: "Shoot an arrow of light" },
    lines: (
      <g strokeWidth="3">
        <path d="M14 6c18 4 24 18 20 34M14 6l20 34M6 38L40 10M40 10l-8 1M40 10l-2 8M6 38l1-6M6 38l6 0" />
      </g>
    ),
  },
  cloud: {
    name: { he: "לשלוח ענן קטן", en: "Send a little cloud" },
    lines: (
      <g strokeWidth="3">
        <path d="M14 26a7 7 0 0 1 0-14 10 10 0 0 1 19-1 7.5 7.5 0 0 1 1 15z" />
        <path d="M15 33l-2 6M24 33l-2 6M33 33l-2 6" />
      </g>
    ),
  },
  crane: {
    name: { he: "להקים מנוף", en: "Raise a crane" },
    lines: (
      <g strokeWidth="3">
        <path d="M14 44V8M20 44V8M14 44l6-8-6-8 6-8-6-8M6 12h36M17 4L6 12M17 4l22 8M36 12v12M31 32l5-8 5 8z" />
      </g>
    ),
  },
  doors: {
    name: { he: "להושיט יד דרך הדלת", en: "Reach through the door" },
    lines: (
      <g strokeWidth="3">
        <ellipse cx="11" cy="33" rx="6" ry="9" />
        <ellipse cx="34" cy="17" rx="10" ry="13" />
        <path d="M34 14v14M34 28l-4 5M34 28l4 5" />
      </g>
    ),
  },
  lock: {
    name: { he: "לסובב את המנעול", en: "Turn the lock" },
    lines: (
      <g strokeWidth="3">
        <path d="M27 7a17 17 0 1 1-6 0" transform="rotate(55 24 24)" />
        <path d="M26 14.5a9.7 9.7 0 1 1-4 0" transform="rotate(205 24 24)" />
        <circle cx="24" cy="24" r="2.5" fill="currentColor" />
        <path d="M24 2v7M20.5 6 24 9.5 27.5 6" />
      </g>
    ),
  },
  marble: {
    name: { he: "לשלוח גולה במסלול", en: "Send a marble down its track" },
    lines: (
      <g strokeWidth="3">
        <path d="M4 14c8 0 8 22 18 22s12-18 3-18-7 18 6 18 8-14 13-14" />
        <circle cx="8" cy="9" r="4" />
      </g>
    ),
  },
  plane: {
    name: { he: "להטיס מטוס", en: "Fly a plane" },
    lines: (
      <g strokeWidth="3">
        <path d="M6 25l36-13-12 28-8-12zM22 28L42 12M22 28v11l5-6" />
      </g>
    ),
  },
  pull: {
    name: { he: "למשוך את האור מרחוק", en: "Pull the light from afar" },
    lines: (
      <g strokeWidth="3">
        <path d="M30 6h12v12H30zM30 8C18 10 12 18 8 38M31 17C24 20 16 28 9 40M41 18C34 28 24 34 10 41" />
      </g>
    ),
  },
  rings: {
    name: { he: "להרעיד את האוויר", en: "Make the air ring" },
    lines: (
      <g strokeWidth="3">
        <path d="M24 24v.1M24 15c5-2 9 2 9 7s-1 11-7 11-12-2-11-9 4-7 9-9zM24 7c8-3 16 5 17 13s-3 20-13 21S8 38 7 26 14 10 24 7z" />
      </g>
    ),
  },
  sign: {
    name: { he: "לכתוב סימן באוויר", en: "Write a sign in the air" },
    lines: (
      <g strokeWidth="3">
        <circle cx="24" cy="24" r="18" />
        <path d="M24 22c-6-3-5-11 0-11s6 8 0 11zM24 24c-1 7-9 9-11 5s4-9 11-5zM24 24c7-4 13 1 11 5s-10 2-11-5z" />
      </g>
    ),
  },
  stones: {
    name: { he: "להרים אבנים", en: "Raise the stones" },
    lines: (
      <g strokeWidth="3">
        <path d="M10 16l6-3 5 4-2 6-7 1zM28 8l7 1 2 6-6 4-5-4zM29 26l6-2 5 5-3 6-7-1zM9 40h30M14 34v-3M22 35v-4" />
      </g>
    ),
  },
  truck: {
    name: { he: "לשלוח משאית", en: "Send a truck" },
    lines: (
      <g strokeWidth="3">
        <path d="M4 34V16h22v18M26 22h9l8 7v5h-3M10 34h20" />
        <circle cx="12" cy="36" r="4" />
        <circle cx="34" cy="36" r="4" />
        <path d="M9 16v-5h6v5M17 16V9h6v7" />
      </g>
    ),
  },
  wave: {
    name: { he: "להקים גל מהשלולית", en: "Raise a wave from the puddle" },
    lines: (
      <g strokeWidth="3">
        <path d="M4 38c8 0 8-24 24-26 9-1 15 6 14 12-3-4-9-5-12-1s0 11 8 15z" />
        <path d="M4 43h40" />
      </g>
    ),
  },
  whirl: {
    name: { he: "לשלוח מערבולת", en: "Send a whirl of air" },
    lines: (
      <g strokeWidth="3">
        <path d="M8 10c10 5 24 5 32 0M12 18c8 4 18 4 25 0M17 26c6 3 11 3 16 0M20 33c3 2 7 2 9 0M23 40h3" />
      </g>
    ),
  },
};
