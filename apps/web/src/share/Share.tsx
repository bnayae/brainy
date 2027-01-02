import type { MenuPage } from "@brainy/ui";
import { characterById } from "@brainy/world/characters/list";
import { views } from "@brainy/world/town/places";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { today } from "../count/count";
import { keeper } from "../keep";
import { glad, placeNow } from "../path/hear";
import { picturesFor } from "../path/mountain";
import { lit } from "../path/path";
import { nextStep, subjects, toldOf } from "../path/steps";
import { worldBefore } from "./before";
import { site, store } from "./links";
import { ofMountain, ofSummary, ofWorld } from "./picture";
import { canSend, save, send } from "./send";
import { askNumber, inWords, mountainSays, saysOf, textOf } from "./words";
import "./share.css";

/** A grown-up said yes on this device, once. */
const allowed = keeper("share");
const isAllowed = () => allowed.read() === "yes";
const GROWN = "grown-up";

/**
 * Shows exactly what would be sent, and sends it only after a press on that very button. The device then asks to whom.
 * Nothing goes to a server of ours, and there is no name and no detail of whoever plays in it.
 */
const Share: MenuPage["Page"] = ({ inside, onInside, onBack }) => {
  const [what, deeper] = inside?.split("/") ?? [];
  const [place] = useState(() => placeNow() || "square");
  const [moment] = useState(glad.now);
  const [all] = useState(() => toldOf(lit()));
  const has = subjects.filter(([id]) => all.some((l) => l.subject === id));
  const [chosen, setChosen] = useState<readonly string[]>(() => has.slice(0, 3).map(([id]) => id));
  const mine = useMemo(() => all.filter((l) => chosen.includes(l.subject)), [all, chosen]);
  const [picture, setPicture] = useState<HTMLCanvasElement | null>(null);
  const [says, setSays] = useState<"failed" | "saved" | "sent">();
  const title =
    what === "mountain"
      ? "ההר שלי ב-Byebored גדל!"
      : what === "summary"
        ? "מה למדתי ב-Byebored"
        : `${saysOf(place, moment).first} ${saysOf(place, moment).second.replace(/!$/, "")}, ב-Byebored!`;
  useEffect(() => {
    let here = true;
    const who = characterById(localStorage.getItem("brainy.character")).id;
    const make = async () => {
      const day = today();
      if (what === "mountain") return ofMountain(await picturesFor(who), all, day, mountainSays(all));
      if (what === "summary") {
        const subject = mine.at(-1)?.subject;
        return ofSummary(await picturesFor(who), mine, day, subject && nextStep(lit(), subject)?.name);
      }
      const world = await worldBefore();
      return ofWorld(world ?? (await viewOf(place)), saysOf(place, moment));
    };
    make().then(
      (c) => here && setPicture(c),
      () => here && setSays("failed"),
    );
    return () => {
      here = false;
    };
  }, [what, all, mine, place, moment]);

  const go = () => {
    if (!picture) return;
    if (!isAllowed()) return onInside(`${what}/${GROWN}`);
    send(picture, textOf(title)).then(
      (to) => setSays(to === "yes" ? "sent" : undefined),
      () => setSays("failed"),
    );
  };
  const keep = () => {
    if (picture)
      save(picture).then(
        (kept) => setSays(kept === "yes" ? "saved" : undefined),
        () => setSays("failed"),
      );
  };
  const [on, setOn] = useState(isAllowed);
  return (
    <div className="sh b-veil b-over" role="dialog" aria-modal="true" aria-label="שיתוף">
      <button type="button" className="b-button sh-back" data-look="quiet" aria-label="חזרה" onClick={onBack}>
        <span className="b-arrow" aria-hidden="true" />
      </button>
      {deeper === GROWN ? (
        <GrownUp
          onYes={() => {
            allowed.write("yes");
            setOn(true);
            onBack();
          }}
          onSave={keep}
        />
      ) : (
        <>
          <header>
            <h2>זה מה שיישלח</h2>
            <p>{what === "summary" ? "להורה או למורה, רק אם רוצים" : "בלי שם ובלי פרטים עליך"}</p>
          </header>
          <Shown picture={picture} title={title} />
          {what === "summary" && has.length > 1 && (
            <fieldset className="sh-of">
              <legend>מה יהיה בסיכום?</legend>
              {has.map(([id, name]) => {
                const is = chosen.includes(id);
                const at = all.findLast((l) => l.subject === id)?.place ?? "";
                return (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={is}
                    onClick={() => {
                      const next = is ? chosen.filter((c) => c !== id) : [...chosen, id];
                      if (next.length) setChosen(next);
                    }}
                  >
                    <img src={views[at]} alt="" />
                    {name}
                  </button>
                );
              })}
            </fieldset>
          )}
          {what !== "summary" && (
            <p className="sh-text">
              {title}
              {store && <span>לאנדרואיד: קישור ל-Google Play</span>}
              {site && <span>לכל דפדפן: קישור לאתר</span>}
            </p>
          )}
          <p className="sh-says" role="status">
            {says === "failed"
              ? "זה לא הצליח הפעם. אפשר לנסות שוב."
              : says === "saved"
                ? "התמונה נשמרה במכשיר."
                : ""}
          </p>
          <footer>
            {canSend() && (
              <Round name="לשלוח" off={!picture} go={go} strong>
                <path d="M20.500 3.500 3.500 10.500l6.500 3.500 3.500 6.500zM20.500 3.500 10 14" />
              </Round>
            )}
            <Round name={what === "summary" ? "לשמור" : "לשמור תמונה"} off={!picture} go={keep}>
              <path d="M12 3.500v11M7.500 10.500 12 15l4.500-4.500M4.500 16v4.500h15V16" />
            </Round>
          </footer>
          {on && (
            <button
              type="button"
              className="sh-off"
              onClick={() => {
                allowed.write("no");
                setOn(false);
              }}
            >
              לכבות את השיתוף במכשיר הזה
            </button>
          )}
        </>
      )}
    </div>
  );
};
export default Share;

