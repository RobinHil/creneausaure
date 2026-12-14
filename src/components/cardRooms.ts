import { createContext, useCallback, useState } from "react";

/**
 * Signale à l'application qu'une carte (clé `cardKey`) a, ou n'a plus, la place d'un dino
 * (D050): les dinos ne se tirent que pour les cartes qui peuvent les montrer. Sans application
 * (tests d'une carte seule), rien à signaler.
 */
export const CardRooms = createContext<(key: string, room: boolean) => void>(() => {});

/** Clés des cartes qui ont la place d'un dino, et le signalement que chaque carte en fait. */
export function useCardRooms() {
  const [rooms, setRooms] = useState<ReadonlySet<string>>(new Set());
  const report = useCallback(
    (key: string, room: boolean) =>
      setRooms((known) => {
        if (known.has(key) === room) return known;
        const next = new Set(known);
        if (room) next.add(key);
        else next.delete(key);
        return next;
      }),
    [],
  );
  return [rooms, report] as const;
}
