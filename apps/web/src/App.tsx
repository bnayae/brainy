import type { GameSign, Midway, Way } from "@brainy/game-sdk";
import { language, offer } from "@brainy/language";
import { Loading, type MenuPage, MenuPageContext, SaysContext, type Voice, VoiceContext } from "@brainy/ui";
import { characterById, characters } from "@brainy/world/characters/list";
import { bringQuietly, type Part } from "@brainy/world/later";
import { placeById as anyPlace, inside, outside, titles, under } from "@brainy/world/town/places";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Account } from "./Account";
import { About } from "./about/About";
import { he } from "./about/words";
import { backend } from "./backend";
import { heldCards } from "./cards";
import { Here as Counted, tell } from "./count/tell";
import {
  comesIn,
  filesOf,
  gameById,
  games,
  gateTo,
  home,
  inGames,
  leadsOn,
  opening,
  partOf,
  places,
  shut,
} from "./games";
import { keep, waiting } from "./kept";
import { rememberScreen } from "./notes/before";
import { type Far, together, usePart } from "./part";
import { glad } from "./path/hear";
import { Whole } from "./Stuck";
import { rememberWorld } from "./share/before";
import { useSkin } from "./skin";
import {
  characterTopic,
  languageTopic,
  lookTopic,
  mineTopic,
  onItsWay,
  placeTopic,
  shareTopic,
  tipsTopic,
} from "./topics";
import { findVoice } from "./voice";
import type { Here } from "./WorldMap";
import type { Held } from "./wishes/stones";

const readRoute = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

/** Screens live in the address (#/game/geometry-triangles), so the phone's Back button works. */
function useRoute(): [string[], (path: string) => void] {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const on = () => setRoute(readRoute());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return [route, (path) => (location.hash = `/${path}`)];
}

/** A place that is there in this language. The address of any other one leads to the square. */
const placeById = (id?: string) => (shut.includes(id ?? "") ? undefined : anyPlace(id));
const WHO = "brainy.character";
/** The box for suggestions is there only where its notes have somewhere to go. */
const NOTES = !!import.meta.env.VITE_NOTES_URL;
/** Where one is now, by the address. An address of nothing is the square. */
const whereNow = () => {
  const [, id = ""] = readRoute();
  const it = gameById(id) ?? placeById(id) ?? placeById(home);
  return { id: it?.id ?? home, place: it?.title ?? "" };
};
/** A note was written, and has gone or waits for the net. The page that says so is closed by then, and the game isn't. */
const WROTE = "brainy:wrote";
const MinePage = lazy(() => import("./mine/Mine"));
const SharePage = lazy(() => import("./share/Share"));
/** Every menu leads here, whatever the game. */
const AboutPage: MenuPage["Page"] = ({ inside, onInside, onBack, onClose }) => (
  <About
    accounts={!!backend}
    inside={inside}
    onInside={onInside}
    onBack={onBack}
    onSent={
      NOTES
        ? (gone) => {
            onClose();
            dispatchEvent(new CustomEvent(WROTE, { detail: gone }));
          }
        : undefined
    }
  />
);
const about: MenuPage = {
  name: he.title,
  Page: AboutPage,
  signs: {
    mine: (page) => (
      <Suspense>
        <MinePage {...page} />
      </Suspense>
    ),
    share: (page) => (
      <Suspense>
        <SharePage {...page} />
      </Suspense>
    ),
  },
  // The screen is remembered for whoever writes to us, and the world for whoever shares it. The door glows after something
  // went well.
  before: () => {
    if (NOTES) rememberScreen(whereNow());
    rememberWorld();
  },
  glad,
};
/** What already covers the world. A stone that was found waits until it is gone. */
const COVERS = ".ab, .b-menu, .b-bag, .b-loading, .nt-said, [role=dialog]";
const Found = lazy(() => import("./wishes/Found"));
const StreetCheck = lazy(() => import("./StreetCheck"));
const LanguageOffer = lazy(() => import("./LanguageOffer"));
const Town = lazy(() => import("./Town"));
const GameScreen = lazy(() => import("./GameScreen"));
const WorldMap = lazy(() => import("./WorldMap"));