/** The picture of a place from the map, where its world can't be seen. */
async function viewOf(place: string) {
  const i = new Image();
  i.src = views[place] ?? (views.square as string);
  await i.decode();
  const c = document.createElement("canvas");
  c.width = i.naturalWidth;
  c.height = i.naturalHeight;
  c.getContext("2d")?.drawImage(i, 0, 0);
  return c;
}

/** The picture itself, and nothing that only looks like it. */
function Shown({ picture, title }: { picture: HTMLCanvasElement | null; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (picture) box.current?.replaceChildren(picture);
  }, [picture]);
  return (
    <div ref={box} className="sh-picture" role="img" aria-label={title} data-ready={!!picture || undefined} />
  );
}
function Round({
  name,
  off,
  strong,
  go,
  children,
}: {
  name: string;
  off?: boolean;
  strong?: boolean;
  go(): void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="sh-round" disabled={off} onClick={go}>
      <span className={strong && !off ? "b-button b-glow" : "b-button"} data-look="quiet">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {children}
        </svg>
      </span>
      {name}
    </button>
  );
}

/** What goes out of the app goes only after a grown-up said so, once on this device. Saving a picture needs nobody. */
function GrownUp({ onYes, onSave }: { onYes(): void; onSave(): void }) {
  const [number, setNumber] = useState(() => askNumber());
  const [typed, setTyped] = useState("");
  const [off, setOff] = useState(false);
  const right = typed === `${number}`;
  const check = () => {
    if (right) return onYes();
    setNumber(askNumber());
    setTyped("");
    setOff(true);
  };
  return (
    <form
      className="sh-grown"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.length === 4) check();
      }}
    >
      <h2>רגע, צריך כאן מבוגר</h2>
      <p>השיתוף יוצא לאפליקציה אחרת. מבוגר מאשר את זה פעם אחת במכשיר הזה, ואפשר לכבות את זה תמיד.</p>
      <label htmlFor="sh-number">
        כתבו את המספר בספרות:
        <b>{inWords(number)}</b>
      </label>
      <input
        id="sh-number"
        dir="ltr"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="____"
        value={typed}
        onChange={(e) => {
          setTyped(e.target.value.replace(/\D/g, "").slice(0, 4));
          setOff(false);
        }}
      />
      <p className="sh-says" role="status">
        {off ? "זה מספר אחר. הנה מספר חדש." : ""}
      </p>
      <footer>
        <Round name="לאשר שיתוף" off={typed.length !== 4} go={check} strong>
          <path d="M4.500 12.500l5 5 10-11" />
        </Round>
        <Round name="רק לשמור" go={onSave}>
          <path d="M12 3.500v11M7.500 10.500 12 15l4.500-4.500M4.500 16v4.500h15V16" />
        </Round>
      </footer>
    </form>
  );
}
