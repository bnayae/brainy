import type { GameDefinition } from "@brainy/game-sdk";
import { Button } from "@brainy/ui";
import { useEffect, useRef, useState } from "react";
import { createRoom, joinRoom, type LiveRoom } from "./rooms";

export function Lobby({ game, onStart }: { game: GameDefinition; onStart: (room: LiveRoom) => void }) {
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [players, setPlayers] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const starting = useRef(onStart);
  starting.current = onStart;
  const entered = useRef(false);

  useEffect(() => {
    if (!room) return;
    setPlayers(room.players());
    const stops = [
      room.onPlayers(() => setPlayers(room.players())),
      room.onStart(() => {
        entered.current = true;
        starting.current(room);
      }),
    ];
    return () => {
      for (const stop of stops) stop();
      if (!entered.current) room.leave();
    };
  }, [room]);

  const open = async (make: () => Promise<LiveRoom>, sorry: string) => {
    setBusy(true);
    setProblem("");
    try {
      const live = await make();
      if (live.room.game_id !== game.id) {
        await live.leave();
        setProblem("הקוד הזה שייך למשחק אחר.");
      } else setRoom(live);
    } catch {
      setProblem(sorry);
    } finally {
      setBusy(false);
    }
  };

  if (room)
    return (
      <section className="b-stack" aria-label="חדר משחק">
        <h2>
          קוד החדר: <bdi data-testid="room-code">{room.room.code}</bdi>
        </h2>
        <ul data-testid="players">
          {players.map((id) => (
            <li key={id}>
              {room.nameOf(id)}
              {id === room.me && " (זה השם שלך)"}
            </li>
          ))}
        </ul>
        {room.isHost ? (
          <Button
            disabled={players.length < 2 || busy}
            onClick={() => {
              setBusy(true);
              room.start().catch(() => {
                setProblem("המשחק לא התחיל. אפשר לנסות שוב.");
                setBusy(false);
              });
            }}
          >
            {players.length < 2 ? "מחכים לעוד שחקן" : "מתחילים"}
          </Button>
        ) : (
          <p>מחכים שהמשחק יתחיל.</p>
        )}
        {problem && <p role="alert">{problem}</p>}
      </section>
    );

  return (
    <section className="b-stack" aria-label="משחקים עם חברים">
      <h2>עם חברים</h2>
      <div className="b-row">
        {game.packs.map((p) => (
          <Button
            key={p.id}
            look="quiet"
            disabled={busy}
            onClick={() =>
              open(() => createRoom(game.id, p.id, game.players.max), "החדר לא נפתח. אפשר לנסות שוב.")
            }
          >
            חדר חדש: {p.title}
          </Button>
        ))}
      </div>
      <form
        className="b-row"
        onSubmit={(e) => {
          e.preventDefault();
          open(() => joinRoom(code), "אין חדר פתוח עם הקוד הזה, או שהוא מלא.");
        }}
      >
        <label>
          קוד מחבר{" "}
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            size={8}
            dir="ltr"
            autoComplete="off"
            autoCapitalize="characters"
            style={{ minHeight: "var(--touch)", font: "inherit", padding: "0 12px" }}
          />
        </label>
        <Button type="submit" disabled={busy || code.length !== 6}>
          להצטרף
        </Button>
      </form>
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
