import { choose, type Language, language } from "@brainy/language";
import { useEffect, useState } from "react";
import "./language-offer.css";

/** Long enough to see it after the world is there. Whoever left it alone is fine with what there is. */
const STAYS = 40_000;

/**
 * Asked once, and only when the device isn't clear about it: a phone in English whose clock is in Israel. Each language
 * asks in its own words, so whoever can't read the one still sees the other. It stands over the world and stops nobody.
 * Whatever comes of it, it doesn't come again. The language is always in the menu.
 */
export default function LanguageOffer({ of }: { of: readonly Language[] }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const leave = () => {
      choose(language);
      setOpen(false);
    };
    const late = setTimeout(leave, STAYS);
    // Whoever goes on to another place has passed it by.
    addEventListener("hashchange", leave);
    return () => {
      clearTimeout(late);
      removeEventListener("hashchange", leave);
    };
  }, []);
  if (!open) return null;
  return (
    <section className="lo b-over" aria-label={of.map((l) => l.name).join(", ")}>
      {of.map((l) => (
        <div key={l.id} lang={l.id} dir={l.dir}>
          <p>{l.ask}</p>
          <button
            type="button"
            className="b-button"
            data-look="quiet"
            onClick={() => {
              choose(l.id);
              setOpen(false);
            }}
          >
            {l.name}
          </button>
        </div>
      ))}
    </section>
  );
}
