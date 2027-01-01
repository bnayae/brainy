import { Button } from "@brainy/ui";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { clean, isMail, type Private } from "../../../../supabase/functions/notes/clean";
import { useVersion } from "../about/version";
import { screenBefore } from "./before";
import { pictureOf } from "./picture";
import { send } from "./send";
import { he } from "./words";
import "./box.css";

type Kind = keyof typeof he.kinds;
const KINDS = Object.keys(he.kinds) as Kind[];
const drawings: Record<Kind | "send" | "close", string> = {
  idea: "M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.500 21h5",
  broken: "M4 5h16v11H4zM9 20.500h6M12.800 5l-2 4 2.800 2-1.800 5",
  unclear: "M8.700 9.100a3.400 3.400 0 1 1 5.200 2.900c-1.300.8-1.900 1.400-1.900 2.800M12 18.400v.1",
  liked: "M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 20 9.300C20 15 12 20 12 20z",
  send: "M3 4l18 7.500-6.500 2.500L3 4l5.500 16 6-6",
  close: "M6 6l12 12M18 6 6 18",
};
const Drawn = ({ of }: { of: keyof typeof drawings }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={drawings[of]} />
  </svg>
);

/** What was written and not sent yet. Whoever goes back to look at something finds it here again. */
let draft = { words: "", mail: "", kind: undefined as Kind | undefined };

/**
 * The box for suggestions and complaints, inside the About page. One drawing is enough to send, and words are for whoever
 * wants to add some. Everything that goes with the note is shown before it goes, and the picture can be taken off.
 */
export function Box({ onSent }: { onSent(gone: boolean): void }) {
  const [before] = useState(screenBefore);
  const version = useVersion();
  const [kind, setKind] = useState(draft.kind);
  const [words, setWords] = useState(draft.words);
  const [mail, setMail] = useState(draft.mail);
  const [gone, setGone] = useState<Private>();
  const [wrong, setWrong] = useState(false);
  const [picture, setPicture] = useState<string>();
  const [big, setBig] = useState(false);
  const [going, setGoing] = useState(false);
  const large = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (big) large.current?.focus();
  }, [big]);
  useEffect(() => {
    draft = { words, mail, kind };
  }, [words, mail, kind]);
  useEffect(() => {
    let here = true;
    if (before) void pictureOf(before).then((made) => here && setPicture(made));
    return () => {
      here = false;
    };
  }, [before]);

  /** What nobody needs is taken out while one still sees it. */
  const tidy = () => {
    const it = clean(words);
    if (it.gone[0]) {
      setWords(it.words);
      setGone(it.gone[0]);
    }
    return !it.gone.length;
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!kind || going) return;
    const to = mail.trim();
    const fine = !to || isMail(to);
    setWrong(!fine);
    // Whoever had something taken out sees what is left before it goes.
    if (!tidy() || !fine) return;
    setGoing(true);
    const about: Record<string, string | number> = { lang: "he" };
    if (before) {
      const { id, place, ask, done, of, width, height } = before;
      Object.assign(about, { id, place, ask, done, of, screen: `${width}x${height}` });
    }
    const went = await send({
      kind,
      about,
      words: words.trim() || undefined,
      email: to || undefined,
      build: [version.name, version.build].filter(Boolean).join(" "),
      picture,
    });
    draft = { words: "", mail: "", kind: undefined };
    onSent(went);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !big) return;
    e.stopPropagation();
    setBig(false);
  };

  const facts = before && [
    [before.place, before.of ? he.done(before.done ?? 0, before.of) : ""].filter(Boolean).join(", "),
    before.ask,
    [`${he.version} ${version.name}`, he.screen(before.width, before.height), he.language].join(", "),
  ];
  return (
    <form className="b-panel ab-board nt" onSubmit={submit} onKeyDown={onKey} noValidate>
      <fieldset className="nt-kinds">
        <legend>{he.title}</legend>
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            className="b-card"
            aria-pressed={k === kind}
            onClick={() => setKind(k)}
          >
            <Drawn of={k} />
            {he.kinds[k]}
          </button>
        ))}
      </fieldset>
      <div className="nt-write">
        <textarea
          className="b-field"
          aria-label={he.add}
          placeholder={he.add}
          aria-describedby="nt-words"
          rows={3}
          maxLength={500}
          value={words}
          onChange={(e) => {
            setWords(e.target.value);
            setGone(undefined);
          }}
          onBlur={tidy}
        />
        <p id="nt-words" role="status" data-told={gone && ""}>
          {gone ? he.gone[gone] : he.noNeed}
        </p>
        <input
          className="b-field"
          type="email"
          inputMode="email"
          autoComplete="off"
          dir={mail ? "ltr" : undefined}
          aria-label={he.mail}
          placeholder={he.mail}
          aria-describedby="nt-mail"
          aria-invalid={wrong || undefined}
          maxLength={254}
          value={mail}
          onChange={(e) => {
            setMail(e.target.value);
            setWrong(false);
          }}
        />
        <p id="nt-mail" role={wrong ? "alert" : undefined} data-told={wrong ? "" : undefined}>
          {wrong ? he.mailWrong : he.mailWhy}
        </p>
      </div>
      {facts && (
        <div className="nt-with">
          {picture && (
            <div className="nt-picture">
              <button type="button" aria-label={he.bigger} onClick={() => setBig(true)}>
                <img src={picture} alt={he.picture} />
              </button>
              <button type="button" aria-label={he.takeOff} onClick={() => setPicture(undefined)}>
                <Drawn of="close" />
              </button>
            </div>
          )}
          <div>
            <b>{he.goes}</b>
            {facts.filter(Boolean).map((line) => (
              <p key={line}>{line}</p>
            ))}
            {!picture && <p>{he.noPicture}</p>}
          </div>
        </div>
      )}
      <Button type="submit" aria-disabled={!kind || going}>
        <Drawn of="send" />
        {going ? he.sending : he.send}
      </Button>
      {big && picture && (
        <button
          type="button"
          ref={large}
          className="nt-big b-veil"
          aria-label={he.smaller}
          onClick={() => setBig(false)}
        >
          <img src={picture} alt={he.picture} />
        </button>
      )}
    </form>
  );
}
export default Box;
