import type { GameSign, Midway, Way } from "@brainy/game-sdk";
import { language, offer } from "@brainy/language";
import { Loading, type MenuPage, MenuPageContext, SaysContext, type Voice, VoiceContext } from "@brainy/ui";
import { characterById, characters } from "@brainy/world/characters/list";
import { bringQuietly, type Part } from "@brainy/world/later";
import { placeById as anyPlace, inside, outside, titles } from "@brainy/world/town/places";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Account } from "./Account";
import { About } from "./about/About";
import { he } from "./about/words";
import { backend } from "./backend";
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
import { type Far, together, usePart } from "./part";
import { Whole } from "./Stuck";
import { useSkin } from "./skin";
import { characterTopic, languageTopic, lookTopic, onItsWay, placeTopic, tipsTopic } from "./topics";
import { findVoice } from "./voice";
import type { Here } from "./WorldMap";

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
/** Every menu leads here, whatever the game. */
const about: MenuPage = {
  name: he.title,
  Page: ({ inside, onInside, onBack }) => (
    <About accounts={!!backend} inside={inside} onInside={onInside} onBack={onBack} />
  ),
};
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

function Screens() {
  const [[screen, id], go] = useRoute();
  const [skin, setSkin, coming] = useSkin();
  // What the install of the Android app doesn't hold, and everyone gets.
  const streets = usePart("places");
  // The signs of the streets in English come with them, and only to who plays in English. Hebrew is in the streets.
  const signs = usePart("english", language === "en" ? undefined : false);
  const far = language === "en" ? together(streets, signs) : streets;
  // What is in these uses what is in those, so they are asked for after them.
  // The app opens in the square with no address at all, and so does an address of nothing. That counts as being there.
  const elsewhere =
    screen === "account" || screen === "street-check" || (screen === "game" && !!gameById(id ?? ""));
  const stands = elsewhere ? undefined : screen === "place" && placeById(id) ? id : home;
  const near = (part: Part) => !!far.here && !!stands && stands === comesIn[part];
  const body = usePart("body", near("body"));
  const words = usePart("languages", near("languages") && !shut.includes("languages"));
  const mouths = usePart("mouths", near("mouths"));
  const orchard = usePart("physics", near("physics"));
  const sea = usePart("sea", near("sea"));
  useEffect(() => void bringQuietly(["music"]), []);
  const partFor = (to: string) => placeById(to)?.part ?? partOf[inGames[to] ?? to];
  const farIs = (to: string): Far => {
    const part = far.here ? partFor(to) : undefined;
    // It begins to come only in a place that isn't here itself yet, so until then that one is what is waited for.
    const by = part && comesIn[part];
    if (by && closed(by)) return farIs(by);
    return { body, languages: words, mouths, physics: orchard, sea }[part as string] ?? far;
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
    if (early) location.replace(instead ? `#/place/${instead}` : "#/");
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
  const [mapOpen, setMap] = useState<{ from: "near" | "wide"; here?: Here; mid?: Midway } | null>(null);
  // Who plays. Kept on this device, and it may change in the middle of a game, also from another window.
  const [character, setCharacter] = useState(() => characterById(localStorage.getItem(WHO)));
  useEffect(() => {
    const on = (e: StorageEvent) => e.key === WHO && setCharacter(characterById(e.newValue));
    addEventListener("storage", on);
    return () => removeEventListener("storage", on);
  }, []);
  const [tips, setTips] = useState(() => localStorage.getItem("brainy.tips") === "on");
  if (!skin || [far, body, words, mouths, orchard, sea].some((part) => part.here === undefined))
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
        ? { ...it, summary: `דרך ${titles[by]}`, go: () => go(`place/${by}`) }
        : { ...it, summary: onItsWay(farIs(it.id)) };
    };
    return [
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
    if (by) return go(`place/${by}`);
    if (!closed(to)) go(inGames[to] ? `game/${inGames[to]}` : `place/${to}`);
  };
  const there = (to: string) => !!placeById(to) && !closed(to) && !shut.includes(to);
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
  const out = origin[game.id] ?? inside[gateTo(game.id) ?? ""] ?? home;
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
    go(`place/${to}`);
  };
  for (const to of leadsOn[game.id] ?? []) {
    const place = placeById(to);
    if (place && place !== came && there(to))
      ways.push({ id: to, title: place.title, summary: place.summary, go: on(to) });
  }
  return (
    <MenuPageContext value={about}>
      {map(gateTo(game.id) ?? "geometry")}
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
          ways={ways}
          there={there}
          linkAfter={async (moment) => {
            // The web between the subjects grows, so it isn't in the first load.
            const { linkAfter } = await import("./links");
            const link = linkAfter(game.id, moment, there);
            return (
              link && {
                ...link,
                go: on(link.to),
              }
            );
          }}
          onBack={() => go(`${gameById(out) ? "game" : "place"}/${out}`)}
        />
      </Suspense>
    </MenuPageContext>
  );
}
