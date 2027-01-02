import type { GameProps, MenuTopic } from "@brainy/game-sdk";
import {
  Action,
  Button,
  Door,
  Frame,
  Go,
  Help,
  Menu,
  Next,
  SettingsButton,
  Stick,
  signsOf,
  soundTopic,
  Tip,
  useBack,
  useHelp,
  useMenu,
  Wash,
} from "@brainy/ui";
import { type Place, places, type Rain, rain } from "@brainy/world/rain";
import { has3D, Sound } from "@brainy/world/street";
import type { Door as At, Town } from "@brainy/world/town";
import { placeById, titles } from "@brainy/world/town/places";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { type Kind, kinds, type Round, Session, soFar } from "../logic";
import { useKeys } from "./keys";
import { Guide, Taste } from "./Pages";
import { Scene } from "./scene";
import { choose, Drawn, lines, Rings } from "./signs";
import { World } from "./World";
import "./game.css";

/** What the place is made of, for whoever brings it before one gets here. */
export const files = () => [rain.file, ...Object.values(rain.pictures)];

/** The street that it is in, for whoever comes from nowhere. */
const HOME = "countries";
/** What the rounds are called where one chooses between them. */
const names: Record<Kind, { name: string; note: string }> = {
  bring: { name: "להביא גשם לשדה", note: "מהים ועד השדה" },
  missing: { name: "מה חסר?", note: "ואז יורד גשם" },
  where: { name: "לאן הטיפה ממשיכה?", note: "נחל, אדמה או צמח" },
};

/** What stays when the player goes to another place and comes back: it waits at the very same point. */
const kept: {
  session?: Session;
  now?: Pick<GameProps<Round>, "onSave" | "onFinish" | "onMoment">;
} = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.session = undefined;
};