export function App() {
  // Looked for once: with it the menu has a microphone, which asks for permission only when it is pressed.
  const [voice, setVoice] = useState<Voice>();
  useEffect(() => {
    void findVoice(window as unknown as Parameters<typeof findVoice>[0], !!import.meta.env.VITE_VOICE).then(
      (found) => setVoice(found),
    );
  }, []);
  return (
    <VoiceContext value={voice}>
      <SaysContext value={tell}>
        <Whole>
          <Screens />
        </Whole>
        {offer && (
          <Suspense>
            <LanguageOffer of={offer} />
          </Suspense>
        )}
      </SaysContext>
    </VoiceContext>
  );
}

/** Where a place is, or the game behind a gate. */
const addressOf = (to: string) => (inGames[to] ? `game/${inGames[to]}` : `place/${to}`);

function Screens() {
  const [[screen, id], go] = useRoute();
  const [skin, setSkin, coming] = useSkin();
  // What the install of the Android app doesn't hold, and everyone gets.
  const streets = usePart("places");
  // The signs of the streets in English come with them, and only to who plays in English. Hebrew is in the streets.
  const signs = usePart("english", language === "en" ? undefined : false);
  const far = language === "en" ? together(streets, signs) : streets;
  const [said, say] = useState<boolean>();
  useEffect(() => {
    const on = (e: Event) => say((e as CustomEvent<boolean>).detail);
    addEventListener(WROTE, on);
    return () => removeEventListener(WROTE, on);
  }, []);
  useEffect(() => {
    if (said === undefined) return;
    const id = setTimeout(() => say(undefined), 4000);
    return () => clearTimeout(id);
  }, [said]);
  // Whoever helped may find a stone, a moment after a note has gone or some time after the app was opened.
  const [stone, setStone] = useState<Held>();
  const helped = said === true;
  useEffect(() => {
    if (!NOTES) return;
    let id = setTimeout(
      async function look() {
        if (!localStorage.getItem("brainy.notes.sent")) return;
        if (document.hidden || document.querySelector(COVERS)) {
          id = setTimeout(look, 5000);
          return;
        }
        const found = await import("./wishes/stones").then((m) => m.findStone()).catch(() => undefined);
        if (found) setStone(found);
      },
      helped ? 6000 : 20_000,
    );
    return () => clearTimeout(id);
  }, [helped]);
  useEffect(() => {
    if (!stone) return;
    // Untaken it goes by itself. It is in the bag either way.
    const id = setTimeout(() => setStone(undefined), 30_000);
    return () => clearTimeout(id);
  }, [stone]);
  useEffect(() => {
    if (!NOTES) return;
    // A note that waited goes quietly, when the app has long been open and whenever the net comes back.
    const go = () =>
      localStorage.getItem("brainy.notes.wait") &&
      void import("./notes/send").then((m) => m.sendWaiting()).catch(() => {});
    const id = setTimeout(go, 15_000);
    addEventListener("online", go);
    return () => {
      clearTimeout(id);
      removeEventListener("online", go);
    };
  }, []);
  const told =
    said !== undefined ? (
      <div className="nt-said b-panel b-over" role="status">
        <h2>{said ? he.sent : he.kept}</h2>
        <p>{said ? he.sentMore : he.keptMore}</p>
      </div>
    ) : (
      stone && (
        <Suspense>
          <Found stone={stone} onTake={() => setStone(undefined)} />
        </Suspense>
      )
    );
  // What is in these uses what is in those, so they are asked for after them.
  // The app opens in the square with no address at all, and so does an address of nothing. That counts as being there.
  const elsewhere =
    screen === "account" || screen === "street-check" || (screen === "game" && !!gameById(id ?? ""));
  const stands = elsewhere ? gateTo(id) : screen === "place" && placeById(id) ? id : home;
  const near = (part: Part) => !!far.here && !!stands && stands === comesIn[part];
  const body = usePart("body", near("body"));
  const words = usePart("languages", near("languages") && !shut.includes("languages"));
  const mouths = usePart("mouths", near("mouths"));
  const race = usePart("race", near("race"));
  const orchard = usePart("physics", near("physics"));
  const potions = usePart("potions", near("potions"));
  const sea = usePart("sea", near("sea"));
  const deep = usePart("mine", near("mine"));
  const mountain = usePart("states", near("states"));
  // The vans with fruit come once the streets are here. Their street opens without them too, so nobody waits for this.
  usePart("vans", !!far.here);
  useEffect(() => void bringQuietly(["music"]), []);
  const partFor = (to: string) => placeById(to)?.part ?? partOf[inGames[to] ?? to];
  const farIs = (to: string): Far => {
    const part = far.here ? partFor(to) : undefined;
    // It begins to come only in a place that isn't here itself yet, so until then that one is what is waited for.
    const by = part && comesIn[part];
    if (by && closed(by)) return farIs(by);
    return (
      { body, languages: words, mine: deep, mouths, physics: orchard, potions, race, sea, states: mountain }[
        part as string
      ] ?? far
    );
  };
  /** A place that isn't on this device yet. Its gate waits closed. */
  const closed = (to: string) => !!partFor(to) && !farIs(to).here;
  /** The place to go to first, for one that comes only when somebody is there. That place may have to come first too. */
  const through = (to: string): string | undefined => {
    const part = far.here && closed(to) ? partFor(to) : undefined;
    const by = part && comesIn[part];
    return by && (through(by) ?? by);
  };
  // An address of such a place leads to where it can be waited for, and nobody is moved from there when it comes.
  const early = (screen === "place" || screen === "game") && !!id && farIs(id).here === false && closed(id);
  const instead = id && through(id);
  useEffect(() => {
    if (early) location.replace(instead ? `#/${addressOf(instead)}` : "#/");
  }, [early, instead]);
  useEffect(() => {
    if (!skin) return;
    const root = document.documentElement;
    root.dataset.look = skin.id;
    const paper = getComputedStyle(root).getPropertyValue("--paper").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", paper);
  }, [skin]);
  // Where the player was before, for the gate to come out of, and where each place and game was entered from.
  const been = useRef<{ now?: string; before?: string; place?: string; origin: Record<string, string> }>({
    origin: {},
  });
  /** The round of a game that a link of another subject leads to. It counts only for the way there. */
  const visit = useRef<{ game: string; round: string }>(undefined);
  const [mapOpen, setMap] = useState<{ from: "near" | "wide"; here?: Here; mid?: Midway } | null>(null);
  // Who plays. Kept on this device, and it may change in the middle of a game, also from another window.
  const [character, setCharacter] = useState(() => characterById(localStorage.getItem(WHO)));
  useEffect(() => {
    const on = (e: StorageEvent) => e.key === WHO && setCharacter(characterById(e.newValue));
    addEventListener("storage", on);
    return () => removeEventListener("storage", on);
  }, []);
  const [tips, setTips] = useState(() => localStorage.getItem("brainy.tips") === "on");
  if (
    !skin ||
    [far, body, words, mouths, orchard, potions, sea, deep, mountain].some((part) => part.here === undefined)
  )
    return <Loading />;
  if (screen === "account" && backend) return <Account onBack={() => go("")} />;
  // For the owners only: nothing in the app leads here.
  if (screen === "street-check")
    return (
      <Suspense fallback={<Loading />}>
        <StreetCheck onBack={() => go("")} />
      </Suspense>
    );
  // What holds for the whole app is chosen in the menu of any place and any game.
  const toGame = (g: GameSign) => () => go(`game/${g.id}`);
  const topics = (here: string) => {
    /** What isn't here yet says how far it is, or where one goes to get it. */
    const late = <T extends { id: string }>(it: T) => {
      const by = through(it.id);
      return by && by !== here
        ? { ...it, summary: `דרך ${titles[by]}`, go: () => go(addressOf(by)) }
        : { ...it, summary: onItsWay(farIs(it.id)) };
    };
    return [
      mineTopic(heldCards().length),
      shareTopic(gateTo(here) ?? here, () => !!glad.now()),
      placeTopic(here, [
        ...places.map((p) => (closed(p.id) ? late(p) : { ...p, go: () => go(`place/${p.id}`) })),
        ...games.map((g) => (closed(g.id) ? late(g) : { ...g, go: toGame(g) })),
      ]),
      ...characterTopic(characters, character, (id) => {
        localStorage.setItem(WHO, id);
        setCharacter(characterById(id));
      }),
      lookTopic(skin, setSkin, coming),
      ...languageTopic(),
      tipsTopic(tips, (on) => {
        localStorage.setItem("brainy.tips", on ? "on" : "off");
        setTips(on);
      }),
    ];
  };
  const enter = (to: string) => {
    const by = through(to);
    if (by) return go(addressOf(by));
    if (!closed(to)) go(addressOf(to));
  };
  const there = (to: string) => !!placeById(to) && !closed(to) && !shut.includes(to);
  /** Some streets are games, and the web between the subjects leads there too. */
  const leads = (to: string) =>
    there(to) || (!!gameById(inGames[to] ?? "") && !closed(to) && !shut.includes(to));
  const map = (now: string) =>
    mapOpen && (
      <Suspense>
        <WorldMap
          at={now}
          {...mapOpen}
          face={character.face}
          shut={shut}
          waits={Object.keys(inGames).filter((to) => waiting(inGames[to] as string))}
          closed={closed}
          through={(to) => (through(to) === now ? undefined : through(to))}
          go={enter}
          onClose={() => setMap(null)}
        />
      </Suspense>
    );
  const at = (now: string, place = been.current.place) => {
    const { now: before, origin } = been.current;
    if (before === now) return been.current;
    if (visit.current?.game === before) visit.current = undefined;
    // Whoever goes back to where they came from hasn't come from anywhere new.
    if (before && origin[before] !== now) origin[now] = before;
    been.current = { now, before, place, origin };
    return been.current;
  };
  const game = screen === "game" && id ? gameById(id) : undefined;
  // A place of the world to walk in. The app opens in the square, and so does an address of something that isn't there.
  // Its gates lead to the other places and to the games.
  if (!game) {
    const here = screen === "place" && id && placeById(id) && !closed(id) ? id : home;
    return (
      <MenuPageContext value={about}>
        {told}
        <Suspense fallback={<Loading />}>
          {map(outside(here) ?? here)}
          <Counted at={here} covered={!!mapOpen} />
          <Town
            key={here}
            id={here}
            from={at(here, here).before}
            topics={topics(here)}
            tips={tips}
            character={character.id}
            go={enter}
            paused={!!mapOpen}
            shut={shut}
            closed={closed}
            coming={farIs}
            files={(to) => filesOf(inGames[to], skin.id)}
            onMap={setMap}
          />
        </Suspense>
      </MenuPageContext>
    );
  }
  // All that the game is made of comes at once, and not one after the other.
  void opening(game);
  const { before, place, origin } = at(game.id);
  // The way out of a game is to where one came in from, or else to the street that it is in.
  const gate = gateTo(game.id) ?? "";
  const around = inside[gate] ?? under[gate] ?? home;
  const out = origin[game.id] ?? inGames[around] ?? around;
  const came = placeById(place);
  const ways: Way[] = games
    .filter((g) => g !== game)
    .map((g) => ({ id: g.id, title: g.title, summary: g.summary, go: toGame(g) }));
  // The place one came from is a way out too, so a game with its own gate back leads there.
  if (came)
    ways.push({ id: came.id, title: came.title, summary: came.summary, go: () => go(`place/${came.id}`) });
  // The map marks where one left, and leads back to the same point.
  const on = (to: string) => () => {
    keep(game.id, { left: true });
    enter(to);
  };
  for (const to of leadsOn[game.id] ?? []) {
    const place = placeById(to);
    if (place && place !== came && there(to))
      ways.push({ id: to, title: place.title, summary: place.summary, go: on(to) });
    // A game that one gets to from inside this one. While it is on its way one sees that it is there.
    const game = gameById(inGames[to] ?? "");
    if (game && !shut.includes(to)) {
      const was = ways.findIndex((w) => w.id === game.id);
      if (was >= 0) ways.splice(was, 1);
      ways.push({ id: to, title: game.title, summary: game.summary, late: closed(to), go: on(to) });
    }
  }
  return (
    <MenuPageContext value={about}>
      {told}
      {map((under[gate] ?? gate) || "geometry")}
      <Counted at={gateTo(game.id) ?? game.id} game covered={!!mapOpen} />
      <Suspense fallback={<Loading />}>
        <GameScreen
          key={game.id}
          sign={game}
          onMap={(mid) => setMap({ from: "near", mid })}
          covered={!!mapOpen}
          look={skin.id}
          character={character.id}
          topics={topics(game.id)}
          tips={tips}
          from={before}
          visit={visit.current?.game === game.id ? visit.current.round : undefined}
          ways={ways}
          there={there}
          linkAfter={async (moment) => {
            // The web between the subjects grows, so it isn't in the first load.
            const { linkAfter } = await import("./links");
            const link = linkAfter(game.id, moment, leads);
            return (
              link && {
                ...link,
                go: () => {
                  // The map marks where one left, and leads back to the same point.
                  keep(game.id, { left: true });
                  const to = inGames[link.to];
                  visit.current = to && link.round ? { game: to, round: link.round } : undefined;
                  enter(link.to);
                },
              }
            );
          }}
          onBack={() => go(`${gameById(out) ? "game" : "place"}/${out}`)}
        />
      </Suspense>
    </MenuPageContext>
  );
}
