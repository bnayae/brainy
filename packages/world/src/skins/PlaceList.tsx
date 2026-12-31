import type { WorldProps } from "../index";
import "./place-list.css";

/**
 * A flat stand-in until walking between the neighbourhoods is built (specs/2026-12-28-1534-world-navigation.md).
 * It stays afterwards as the way in for weak devices and screen readers.
 */
export function PlaceList({ places, onEnter, look }: WorldProps & { look: string }) {
  return (
    <ul className="w-places" data-look={look}>
      {places.map((p) => (
        <li key={p.gameId}>
          <button type="button" className="b-card" onClick={() => onEnter(p.gameId)}>
            <strong>{p.title}</strong>
            <span>{p.summary}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