export default function Game({
  content,
  character,
  onFinish,
  onLeave,
  onMoment,
  keep,
  onSave,
  link,
  topics,
  tips,
  ways,
  from,
  onMap,
  covered,
  saved,
}: GameProps<Round>) {
  const [sound] = useState(() => new Sound());
  const [loud, setLoud] = useState(sound.on);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  kept.now = { onSave, onFinish, onMoment };
  const [session] = useState(() => {
    kept.session ??= new Session({
      rounds: content.items,
      onFinish: (r) => kept.now?.onFinish(r),
      onMoment: (m) => kept.now?.onMoment?.(m),
      saved,
      keep,
    });
    return kept.session;
  });
  const state = useSyncExternalStore(session.subscribe, () => session.state);
  const [scene] = useState(() => new Scene(session, sound));
  const [town, setTown] = useState<Town | null>(null);
  const [flat, setFlat] = useState(() => !has3D());
  const [spot, setSpot] = useState<string | null>(null);
  const [door, setDoor] = useState<At | null>(null);
  const [menu, setMenu] = useState(false);
  const [guide, setGuide] = useState(false);
  const [taste, setTaste] = useState(false);
  const help = useHelp();
  const [leaving, setLeaving] = useState<{ go(): void } | null>(null);
  useEffect(
    () => () => {
      scene.dispose();
      sound.close();
    },
    [scene, sound],
  );
  // Whoever comes back from another place is still at the same point, and what it leads to is there again.
  useEffect(() => {
    const save = () => kept.now?.onSave?.(session.begun);
    save();
    const stop = session.subscribe(save);
    const { done, round } = session.state;
    if (done) kept.now?.onMoment?.(round.id);
    return () => void stop();
  }, [session]);
  // While the map lies over it all of it stands still.
  useEffect(() => {
    town?.rest(!!covered);
    sound.quiet(!!covered);
  }, [town, sound, covered]);
  // Without the 3D what is shown there is over at once.
  useEffect(() => {
    if (flat) scene.attach(null, null);
  }, [flat, scene]);
  const ready = useCallback(
    (t: Town | null, r: Rain | null) => {
      setTown(t);
      if (t) scene.attach(t, r);
    },
    [scene],
  );

  const { round, show, done } = state;
  const solved = done && !show;
  // Back to the street that one came from, such as by the cloud in the street of chemistry. Its gate leads there too.
  const came = ways?.find((w) => placeById(w.id));
  const home = came?.id ?? HOME;
  // "אל הגן" in one word is "לגן".
  const homeward = `ל${(titles[home] ?? "").replace(/^ה/, "")}`;
  const out = came?.go ?? onLeave;
  const choice = round.choices[places.indexOf(spot as Place)];
  const act = useCallback(() => {
    const { done: over, show: shows, round: now } = session.state;
    if (over && !shows) return session.next();
    const it = now.choices[places.indexOf(spot as Place)];
    if (it) return session.act(it.act);
    town?.goIn();
  }, [spot, town, session]);
  const over = menu || guide || taste;
  const walks = !!town && !over && !covered;
  const walk = useCallback(() => help.set(false), [help.set]);
  useKeys(town, walks, act, walk);

  // The way back closes one thing at a time, and only then leaves.
  const signs = useMenu(menu, () => setMenu(false));
  const deep = Number(help.open) + Number(guide) + Number(taste);
  const back = () => {
    if (menu) return signs.back();
    if (help.open) return help.set(false);
    if (guide) return setGuide(false);
    if (taste) return setTaste(false);
  };
  // Whoever goes away takes no steps along, so that the way back leads here and not into them.
  useBack(leaving ? 0 : menu ? signs.steps : deep, back, covered);

  const told = session.told;
  const mood = solved ? "right" : state.missed && !state.hint ? "wrong" : "ask";
  // In a question what one picks comes instead of what was asked, and the question stays over it.
  const title = solved ? round.done : mood === "wrong" && round.needs ? "לא הפעם" : round.title;
  const text = told ?? round.more;
  const say = solved
    ? "לוחצים על החץ כדי להמשיך."
    : choice
      ? `לוחצים על הכפתור מימין: ${choice.word}.`
      : door
        ? `כאן חוזרים ${homeward}.`
        : "נכנסים לאחד משלושת העיגולים שעל הרצפה. אפשר לנסות בכל סדר.";
  // It stays only as long as what led to it, and whoever goes on isn't asked again.
  const offer = link && !over && solved ? link : undefined;
  const mid = session.begun && {
    title: names[round.kind].name,
    drawing: <Drawn d={lines[round.choices[0]?.act ?? "heat"]} />,
    help: () => setGuide(true),
  };

  return (
    <div className="rc-all" onPointerDownCapture={() => sound.wake()} onKeyDownCapture={() => sound.wake()}>
      <Frame
        title="מעגל הגשם"
        full
        onMap={onMap && (() => onMap(mid || undefined))}
        onBack={deep || out ? () => (deep ? back() : out?.()) : undefined}
        aside={
          <>
            <Help
              help={help}
              about={`${round.id} ${state.came} ${state.found.length}`}
              missed={state.missed}
              so={soFar(state)}
              hint={session.hints && { more: false, go: () => session.hint() }}
              steps={{ name: "איך נוצר גשם?", go: () => setGuide(true) }}
            />
            <SettingsButton open={menu} onPress={() => setMenu(!menu)} />
          </>
        }
      >
        <div className="rc" data-menu={menu || undefined}>
          {flat ? (
            <div className="rc-flat" />
          ) : (
            <World
              character={character}
              from={from === undefined ? undefined : home}
              home={home}
              calm={calm}
              sound={sound}
              onReady={ready}
              onSpot={setSpot}
              onDoor={setDoor}
              onThrough={() => setLeaving({ go: () => out?.() })}
              onOff={() => setFlat(true)}
            />
          )}
          {(town || flat) && !over && (
            <div className="b-panel b-over rc-ask" data-told={mood} aria-live="polite">
              <h2>{title}</h2>
              {text && <p>{text}</p>}
            </div>
          )}
          {flat && !over && (
            <div className="rc-choices b-over">
              {solved
                ? null
                : round.choices.map((c) => (
                    <Button
                      key={c.act}
                      look="quiet"
                      aria-disabled={!session.ready}
                      onClick={() => session.act(c.act)}
                    >
                      <Drawn className="rc-icon" d={lines[c.act]} />
                      {c.word}
                    </Button>
                  ))}
            </div>
          )}
          {walks && (
            <Stick
              onMove={(x, y) => {
                if (x || y) walk();
                town.steer(x, y);
              }}
            />
          )}
          {(town || flat) && !over && (
            <>
              {town && door && (
                <Door
                  name={`חזרה ${homeward}`}
                  ready
                  beside={solved || !!choice}
                  onPress={() => town.goIn()}
                />
              )}
              {solved ? (
                <Next>
                  <Go
                    to={state.at < kinds.length - 1 ? "next" : "again"}
                    name={state.at < kinds.length - 1 ? "הלאה" : "מהתחלה"}
                    onClick={() => session.next()}
                  />
                </Next>
              ) : (
                choice &&
                !done && (
                  <Action name={choice.word} ready={!show} onPress={act}>
                    {round.kind === "bring" ? <Drawn d={lines[choice.act]} /> : choose}
                  </Action>
                )
              )}
              {tips && town && <Tip text={say} />}
              <p className="rc-heard" role="status">
                {choice && !done ? choice.word : door ? `השער ${homeward}` : ""}
              </p>
            </>
          )}
          {offer && (
            <button
              type="button"
              className="rc-link b-over"
              aria-label={`קשור לנושא אחר: ${offer.title}`}
              onClick={() => setTaste(true)}
            >
              <Rings />
            </button>
          )}
          {taste && link && (
            <Taste
              link={{ ...link, go: () => setLeaving({ go: link.go }) }}
              onClose={() => setTaste(false)}
            />
          )}
          {guide && <Guide onClose={() => setGuide(false)} />}
          {menu && (
            <Menu
              menu={signs}
              topics={signsOf(
                [
                  learnTopic(session, () => setMenu(false)),
                  soundTopic(loud, (on) => {
                    sound.on = on;
                    setLoud(on);
                  }),
                ],
                topics,
                { close: () => setMenu(false), leave: (go) => setLeaving({ go }) },
              )}
            >
              {content.title}. תוכן: {content.credit}
            </Menu>
          )}
          {leaving && <Wash onBegin={() => sound.play("leave")} onDone={() => leaving.go()} />}
        </div>
      </Frame>
    </div>
  );
}

/** What to do here. Whatever is chosen starts at once, so the menu closes. */
function learnTopic(session: Session, close: () => void): MenuTopic {
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn", "גשם", "ענן"],
    items: kinds.map((kind, i) => ({
      id: kind,
      ...names[kind],
      words: ["גשם", "ענן", "מים"],
      on: session.state.at === i,
      pick: () => {
        close();
        session.begin(i);
      },
    })),
  };
}
