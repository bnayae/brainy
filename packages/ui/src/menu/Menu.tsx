import { choicesOf, chosenIn, type MenuHit, type MenuItem, type MenuTopic, search } from "@brainy/game-sdk";
import {
  type ComponentType,
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useAside } from "../went";
import { Drawing } from "./drawings";
import { Heard, VoiceContext } from "./Heard";

/** What is open in the menu: nothing, a topic, or a choice inside a topic. Or what is being looked for. */
interface Open {
  topic?: MenuTopic["id"];
  item?: string;
  find?: string;
  /** The menu listens, or asks about what it heard. */
  heard?: true;
  /** The page at the foot of the menu, or the one that the sign of this name leads to. */
  page?: true | MenuTopic["id"];
  /** What is open inside that page, and inside that: "wishes/3". */
  inside?: string;
}
/**
 * A page that every menu leads to with a small button at its foot, such as the one about the app. The app gives it once,
 * and no game has to know of it. It takes the place of the signs, and the way back from it leads to the game.
 */
export interface MenuPage {
  name: string;
  Page: ComponentType<{
    /** What is open inside it. It is kept here, so that the Back button of the phone closes one thing at a time. */
    inside?: string;
    onInside(what: string): void;
    onBack(): void;
    /** Out of it, to the signs. */
    onMenu(): void;
    /** Out of it all at once, to the game. */
    onClose(): void;
  }>;
  /**
   * The pages that signs lead to, by the name of the sign. A sign with one thing on it opens its page at once. From one with
   * more its choices hang, and each opens the page with its own name as `inside`.
   */
  signs?: Partial<Record<MenuTopic["id"], MenuPage["Page"]>>;
  /** The menu is about to open, and the screen is still as it was. */
  before?(): void;
  /** Something went well just now, and inside there is a way to show it. The button of the menu glows until it is opened. */
  glad?: { now(): unknown; on(one: () => void): () => void };
}
export const MenuPageContext = createContext<MenuPage | undefined>(undefined);
export interface MenuState {
  at: Open;
  go(at: Open): void;
  /** How many steps back there are until the menu is closed. */
  steps: number;
  back(): void;
  close(): void;
}

/** What is open in the menu of a game. It is kept by the game, so that the Back button of the phone goes one step at a time. */
export function useMenu(open: boolean, close: () => void): MenuState {
  const [at, go] = useState<Open>({});
  const was = useRef(open);
  const left = useRef(false);
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    go({});
    if (open) left.current = false;
    // Whoever leaves it with the keyboard goes on from the button that opened it. After a choice one plays, and then the
    // keys belong to the game.
    if (!open && left.current && document.activeElement === document.body)
      document.querySelector<HTMLElement>(".b-settings")?.focus({ preventScroll: true });
  }, [open]);
  const deeper = at.find !== undefined || at.topic || at.heard || at.inside;
  /** A page that was opened from one of the choices of a sign. */
  const hung = !!(at.page && at.topic);
  const deepest = at.inside?.lastIndexOf("/") ?? -1;
  const steps = open ? 1 + (deeper ? 1 : 0) + (at.item || deepest > 0 ? 1 : 0) + (hung ? 1 : 0) : 0;
  return {
    at,
    go,
    steps,
    close,
    back() {
      if (at.item) go({ topic: at.topic });
      else if (deepest > 0) go({ ...at, inside: at.inside?.slice(0, deepest) });
      else if (hung) go({ topic: at.topic });
      else if (at.inside) go({ page: at.page });
      else if (steps > 1) go({});
      else {
        left.current = true;
        close();
      }
    },
  };
}

/** A sign with only one thing on it, such as the bag, has nothing to choose, and a press on it is enough. */
const onlyOf = ({ items: [first, ...rest] }: MenuTopic) =>
  !rest.length && first && !first.more ? first : undefined;

/**
 * The menu of a game: a post in the street with a sign for each topic. A press on a sign hangs its choices from it, and
 * the other signs stay. What there is to choose comes from the game and from the app, so a new topic or a new choice
 * appears here, and in the search, by itself.
 */
