import { Word } from "@brainy/ui";
import { type ComponentType, type KeyboardEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import type { LicenceText } from "../../licences";
import { type Credit, credits, type Kind, licences } from "./credits";
import { useVersion } from "./version";
import { he, type Words } from "./words";
import "./about.css";

/** It comes only when someone wants to write. */
const Box = lazy(() => import("../notes/Box"));
/** And the board of wishes only when someone wants to look. */
const Wishes = lazy(() => import("../wishes/Wishes"));
/** The board opens once there is enough on it. Until then nothing says that it is coming. */
function useWishes() {
  const [there, setThere] = useState(
    () =>
      !!import.meta.env.VITE_WISHES_URL && !!localStorage.getItem("brainy.wishes.board")?.includes('"id"'),
  );
  useEffect(() => {
    if (!import.meta.env.VITE_WISHES_URL) return;
    let here = true;
    void import("../wishes/board")
      .then((m) => m.bringBoard())
      .then((board) => here && setThere(!!board.length))
      .catch(() => {});
    return () => {
      here = false;
    };
  }, []);
  return there;
}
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
  onSent,
  onBack,
}: {
  rows?: Credit[];
  words?: Words;
  /** The app was built with accounts, so it also carries what they need. */
  accounts?: boolean;
  /** What is open inside: the full licences, the box for suggestions, how one played here, or the board of wishes and a wish on it ("wishes/3"). */
  inside?: string;
  onInside(what: string): void;
  /** A note was written. Whether it has gone, or waits here for the net. Without it there is no box. */
  onSent?(gone: boolean): void;
  /** One step back: from what is inside to the page, and from the page to the game. */
  onBack(): void;
}) {
  const texts = inside === "texts";
  const box = inside === "box" && !!onSent;
  const [board, wish] = inside?.split("/") ?? [];
  const wishes = board === "wishes";
  const hasWishes = useWishes();
  const [wishTitle, setWishTitle] = useState("");
  const out = rows.filter((c) => accounts || !c.accounts);
  const kinds = KINDS.filter((k) => out.some((c) => c.kind === k));
  const [kind, setKind] = useState(kinds[0]);
  const { name, build, update } = useVersion();
  const page = useRef<HTMLElement>(null);
  // The keyboard and a screen reader begin at the page itself, and again when something inside it opens or closes.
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
        <span>
          {texts
            ? words.texts
            : box
              ? words.write
              : wishes
                ? (wish && wishTitle) || words.wishes
                : inside === "played"
                  ? words.played
                  : words.title}
        </span>
      </h1>
      {inside === "texts" ? (
        <Texts words={words} />
      ) : box ? (
        <Suspense>
          <Box onSent={onSent} />
        </Suspense>
      ) : wishes ? (
        <Suspense>
          <Wishes
            open={wish}
            onTitle={setWishTitle}
            onOpen={(what) => onInside(`wishes/${what}`)}
            onWrite={onSent && (() => onInside("box"))}
          />
        </Suspense>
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
            {onSent && (
              <button type="button" className="ab-write" onClick={() => onInside("box")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 3.500h14V15l-5.500 5.500H5zM13.500 20.500V15H19M8.500 8h7M8.500 11.500h4.500" />
                </svg>
                {words.write}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14.500 6l-6 6 6 6" />
                </svg>
              </button>
            )}
            {hasWishes && (
              <button type="button" className="ab-write" onClick={() => onInside("wishes")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 20 9.300C20 15 12 20 12 20z" />
                </svg>
                {words.wishes}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14.500 6l-6 6 6 6" />
                </svg>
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
