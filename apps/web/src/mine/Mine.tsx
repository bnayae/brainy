import type { Card, CardSet } from "@brainy/game-sdk";
import { Go, type MenuPage } from "@brainy/ui";
import { type Onward, Sky } from "@brainy/ui/cards";
import { characterById } from "@brainy/world/characters/list";
import { titles, views } from "@brainy/world/town/places";
import { useEffect, useMemo, useRef, useState } from "react";
import BagPage from "../bag/Page";
import { areas } from "../bag/things";
import { sets, useCards } from "../cards";
import { today } from "../count/count";
import { home, inGames } from "../games";
import { Line } from "../path/line";
import { Mountain } from "../path/Mountain";
import type { Frame } from "../path/mountain";
import { type Lit, lit } from "../path/path";
import { sitting } from "../path/pictures";
import bag from "../path/pictures/bag.webp";
import { Way } from "../path/Way";
import { cardBy, codeOf, LONG, written } from "./codes";
import "./mine.css";

const CODE = "code";
const WAY = "path";
const BAG = "bag";
/** An open card in the name of what is open: one name, for a stroke would be a page inside a page. */
const inName = (card: string) => card.replace("/", ".");
const outOf = (name?: string) => (name?.includes(".") ? name.replace(".", "/") : null);

/** Where one goes on from a card: back to where it comes from, and places with the same idea. */
const LEADS: Record<string, [place: string, name?: string][]> = {
  "sea/strait": [["sea", "לחזור לים"], ["physics"], ["forge"]],
  "greece/talos": [["forge", "לחזור לנפחייה"], ["chemistry"], ["fractions"]],
};

/** What is one's own, in one place and from every menu. It lies over the game, and the way back leads to the same point. */
const Mine: MenuPage["Page"] = ({ inside, onInside, onBack, onMenu, onClose }) => {
  const [known] = useState(lit);
  const [who] = useState(() => characterById(localStorage.getItem("brainy.character")).id);
  const [subject, setSubject] = useState<string>();
  const [page, one] = inside?.split("/") ?? [];
  const go = (place: string) => {
    onClose();
    const to = inGames[place] ? `#/game/${inGames[place]}` : `#/place/${place}`;
    if (location.hash !== to) location.hash = to;
  };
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
  const ways = (card: Card): Onward[] => {
    if (card.id !== "thanks/jump")
      return (LEADS[card.id] ?? []).map(([place, name], i) => ({
        name: name ?? (titles[place] as string),
        picture: views[place] as string,
        again: !i,
        go: () => go(place),
      }));
    return [
      {
        name: "לקפוץ עכשיו",
        picture: card.picture,
        go() {
          onClose();
          if (location.hash.startsWith("#/game/")) location.hash = `#/place/${home}`;
        },
      },
    ];
  };
  const card = outOf(page);
  const area = !page || page === BAG;
  const open = one === undefined ? null : one;
  return (
    <div className="mn" role="dialog" aria-modal="true" aria-label="האזור שלי">
      {page === WAY ? (
        <Way
          lit={known}
          character={who}
          one={one}
          onOne={(skill) => (skill ? onInside(`${WAY}/${skill}`) : onBack())}
          onGo={go}
          onMenu={onMenu}
          subject={subject}
          onSubject={setSubject}
        />
      ) : page === CODE ? (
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
            bare
            count={known.length ? (known.length === 1 ? "פנס אחד" : `${known.length} פנסים`) : undefined}
            none={failed ? "הקלפים לא הגיעו עכשיו. הם שמורים." : "כאן יחכו הקלפים של מה שגיליתם."}
            sets={sky}
            held={held}
            card={card}
            onCard={(id) => (id ? onInside(inName(id)) : onBack())}
            onClose={onBack}
            ways={ways}
          />
        )
      )}
      {area && <Hill lit={known} who={who} onInside={onInside} />}
      {page === BAG && (
        <BagPage
          area={areas["geometry-fields"] as (typeof areas)[string]}
          there={() => true}
          open={open}
          onOpen={(id) => (id ? onInside(`${BAG}/${id}`) : onBack())}
          onClose={onBack}
        />
      )}
      <button type="button" className="b-button mn-back" data-look="quiet" aria-label="חזרה" onClick={onBack}>
        <span className="b-arrow" aria-hidden="true" />
      </button>
    </div>
  );
};
export default Mine;

/** How the mountain lies behind the cards: far away, and the moon on the other side. */
const behind =
  (line: Line) =>
  (w: number, h: number): Frame => {
    const wide = w > h;
    const long = line.who.x - (line.lanterns[0]?.x ?? 0);
    const most = wide ? Math.max(56, h / 9) : 66;
    return {
      w,
      h,
      unit: Math.max(most * 0.6, Math.min(most, ((wide ? 0.2 : 0.55) * w) / Math.max(0.1, long))),
      end: wide ? [0.8, 0.5] : [0.77, 0.56],
      foot: wide ? [0.58, 0.7] : [0.2, 0.74],
      moon: 0.72,
      empty: true,
    };
  };
/** The hill across the valley: whoever plays sits there beside the bag and looks at the mountain. */
function Hill({ lit, who, onInside }: { lit: readonly Lit[]; who: string; onInside(to: string): void }) {
  const line = useMemo(
    () =>
      new Line(
        lit.map((l) => l.day),
        today(),
      ),
    [lit],
  );
  const frame = useMemo(() => behind(line), [line]);
  const [sits, setSits] = useState<string>();
  useEffect(() => {
    let here = true;
    sitting(who).then(
      (url) => here && setSits(url),
      () => {},
    );
    return () => {
      here = false;
    };
  }, [who]);
  return (
    <div className="mn-hill">
      <Mountain line={line} character={who} frame={frame} onPress={() => onInside(WAY)} />
      <button type="button" className="mn-way" onClick={() => onInside(WAY)}>
        ההתקדמות שלי
      </button>
      <div className="mn-grass" aria-hidden="true" />
      {sits && <img className="mn-who" src={sits} alt="" />}
      <button type="button" className="mn-bag" onClick={() => onInside(BAG)}>
        <img src={bag} alt="" />
        <span>התיק</span>
      </button>
      <button type="button" className="mn-key" onClick={() => onInside(CODE)}>
        <span className="b-button" data-look="quiet">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5" />
            <path d="M12.200 12.200l8 8M16.500 16.500l2.500-2.500M19 19l1.800-1.800" />
          </svg>
        </span>
        קוד
      </button>
    </div>
  );
}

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
