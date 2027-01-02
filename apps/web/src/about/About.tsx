import { Word } from "@brainy/ui";
import { type ComponentType, type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { LicenceText } from "../../licences";
import { type Credit, credits, type Kind, licences } from "./credits";
import { useVersion } from "./version";
import { he, type Words } from "./words";
import "./about.css";

const KINDS: Kind[] = ["music", "voices", "world", "science", "fonts", "code"];
/** An address as it is read, for the page has no links: children stay in the app. */
const plain = (address: string) => address.replace(/^https:\/\/(www\.)?|\/$/g, "");

/**
 * Who made this and why, and whose work it is built with. It lies over the game, like the menu that leads to it. What is
 * open inside it is kept by whoever shows it, so that the Back button of the phone closes one thing at a time.
 */
export function About({
  rows = credits,
  words = he,
  accounts,
  inside,
  onInside,
  onBack,
}: {
  rows?: Credit[];
  words?: Words;
  /** The app was built with accounts, so it also carries what they need. */
  accounts?: boolean;
  /** What is open inside it: the full licences, or how one played here. */
  inside?: string;
  onInside(what: "texts" | "played"): void;
  /** One step back: from what is inside to the page, and from the page to the game. */
  onBack(): void;
}) {
  const out = rows.filter((c) => accounts || !c.accounts);
  const kinds = KINDS.filter((k) => out.some((c) => c.kind === k));
  const [kind, setKind] = useState(kinds[0]);
  const { name, build, update } = useVersion();
  const page = useRef<HTMLElement>(null);
  // The keyboard and a screen reader begin at the page itself, and again when something inside opens or closes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when another thing is open.
  useEffect(() => page.current?.focus({ preventScroll: true }), [inside]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    onBack();
  };

  return (
    <section
      ref={page}
      className="ab b-veil"
      role="dialog"
      aria-modal="true"
      aria-label={words.title}
      tabIndex={-1}
      onKeyDown={onKey}
    >
      <button type="button" className="ab-out" tabIndex={-1} aria-hidden="true" onClick={onBack} />
      <div className="ab-post" aria-hidden="true" />
      <button type="button" className="ab-back" aria-label={words.back} onClick={onBack}>
        <span className="b-arrow" aria-hidden="true" />
      </button>
      <h1 className="ab-sign">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M100 0V100H10L0 50 10 0z" />
        </svg>
        <span>{inside === "texts" ? words.texts : inside === "played" ? words.played : words.title}</span>
      </h1>
      {inside === "texts" ? (
        <Texts words={words} />
      ) : inside === "played" ? (
        <Played words={words} />
      ) : (
        <div className="b-panel ab-board">
          <div className="ab-story">
            <div className="ab-version">
              <Word />
              <p>
                {words.version} <bdi>{name}</bdi>
                {build && (
                  <small>
                    {" "}
                    <bdi>({build})</bdi>
                  </small>
                )}
              </p>
            </div>
            {update && (
              <button type="button" className="ab-update" onClick={update}>
                {words.update}
              </button>
            )}
            <h2>{words.headline}</h2>
            {words.story.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <More name={words.played} onPress={() => onInside("played")} />
          </div>
          <div className="ab-thanks">
            <h2>{words.thanks}</h2>
            <p>{words.why}</p>
            <div className="ab-kinds">
              {kinds.map((k) => (
                <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>
                  {words.kinds[k]}
                </button>
              ))}
            </div>
            {kind && words.notes[kind] && <p>{words.notes[kind]}</p>}
            <ul>
              {out
                .filter((c) => c.kind === kind)
                .map((c) => (
                  <Row key={c.at} credit={c} words={words} />
                ))}
            </ul>
            <More name={words.texts} onPress={() => onInside("texts")} />
          </div>
        </div>
      )}
    </section>
  );
}

/** A quiet line that leads to something inside. */
function More({ name, onPress }: { name: string; onPress(): void }) {
  return (
    <button type="button" className="ab-more" onClick={onPress}>
      {name}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14.500 6l-6 6 6 6" />
      </svg>
    </button>
  );
}

/** How one played on this device. It comes only when someone asks for it. */
function Played({ words }: { words: Words }) {
  const [now, setNow] = useState<{ Page: ComponentType } | "wait" | "fail">("wait");
  useEffect(() => {
    let here = true;
    import("../count/Played").then(
      (m) => here && setNow({ Page: m.Played }),
      () => here && setNow("fail"),
    );
    return () => {
      here = false;
    };
  }, []);
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it.
    <section className="b-panel ab-board ab-long" tabIndex={0} aria-label={words.played}>
      {typeof now === "string" ? <p role="status">{words[now]}</p> : <now.Page />}
    </section>
  );
}

function Row({ credit: c, words }: { credit: Credit; words: Words }) {
  const { at, shown } = licences[c.licence];
  return (
    <li>
      <b dir="ltr">{c.name}</b>
      <span dir="ltr">{c.by}</span>
      <small>
        <bdi>{c.licence}</bdi>
        {c.changed && ` · ${words.changed[c.changed]}`}
      </small>
      {shown && (
        <small className="ab-at" dir="ltr">
          {plain(c.at)}
          <br />
          {plain(at)}
        </small>
      )}
    </li>
  );
}

/** The licences as they were written. They are long, so they come only when someone asks for them. */
function Texts({ words }: { words: Words }) {
  const [texts, setTexts] = useState<LicenceText[] | "wait" | "fail">("wait");
  useEffect(() => {
    let here = true;
    import("virtual:licences").then(
      (m) => here && setTexts(m.default),
      () => here && setTexts("fail"),
    );
    return () => {
      here = false;
    };
  }, []);
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it.
    <section className="b-panel ab-board ab-long ab-texts" tabIndex={0} aria-label={words.texts}>
      {typeof texts === "string" ? (
        <p role="status">{texts === "wait" ? words.textsWait : words.textsFail}</p>
      ) : (
        texts.map((t) => (
          <article key={t.of.join()} dir="ltr" lang="en">
            {t.of.map((name) => (
              <h2 key={name}>{name}</h2>
            ))}
            <p>{t.text}</p>
          </article>
        ))
      )}
    </section>
  );
}
