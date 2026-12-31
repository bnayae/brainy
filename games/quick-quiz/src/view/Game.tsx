import type { GameProps } from "@brainy/game-sdk";
import { Button, Progress } from "@brainy/ui";
import { useEffect, useRef, useState } from "react";
import { answered, newQuiz, next, pick, type Question, questionOf, stateOf, wordOf } from "../logic";
import "./game.css";

export default function QuickQuiz({ content, room, onFinish }: GameProps<Question>) {
  const [quiz, setQuiz] = useState(() => newQuiz(content.items));
  const started = useRef(Date.now());
  const total = quiz.items.length;
  const item = questionOf(quiz);
  const word = wordOf(quiz);

  const press = (option: number) => {
    const after = pick(quiz, option);
    if (after === quiz) return;
    setQuiz(after);
    room?.send("answered", answered(after));
  };
  const goOn = () => {
    const after = next(quiz);
    if (after.over) onFinish({ correct: after.correct, total, durationMs: Date.now() - started.current });
    else setQuiz(after);
  };

  return (
    <div className="b-stack">
      <Progress label="ההתקדמות שלי" value={answered(quiz)} max={total} />
      {room && <Others room={room} total={total} />}
      <h2 className="qq-ask">{item.ask}</h2>
      <div className="qq-options">
        {item.options.map((option, i) => (
          <button
            type="button"
            className="b-card"
            key={option}
            dir="auto"
            aria-disabled={!!word}
            data-state={stateOf(quiz, i)}
            onClick={() => press(i)}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="qq-after" aria-live="polite">
        {word && (
          <>
            <p>
              {word.text}
              {word.answer && <bdi>{word.answer}</bdi>}
            </p>
            <Button onClick={goOn}>{quiz.index + 1 === total ? "לתוצאה" : "לשאלה הבאה"}</Button>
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
