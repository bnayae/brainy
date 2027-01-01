import { Explain, ExplainSign } from "@brainy/ui/explain";
import { type Explanation, explanations, pieces, Talk } from "@brainy/world/explain";
import type { Sound } from "@brainy/world/street";
import type { Made, Town } from "@brainy/world/town";
import { useEffect, useRef, useState } from "react";
import { underOnward } from "./onward";

/** How far one may go from a thing until its sign goes away, in metres. */
const FAR = 7;
/** The sign stands at the upper left of what is made of atoms, and its name at the right of it: how much of that is left and up, in metres. */
const LEFT = 0.52;
const UP = 0.3;
/** Half of what is pressed, and how much at the top belongs to the way out and to the map, in pixels. */
const HALF = 24;
const HEAD = 100;
/** Half of the words under the cloud (OnwardSign.tsx), with room around them. */
const WORDS = 100;
/** Half of how wide somebody stands, in metres. */
const BODY = 0.3;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** What has come about in the street, and what is said about it. The sign goes with the thing, and one opens it or walks on. */
export default function Explained({
  street,
  sound,
  loud,
  open,
  onOpen,
}: {
  street: Town;
  sound: Sound;
  /** The sound was turned on or off. */
  loud: boolean;
  open: boolean;
  onOpen(open: boolean): void;
}) {
  /** What stands close by, and its words once they are here. */
  const [what, setWhat] = useState<{ id: string; words: Explanation } | null>(null);
  const [now, setNow] = useState<{ line: string | null; share: number; playing: boolean }>({
    line: null,
    share: 0,
    playing: false,
  });
  const sign = useRef<HTMLButtonElement>(null);
  const talk = useRef<Talk | null>(null);
  const spot = useRef<(Pick<Made, "at"> & { id: string }) | null>(null);
  const shown = useRef({ open, onOpen });
  shown.current = { open, onOpen };

  useEffect(() => {
    let raf = 0;
    let gone = false;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const made = street.made.find((m) => m.show > 0.6 && explanations.has(m.name));
      const { open } = shown.current;
      // What is open stays until it is closed, also when something else comes about on the way.
      if (made && !(open && spot.current)) {
        const { name: id, at } = made;
        if (spot.current?.id !== id)
          void explanations
            .get(id)
            ?.words()
            .then((words) => !gone && spot.current?.id === id && setWhat({ id, words }));
        spot.current = { id, at: at.clone() };
      }
      const it = spot.current;
      if (!it) return;
      const { x, z } = street.at;
      const listens = talk.current?.playing;
      if (Math.hypot(it.at.x - x, it.at.z - z) > FAR && !listens) {
        spot.current = null;
        setWhat(null);
        if (open) shown.current.onOpen(false);
        return;
      }
      const { current: s } = sign;
      const page = s?.offsetParent;
      if (!s || !page) return;
      const at = street.seen(it.at);
      const [w, h] = [page.clientWidth, page.clientHeight];
      // Only beside what one sees, and always whole.
      const here = at && at.x > -HALF && at.x < w + HALF && at.y > HEAD && at.y < h;
      s.style.visibility = here ? "visible" : "hidden";
      if (!here) return;
      let sx = clamp(at.x - LEFT * at.metre - HALF, HALF, w - HALF);
      let sy = clamp(at.y - UP * at.metre - HALF / 2, HEAD, h - HALF);
      // What rises into the cloud stops under its words, so that neither is pressed for the other.
      const cloud = underOnward(street, h);
      if (cloud && Math.abs(sx - cloud.x) < WORDS + HALF && sy > cloud.top - HALF)
        sy = clamp(sy, cloud.end + HALF, h - HALF);
      // And never on whoever plays, but beside them.
      const her = street.seen(it.at.clone().set(x, it.at.y, z));
      if (her && Math.abs(sx - her.x) < HALF + BODY * her.metre)
        sx = her.x + (at.x < her.x ? -1 : 1) * (HALF + BODY * her.metre);
      s.style.transform = `translate(${sx}px, ${sy}px)`;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
    };
  }, [street]);

  // The words on the screen follow the voices. Whoever closes it stops them, and leaving the place does too.
  useEffect(() => {
    if (!open || !what) return;
    const mine = new Talk(what.words, explanations.get(what.id)?.file, sound);
    talk.current = mine;
    const show = () => {
      if (mine.over()) sound.quiet(false);
      const { playing } = mine;
      const line = mine.line?.[3] ?? null;
      const share = Math.round(mine.share * 200) / 200;
      setNow((n) =>
        n.line === line && n.share === share && n.playing === playing ? n : { line, share, playing },
      );
    };
    show();
    const id = setInterval(show, 100);
    return () => {
      clearInterval(id);
      talk.current = null;
      mine.dispose();
      sound.quiet(false);
    };
  }, [open, what, sound]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the sound is turned on or off, it goes on the other way.
  useEffect(() => {
    if (talk.current?.playing) void talk.current.play();
  }, [loud]);

  if (!what) return null;
  const { name, formula, text } = what.words;
  if (!open) return <ExplainSign name={name} at={sign} onPress={() => onOpen(true)} />;
  return (
    <Explain
      name={name}
      title={
        <>
          {name}
          {formula && ", "}
          {formula && (
            <bdi dir="ltr">
              {pieces(formula).map(({ text, colour, low }, i) => {
                const As = low ? "sub" : "span";
                return (
                  // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one formula never move.
                  <As key={i} style={{ color: colour }}>
                    {text}
                  </As>
                );
              })}
            </bdi>
          )}
        </>
      }
      text={text}
      {...now}
      onListen={() => {
        const it = talk.current;
        if (!it) return;
        if (it.playing) it.pause();
        else void it.play();
        sound.quiet(it.playing);
        setNow((n) => ({ ...n, playing: it.playing }));
      }}
      onClose={() => onOpen(false)}
    />
  );
}