export function Menu({
  topics,
  menu,
  children,
}: {
  topics: MenuTopic[];
  menu: MenuState;
  /** Small words at the foot of the signs, such as who made the content. */
  children?: ReactNode;
}) {
  const { at, go, back } = menu;
  useAside();
  const page = useContext(MenuPageContext);
  // Without it there is no microphone, and everything else is the same.
  const voice = useContext(VoiceContext);
  const box = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const topic = topics.find((t) => t.id === at.topic);
  const inside = topic?.items.find((i) => i.id === at.item)?.more;
  const finding = at.find !== undefined;
  const hits = finding ? search(topics, at.find ?? "") : [];
  const sound = topics.find((t) => t.id === "sound");
  const silent = sound?.items.find((i) => i.id === "off");
  const otherSound = sound?.items.find((i) => !i.on);

  // The way out is where the keyboard starts. A finger doesn't see it.
  useEffect(
    () => box.current?.querySelector<HTMLElement>(".b-menu-top button")?.focus({ preventScroll: true }),
    [],
  );

  // What the keyboard was on may be gone with a step back, and then it goes on from the sign.
  const last = useRef<string>(undefined);
  const here = `${at.topic}/${at.item}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when another thing is open.
  useEffect(() => {
    if (at.topic) last.current = at.topic;
    if (document.activeElement === document.body)
      box.current
        ?.querySelector<HTMLElement>(`.b-sign[data-topic="${last.current}"]`)
        ?.focus({ preventScroll: true });
  }, [here]);

  const pick = (item: MenuItem, from: MenuTopic) => {
    if (item.more) return go({ topic: from.id, item: item.id });
    if (page?.signs?.[from.id]) return go({ topic: from.id, page: from.id, inside: item.id });
    item.pick?.();
  };
  const found = (hit: MenuHit) => {
    field.current?.blur();
    if (page?.signs?.[hit.topic.id])
      return onlyOf(hit.topic) ? go({ page: hit.topic.id }) : pick(hit.item, hit.topic);
    // If the menu stays open, one sees what was chosen in its own sign.
    go(hit.topic.hidden ? {} : { topic: hit.topic.id, item: hit.within?.id });
    hit.item.pick?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    back();
  };
  const examples = choicesOf(topics)
    .filter((c, i, all) => !c.item.on && all.findIndex((o) => o.topic === c.topic && !o.item.on) === i)
    .slice(-3)
    .map((c) => c.item.name);

  const Page = at.page && (at.page === true ? page?.Page : page?.signs?.[at.page]);
  if (Page)
    return (
      <Page
        inside={at.inside}
        onInside={(inside) => go({ ...at, inside })}
        onMenu={() => go({})}
        onBack={back}
        onClose={menu.close}
      />
    );
  return (
    <section
      ref={box}
      className="b-menu"
      aria-label="הגדרות"
      data-open={topic || finding || at.heard ? "" : undefined}
      onKeyDown={onKey}
    >
      <button type="button" className="b-menu-out" tabIndex={-1} aria-hidden="true" onClick={back} />
      <div className="b-menu-top b-over">
        <button type="button" className="b-button" data-look="quiet" onClick={back}>
          <span className="b-arrow" aria-hidden="true" />
          חזרה
        </button>
        <search>
          <form
            className="b-find"
            onSubmit={(e) => {
              e.preventDefault();
              if (hits[0]) found(hits[0]);
            }}
          >
            <Drawing of="search" />
            <input
              ref={field}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
              maxLength={60}
              placeholder="חיפוש"
              aria-label="חיפוש בתפריט"
              value={at.find ?? ""}
              onChange={(e) => go(e.target.value ? { find: e.target.value } : {})}
            />
            {finding && (
              <button
                type="button"
                aria-label="לנקות את החיפוש"
                onClick={() => {
                  go({});
                  field.current?.focus();
                }}
              >
                <Drawing of="clear" />
              </button>
            )}
            {voice && !finding && (
              <button type="button" aria-label="חיפוש בקול" onClick={() => go({ heard: true })}>
                <Drawing of="voice" />
              </button>
            )}
          </form>
        </search>
        {otherSound && (
          <button
            type="button"
            className="b-button b-mute"
            data-look="quiet"
            aria-label="צליל"
            aria-pressed={!silent?.on}
            onClick={() => otherSound.pick?.()}
          >
            <Drawing of={silent?.on ? "mute" : "sound"} />
          </button>
        )}
      </div>
      <div className="b-post" aria-hidden="true" />
      <nav className="b-signs" aria-label="נושאים">
        {topics
          .filter((t) => !t.hidden)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              className="b-sign"
              data-topic={t.id}
              aria-label={onlyOf(t) || !chosenIn(t) ? t.name : `${t.name}: ${chosenIn(t)}`}
              aria-expanded={onlyOf(t) ? undefined : t === topic}
              onClick={() => {
                const only = onlyOf(t);
                if (only && page?.signs?.[t.id]) go({ page: t.id });
                else if (only) only.pick?.();
                else go(t === topic ? {} : { topic: t.id });
              }}
            >
              <svg className="b-plate" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d="M100 0V100H10L0 50 10 0z" />
              </svg>
              <Drawing of={t.id} />
              <span>
                <b>{t.name}</b>
                <small>{onlyOf(t)?.note ?? chosenIn(t)}</small>
              </span>
            </button>
          ))}
      </nav>
      {topic && (
        <Hang
          key={`${topic.id}/${at.item ?? ""}`}
          paint={topic.id}
          title={inside ? `${topic.name}: ${topic.items.find((i) => i.id === at.item)?.name}` : topic.name}
          ask={inside?.ask ?? topic.ask}
        >
          {(inside?.items ?? topic.items).map((i) => (
            <li key={i.id}>
              <Slat item={i} leads={!!page?.signs?.[topic.id]} onPress={() => pick(i, topic)} />
            </li>
          ))}
          {topic.note && !inside && <li className="b-hang-note">{topic.note}</li>}
        </Hang>
      )}
      {finding && (
        <Hang paint="find" title="חיפוש" ask={hits.length ? "למה התכוונת?" : "לא מצאתי כזה"} live>
          {hits.map((hit) => (
            <li key={`${hit.topic.id}/${hit.within?.id ?? ""}/${hit.item.id}`}>
              <Slat
                item={hit.item}
                from={
                  hit.within
                    ? `${hit.topic.name}, ${hit.within.name}`
                    : // There is no sign to name, so it says about itself, such as that it is still on its way.
                      (hit.topic.hidden && hit.item.note) || hit.topic.name
                }
                onPress={() => found(hit)}
              />
            </li>
          ))}
          {!hits.length && <li className="b-hang-note">אפשר לנסות: {examples.join(", ")}</li>}
        </Hang>
      )}
      {at.heard && voice && (
        <Heard
          topics={topics}
          voice={voice}
          onYes={found}
          onType={(said) => {
            go(said ? { find: said } : {});
            field.current?.focus();
          }}
          onClose={() => go({})}
        />
      )}
      {!topic && !finding && !at.heard && (children || page) && (
        <div className="b-menu-foot">
          {children && <p>{children}</p>}
          {page && (
            <button type="button" onClick={() => go({ page: true })}>
              {page.name}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** One choice. `from` says which topic it belongs to, when it isn't under its own sign. */
function Slat({
  item,
  from,
  leads = !!item.more,
  onPress,
}: {
  item: MenuItem;
  from?: string;
  /** Something opens with it, and it isn't chosen by itself. */
  leads?: boolean;
  onPress(): void;
}) {
  const note = from ?? item.note;
  return (
    <button
      type="button"
      className="b-slat"
      aria-pressed={leads ? undefined : !!item.on}
      aria-expanded={leads ? false : undefined}
      onClick={onPress}
    >
      {item.picture ? <img src={item.picture} alt="" /> : <i className="b-mark" aria-hidden="true" />}
      <span>
        {item.name}
        {note && <small>{note}</small>}
      </span>
      {leads && <Drawing of="more" />}
    </button>
  );
}

/** What hangs from a sign. When it is longer than the screen it scrolls inside, under its title, and an arrow says that there is more. */
function Hang({
  paint,
  title,
  ask,
  live,
  children,
}: {
  paint: string;
  title: string;
  ask: string;
  live?: boolean;
  children: ReactNode;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  const look = () => {
    const l = list.current;
    if (l) setMore(l.scrollHeight - l.clientHeight - l.scrollTop > 6);
  };
  useLayoutEffect(() => {
    const l = list.current;
    if (!l) return;
    const on = l.querySelector<HTMLElement>("li:has(> [aria-pressed=true])");
    if (on && !live) l.scrollTop = on.offsetTop - (l.clientHeight - on.offsetHeight) / 2;
  }, [live]);
  // Also when the results change, the phone turns or the keyboard opens.
  useLayoutEffect(look);
  useEffect(() => {
    addEventListener("resize", look);
    return () => removeEventListener("resize", look);
  });
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset can't be a box that scrolls inside.
    <div className="b-hang" role="group" aria-label={title} data-topic={paint} data-more={more || undefined}>
      <h2>
        {title}
        <small role={live ? "status" : undefined}>{ask}</small>
      </h2>
      <ul ref={list} onScroll={look}>
        {children}
      </ul>
    </div>
  );
}
