import { Button, Stick } from "@brainy/ui";
import type { Point as Pixel, Street } from "@brainy/world/street";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { largest, type Session, type TaskView, type Triangle } from "../logic";
import { CornerOn, Drawing, path, slice } from "./drawing";
import { Bulb, Energy, Hand } from "./icons";
import { useKeys } from "./keys";

const slots = [0, 1, 2] as const;
const goOn: Record<NonNullable<TaskView["next"]>, string> = {
  again: "לנסות שוב",
  together: "פותרים יחד דומה",
  task: "למשימה הבאה",
  summary: "לסיכום",
};
/** What lies over the street: the question above, the buttons below, and in a low window the stick and buttons at the sides. */
function insets(w: number, h: number): [top: number, bottom: number, sides?: number] {
  if (w <= 560) return [196, 250];
  if (h <= 480) return [76, 10, 100];
  return [150, 84];
}

/** One task on the screen. What is shown comes from `task`, and what is pressed goes to `session`. */
export function Play({
  task,
  session,
  street,
  press,
  children,
}: {
  task: TaskView;
  session: Session;
  /** Null when the round is solved on paper, or while the street is still being built. */
  street: Street | null;
  press(index: number): void;
  /** What lies over the task. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { how, open } = session;
  useKeys(session, street, press);
  useEffect(() => {
    if (!street || !box.current) return;
    const watch = new ResizeObserver(([e]) =>
      street.setInsets(...insets(e?.contentRect.width ?? 0, e?.contentRect.height ?? 0)),
    );
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [street]);

  return (
    <div className="gt-play" ref={box} data-how={how} data-stand={task.stand}>
      <div className="b-panel gt-ask" data-told={task.told ?? "ask"}>
        <div aria-live="polite">
          <h2>{task.title}</h2>
          {task.text && <p>{task.text}</p>}
        </div>
        {task.next && (
          <Button autoFocus onClick={() => session.goOn()}>
            {goOn[task.next]}
          </Button>
        )}
      </div>
      {how === "solve" ? (
        <Cards task={task} press={press} />
      ) : (
        street && (
          <>
            <Over task={task} street={street} choosing={how === "do"} press={press} />
            {how === "do" && (
              <>
                <Stick onMove={(x, y) => session.steer(x, y)} />
                <div className="gt-acts">
                  <Button aria-disabled={!open} onClick={() => session.act("throw")}>
                    <Energy /> לזרוק אנרגיה
                  </Button>
                  <Button look="quiet" aria-disabled={!open} onClick={() => session.act("touch")}>
                    <Hand /> לרוץ ולגעת
                  </Button>
                </div>
              </>
            )}
          </>
        )
      )}
      {task.hints !== null && (
        <div className="gt-hint">
          <Button look="quiet" aria-disabled={!open} onClick={() => session.hint()}>
            <Bulb /> {task.hints === 1 ? "עוד רמז" : "רמז"}
          </Button>
        </div>
      )}
      {children}
    </div>
  );
}

/** The three triangles on paper. */
function Cards({ task, press }: { task: TaskView; press(index: number): void }) {
  return (
    <div className="gt-cards">
      {slots.map((i) => {
        const t = task.things[i] as TaskView["things"][number];
        return (
          <button
            type="button"
            className="gt-card"
            key={i}
            aria-disabled={!t.free}
            data-state={t.mark === "wrong" ? "missed" : (t.mark ?? undefined)}
            onClick={() => press(i)}
          >
            <Drawing
              shape={t.shape}
              stand={task.stand}
              index={i}
              hint={task.pointed}
              corner={task.proven === i}
            />
            <strong>
              {i + 1}
              {t.kind && <small>{t.kind}</small>}
            </strong>
          </button>
        );
      })}
    </div>
  );
}

/** What lies over the street and follows it, frame by frame: the numbers, the marked angles and the corner. */
function Over({
  task,
  street,
  choosing,
  press,
}: {
  task: TaskView;
  street: Street;
  /** The numbers choose, so the chosen one is marked. */
  choosing: boolean;
  press(index: number): void;
}) {
  const labels = useRef<(HTMLElement | null)[]>([]);
  const [chosen, setChosen] = useState(-1);
  const [corners, setCorners] = useState<(Triangle | null)[]>([null, null, null]);
  const drawn = useRef(false);
  drawn.current = task.pointed || task.proven !== null;
  useEffect(() => {
    let before = "";
    street.onFrame = () => {
      const [x0, y0, x1, y1] = street.explorer();
      for (const i of slots) {
        const at = street.foot(i);
        const label = labels.current[i];
        if (!at || !label) continue;
        const [x, y] = at;
        label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        // While the explorer passes behind a number, one sees through it. It stays where it is, to be pressed.
        const [w, h] = [label.offsetWidth / 2, label.offsetHeight / 2];
        label.toggleAttribute("data-glass", x0 < x + w && x1 > x - w && y0 < y + h && y1 > y - h);
      }
      setChosen(street.chosen);
      const next = slots.map((i) => (drawn.current ? (street.corners(i) as Triangle | null) : null));
      const name = next.map((t) => t?.map((p: Pixel) => p.map(Math.round)).join()).join("|");
      if (name !== before) {
        before = name;
        setCorners(next);
      }
    };
    return () => {
      street.onFrame = undefined;
    };
  }, [street]);
  return (
    <>
      <svg className="gt-over" aria-hidden="true">
        {slots.map((i) => {
          const c = corners[i];
          if (!c) return null;
          if (task.proven === null)
            return task.pointed && <path key={i} className="gt-slice" d={slice(largest(c), 26)} />;
          return (
            task.proven === i && (
              <g key={i}>
                <path className="gt-tri gt-tri-over" d={path(c)} />
                <CornerOn points={c} most={70} from={[c[0][0], 40]} />
              </g>
            )
          );
        })}
      </svg>
      {slots.map((i) => {
        const t = task.things[i] as TaskView["things"][number];
        const mine = choosing && chosen === i && t.mark !== "wrong";
        return (
          <button
            type="button"
            className="b-button gt-label"
            data-look="quiet"
            key={i}
            ref={(e) => {
              labels.current[i] = e;
            }}
            aria-pressed={choosing ? mine : undefined}
            aria-disabled={!t.free}
            aria-label={[t.name, mine && "נבחר", t.kind].filter(Boolean).join(", ")}
            onClick={() => press(i)}
          >
            {i + 1}
            {mine && <small className="gt-mine">נבחר</small>}
            {t.kind && <small>{t.kind}</small>}
          </button>
        );
      })}
    </>
  );
}
