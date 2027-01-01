import { Action, Amount } from "@brainy/ui";
import type { GlobeSign, Town } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";

/** How near to the edge of the page a name may come, in pixels. */
const EDGE = 6;

/** What stands on the page: everything but where it is. */
const same = (s: readonly GlobeSign[]) => JSON.stringify(s.map(({ x: _x, y: _y, ...rest }) => rest));

/** The names under what there is to know about a country. They stand where the landscape puts them, in every picture. */
export default function CountrySigns({ street }: { street: Town }) {
  const [signs, setSigns] = useState<readonly GlobeSign[]>([]);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let [raf, was] = [0, ""];
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const now = same(street.signs);
      if (now !== was) {
        was = now;
        setSigns(street.signs);
      }
      const wide = page.current?.clientWidth ?? 0;
      for (const s of street.signs) {
        const at = page.current?.querySelector<HTMLElement>(`[data-sign="${s.id}"]`);
        if (!at) continue;
        const [w, h] = [at.offsetWidth, at.offsetHeight];
        const left = s.beside === "left" ? s.x - w : s.beside === "right" ? s.x : s.x - w / 2;
        const x = Math.min(wide - w - EDGE, Math.max(EDGE, left));
        at.style.transform = `translate(${x}px, ${s.y - (s.beside ? h / 2 : s.over ? h : 0)}px)`;
        at.style.visibility = "visible";
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [street]);
  return (
    <div className="tw-signs" ref={page}>
      {signs.map((s) => {
        const words = (
          <>
            {s.name}
            {s.more && <small> {s.more}</small>}
          </>
        );
        return s.tells ? (
          <p key={s.id} className="tw-sign" data-sign={s.id} data-home={s.id === "home" || undefined}>
            {words}
          </p>
        ) : (
          <button
            key={s.id}
            type="button"
            className="tw-sign b-over"
            data-sign={s.id}
            data-over={s.over}
            data-next={s.next || undefined}
            aria-pressed={s.now || undefined}
            onClick={() => street.openSign(s.id)}
          >
            {words}
          </button>
        );
      })}
    </div>
  );
}

/** In the place of the stick: how many times one country goes into the other. And the button that shows it. */
export function CountryGuess({ street, amount }: { street: Town; amount: number }) {
  return (
    <>
      <Amount name="כמה פעמים" value={amount} onTurn={(by) => street.guess(by)} thumb>
        <output aria-label="כמה פעמים">{amount}</output>
      </Amount>
      <Action name="לראות כמה נכנסות" ready onPress={() => street.enter()}>
        <svg viewBox="0 0 24 24" aria-hidden="true" strokeWidth="1.9">
          <path d="M5 12.500l4.700 4.700L19 7.500" />
        </svg>
      </Action>
    </>
  );
}
