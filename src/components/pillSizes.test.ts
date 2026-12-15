import { describe, expect, it, vi } from "vitest";
import type { PillSizes } from "../lib/dinoSpots.ts";
import { type PillBatch, createPillObserver, mergeSizes } from "./pillSizes.ts";

describe("mergeSizes", () => {
  const known: PillSizes = new Map([["a", { room: 200, pill: 100 }]]);

  it("garde le même objet quand aucune valeur ne change", () => {
    const batch = new Map([["a", { room: 200, pill: 100 }]]);
    expect(mergeSizes(known, batch)).toBe(known);
  });

  it("publie un seul nouvel ensemble pour toutes les bandes qui changent", () => {
    const batch = new Map([
      ["a", { room: 180, pill: 100 }],
      ["b", { room: 180, pill: 90 }],
      ["c", { room: 180, pill: 90 }],
    ]);
    const next = mergeSizes(known, batch);
    expect(next).not.toBe(known);
    expect([...next.keys()]).toEqual(["a", "b", "c"]);
    expect(known.get("a")).toEqual({ room: 200, pill: 100 });
  });
});

/** Élément dont la largeur se lit comme `offsetWidth`. */
const element = (width: number) => ({ offsetWidth: width }) as HTMLElement;

/** `ResizeObserver` de remplacement: garde les éléments observés et rend la main au test. */
function fakeObserver() {
  const observed = new Set<Element>();
  const callbacks: ((entries: { target: Element }[]) => void)[] = [];
  class Fake {
    constructor(callback: (entries: { target: Element }[]) => void) {
      callbacks.push(callback);
    }
    observe = (target: Element) => void observed.add(target);
    unobserve = (target: Element) => void observed.delete(target);
    disconnect = () => observed.clear();
  }
  return {
    Observer: Fake as unknown as typeof ResizeObserver,
    observed,
    created: callbacks,
    /** Une image: les éléments donnés changent de taille en même temps. */
    frame: (...targets: Element[]) => callbacks[0]!(targets.map((target) => ({ target }))),
  };
}

describe("createPillObserver", () => {
  it("lit chaque bande à son arrivée, sans attendre l'image", () => {
    const { Observer } = fakeObserver();
    const publish = vi.fn<(batch: PillBatch, frame: boolean) => void>();
    const pills = createPillObserver({ publish, Observer });
    pills.watch("a", element(200), element(100));
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenLastCalledWith(new Map([["a", { room: 200, pill: 100 }]]), false);
  });

  it("n'utilise qu'un observateur et ne publie qu'une fois quand N bandes changent dans la même image", () => {
    const fake = fakeObserver();
    const publish = vi.fn<(batch: PillBatch, frame: boolean) => void>();
    const pills = createPillObserver({ publish, Observer: fake.Observer });
    const rooms = Array.from({ length: 10 }, (_, index) => element(200 + index));
    const shown = rooms.map(() => element(100));
    rooms.forEach((room, index) => pills.watch(`band-${index}`, room, shown[index]!));
    expect(fake.created).toHaveLength(1);
    publish.mockClear();
    // Chaque zone et chaque pastille signale un changement dans la même image.
    for (const room of rooms) (room as { offsetWidth: number }).offsetWidth -= 20;
    fake.frame(...rooms, ...shown);
    expect(publish).toHaveBeenCalledTimes(1);
    const [batch, frame] = publish.mock.calls[0]!;
    expect(frame).toBe(true);
    expect(batch.size).toBe(10);
    expect(batch.get("band-3")).toEqual({ room: 183, pill: 100 });
  });

  it("lit une pastille omise comme une largeur nulle", () => {
    const fake = fakeObserver();
    const publish = vi.fn<(batch: PillBatch, frame: boolean) => void>();
    createPillObserver({ publish, Observer: fake.Observer }).watch("a", element(200), null);
    expect(publish).toHaveBeenLastCalledWith(new Map([["a", { room: 200, pill: 0 }]]), false);
  });

  it("cesse d'observer une bande retirée et ne la relit plus", () => {
    const fake = fakeObserver();
    const publish = vi.fn<(batch: PillBatch, frame: boolean) => void>();
    const pills = createPillObserver({ publish, Observer: fake.Observer });
    const room = element(200);
    const shown = element(100);
    const stop = pills.watch("a", room, shown);
    stop();
    expect(fake.observed.size).toBe(0);
    publish.mockClear();
    fake.frame(room, shown);
    expect(publish).not.toHaveBeenCalled();
  });
});
