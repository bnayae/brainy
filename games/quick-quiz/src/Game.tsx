import type { GameProps } from "@brainy/game-sdk";
import { Button, Progress } from "@brainy/ui";
import { useEffect, useRef, useState } from "react";
import type { Question } from "./index";
import "./game.css";

export default function QuickQuiz({ content, room, onFinish }: GameProps<Question>) {
  const total = content.items.length;
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const started = useRef(Date.now());
  const item = content.items[index] as Question;

  const pick = (option: number) => {
    if (picked !== null) return;
    setPicked(option);
    if (option === item.answer) setCorrect(correct + 1);
    room?.send("answered", index + 1);
  };
  const next = () => {
    if (index + 1 === total) return onFinish({ correct, total, durationMs: Date.now() - started.current });
    setIndex(index + 1);
    setPicked(null);
  };

  return (
    <div className="b-stack">
      <Progress label="ההתקדמות שלי" value={index + (picked === null ? 0 : 1)} max={total} />
      {room && <Others room={room} total={total} />}
      <h2 className="qq-ask">{item.ask}</h2>
      <div className="qq-options">
        {item.options.map((option, i) => (
          <button
            type="button"
            key={option}
            dir="auto"
            aria-disabled={picked !== null}
            data-state={
              picked === null ? undefined : i === item.answer ? "right" : i === picked ? "wrong" : "rest"
            }
            onClick={() => pick(i)}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="qq-after" aria-live="polite">
        {picked !== null && (
          <>
            <p>
              {picked === item.answer ? "נכון!" : "לא הפעם. התשובה היא "}
              {picked !== item.answer && <bdi>{item.options[item.answer]}</bdi>}
            </p>
            <Button onClick={next}>{index + 1 === total ? "לתוצאה" : "לשאלה הבאה"}</Button>
          </>
        )}
      </div>
    </div>
  );
}

function Others({ room, total }: { room: NonNullable<GameProps<Question>["room"]>; total: number }) {
  const [answered, setAnswered] = useState<Record<string, number>>({});
  const [players, setPlayers] = useState(() => room.players());
  useEffect(() => room.onPlayers(() => setPlayers(room.players())), [room]);
  useEffect(() => room.on("answered", (id, n) => setAnswered((a) => ({ ...a, [id]: n }))), [room]);
  return (
    <ul className="qq-others">
      {players
        .filter((id) => id !== room.me)
        .map((id) => (
          <li key={id}>
            <span>{room.nameOf(id)}</span>
            <Progress label={`ההתקדמות של ${room.nameOf(id)}`} value={answered[id] ?? 0} max={total} />
          </li>
        ))}
    </ul>
  );
}
