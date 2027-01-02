import type { Card, CardSet } from "@brainy/game-sdk";
import { Button, Go, type MenuPage } from "@brainy/ui";
import { type Onward, Sky } from "@brainy/ui/cards";
import { useEffect, useRef, useState } from "react";
import { sets, useCards } from "../cards";
import { home } from "../games";
import { cardBy, codeOf, LONG, written } from "./codes";
import "./mine.css";

const CODE = "code";
/** An open card in the name of what is open: one name, for a stroke would be a page inside a page. */
const inName = (card: string) => card.replace("/", ".");
const outOf = (name?: string) => (name?.includes(".") ? name.replace(".", "/") : null);

/** What is one's own, in one place and from every menu. It lies over the game, and the way back leads to the same point. */
const Mine: MenuPage["Page"] = ({ inside, onInside, onBack, onClose }) => {
  const { held, give } = useCards();
  const [all, setAll] = useState<CardSet[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let here = true;
    const mine = new Set(held.map((id) => id.split("/")[0] as string));
    Promise.all([...mine].flatMap((id) => sets[id]?.() ?? [])).then(
      (got) => here && setAll(got.map((m) => m.default)),
      () => here && setFailed(true),
    );
    return () => {
      here = false;
    };
  }, [held]);
  // One sky for all of them, whatever subject they come from. Each has a place of its own in it.
  const sky: CardSet[] = all?.length
    ? [
        {
          id: "mine",
          title: "האזור שלי",
          cards: all.flatMap((s) => s.cards),
          ties: all.flatMap((s) => s.ties),
        },
      ]
    : [];
  /** One jumps in the streets, so whoever is in a game goes out to the square. */
  const ways = (card: Card): Onward[] =>
    card.id === "thanks/jump"
      ? [
          {
            name: "לקפוץ עכשיו",
            picture: card.picture,
            go() {
              onClose();
              if (location.hash.startsWith("#/game/")) location.hash = `#/place/${home}`;
            },
          },
        ]
      : [];
  return (
    <div className="mn" role="dialog" aria-modal="true" aria-label="האזור שלי">
      {inside === CODE ? (
        <Code
          onBack={onBack}
          onCard={(id) => {
            give(id);
            onInside(inName(id));
          }}
        />
      ) : (
        (all || failed) && (
          <Sky
            title="האזור שלי"
            none={failed ? "הקלפים לא הגיעו עכשיו. הם שמורים." : "כאן יחכו הקלפים של מה שגיליתם."}
            sets={sky}
            held={held}
            card={outOf(inside)}
            onCard={(id) => (id ? onInside(inName(id)) : onBack())}
            onClose={onBack}
            ways={ways}
            foot={
              <Button look="quiet" onClick={() => onInside(CODE)}>
                קוד
              </Button>
            }
          />
        )
      )}
      <button type="button" className="b-button mn-back" data-look="quiet" aria-label="חזרה" onClick={onBack}>
        <span className="b-arrow" aria-hidden="true" />
      </button>
    </div>
  );
};
export default Mine;

/** Whoever asked for something that was built has a code for its card. It is checked on the device, without the net. */
function Code({ onBack, onCard }: { onBack(): void; onCard(id: string): void }) {
  const [code, setCode] = useState("");
  const [says, setSays] = useState<"looks" | "wrong">();
  const field = useRef<HTMLInputElement>(null);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const check = async () => {
    setSays("looks");
    const card = await cardBy(code).catch(() => undefined);
    if (!open.current) return;
    if (card) return onCard(card);
    setSays("wrong");
    field.current?.focus();
  };
  return (
    <form
      className="mn-code b-over"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.length === LONG && says !== "looks") void check();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onBack();
      }}
    >
      <h2>קיבלתם מאיתנו קוד?</h2>
      <p id="mn-why">הוא פותח קלף למי שביקש משהו, ועכשיו זה במשחק.</p>
      <input
        ref={field}
        dir="ltr"
        type="text"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-label="הקוד"
        aria-describedby="mn-why"
        placeholder="____-____-____"
        value={written(code)}
        onChange={(e) => {
          setCode(codeOf(e.target.value));
          setSays(undefined);
        }}
      />
      <p role="status">
        {says === "wrong"
          ? "הקוד הזה לא נפתח. כדאי לבדוק אות אחרי אות."
          : says === "looks"
            ? "רגע, בודקים"
            : ""}
      </p>
      <Go
        to="next"
        name="לפתוח"
        type="submit"
        data-next={code.length === LONG || undefined}
        disabled={code.length !== LONG || says === "looks"}
      />
    </form>
  );
}
