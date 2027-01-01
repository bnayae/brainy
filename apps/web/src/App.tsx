import type { GameSign, Midway, Way } from "@brainy/game-sdk";
import { Loading, type MenuPage, MenuPageContext, type Voice, VoiceContext } from "@brainy/ui";
import { characterById, characters } from "@brainy/world/characters/list";
import { bringQuietly } from "@brainy/world/later";
import { inside, placeById, places } from "@brainy/world/town/places";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Account } from "./Account";
import { About } from "./about/About";
import { he } from "./about/words";
import { backend } from "./backend";
import { filesOf, gameById, games, gateTo, home, inGames, opening, partOf, shut } from "./games";
import { keep, waiting } from "./kept";
import { type Far, usePart } from "./part";
import { useSkin } from "./skin";
import { characterTopic, lookTopic, onItsWay, placeTopic, tipsTopic } from "./topics";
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

const WHO = "brainy.character";
/** Every menu leads here, whatever the game. */
const about: MenuPage = {
  name: he.title,
  Page: ({ inside, onInside, onBack }) => (
    <About accounts={!!backend} texts={inside} onTexts={onInside} onBack={onBack} />
  ),
};
const StreetCheck = lazy(() => import("./StreetCheck"));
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
      <Screens />
    </VoiceContext>
  );
}

function Screens() {
  const [[screen, id], go] = useRoute();
  const [skin, setSkin, coming] = useSkin();
  // What the install of the Android app doesn't hold, and everyone gets.
  const far = usePart("places");
  // Only the street of languages leads to these, so they come when someone comes there.
  const [speaks, setSpeaks] = useState(false);
  const mouths = usePart("mouths", speaks);
  useEffect(() => void bringQuietly(["music"]), []);
  /** A place that isn't on this device yet. Its gate waits closed. */
  const farOf = (to: string): Far | undefined => {
    const part = placeById(to)?.part ?? partOf[inGames[to] ?? to];
    return part && (part === "mouths" ? mouths : far);
  };
  const closed = (to: string) => !!farOf(to) && !farOf(to)?.here;
  /** The street where it comes, for what doesn't come before someone is there. */
  const comesIn = (to: string) => {
    const street = inside[gateTo(to) ?? to];
    return farOf(to) === mouths && closed(to) && street && !closed(street) ? street : undefined;
  };
  // An address of such a place leads to the street where it comes, or to the square, and nobody is moved from there when
  // it comes.
  const early = (screen === "place" || screen === "game") && !!id && farOf(id)?.here === false;
  const first = early ? comesIn(id) : undefined;
  useEffect(() => {
    if (early) location.replace(first ? `#/place/${first}` : "#/");
  }, [early, first]);
  const talks = screen === "place" && id === "languages";
  useEffect(() => {
    if (talks) setSpeaks(true);
  }, [talks]);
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
  if (!skin || far.here === undefined) return <Loading />;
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
  const topics = (here: string) => [
    placeTopic(here, [
      ...places.map((p) =>
        closed(p.id) ? { ...p, summary: onItsWay(far) } : { ...p, go: () => go(`place/${p.id}`) },
      ),
      ...games.map((g) => {
        const street = comesIn(g.id);
        if (street && street !== here) return { ...g, go: () => go(`place/${street}`) };
        return closed(g.id) ? { ...g, summary: onItsWay(farOf(g.id) ?? far) } : { ...g, go: toGame(g) };
      }),
    ]),
    ...characterTopic(characters, character, (id) => {
      localStorage.setItem(WHO, id);
      setCharacter(characterById(id));
    }),
    lookTopic(skin, setSkin, coming),
    tipsTopic(tips, (on) => {
      localStorage.setItem("brainy.tips", on ? "on" : "off");
      setTips(on);
    }),
  ];
  const enter = (to: string) => {
    const street = comesIn(to);
    if (street) return street !== id && go(`place/${street}`);
    return !closed(to) && go(inGames[to] ? `game/${inGames[to]}` : `place/${to}`);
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
          closed={(to) => closed(to) && [undefined, now].includes(comesIn(to))}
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
          {map(here)}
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
            coming={far.here ? mouths : far}
            files={(to) => filesOf(inGames[to], skin.id)}
            onMap={setMap}
          />
        </Suspense>
      </MenuPageContext>
    );
  }
  // All that the game is made of comes at once, and not one after the other.
  if (farOf(game.id)?.here === undefined && farOf(game.id)) return <Loading />;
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
  return (
    <MenuPageContext value={about}>
      {map(gateTo(game.id) ?? "geometry")}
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
                go: () => {
                  // The map marks where one left, and leads back to the same point.
                  keep(game.id, { left: true });
                  go(`place/${link.to}`);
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
