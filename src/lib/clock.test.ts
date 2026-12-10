import { afterEach, describe, expect, it, vi } from "vitest";
import { msToNextMinute, systemClock, watchNow } from "./clock.ts";

describe("msToNextMinute", () => {
  it("attend la prochaine minute pleine", () => {
    expect(msToNextMinute(new Date("2026-12-09T10:30:00+01:00"))).toBe(60_000);
    expect(msToNextMinute(new Date("2026-12-09T10:30:59.250+01:00"))).toBe(750);
    expect(msToNextMinute(new Date("2026-12-09T10:30:15+01:00"))).toBe(45_000);
  });
});

describe("systemClock", () => {
  it("lit l'heure de la machine", () => {
    const before = Date.now();
    const now = systemClock().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});

describe("watchNow", () => {
  /** Page simulée dont le test bascule la visibilité. */
  function fakePage() {
    const target = new EventTarget();
    const page = {
      visibilityState: "visible" as DocumentVisibilityState,
      addEventListener: (type: "visibilitychange", listener: () => void) =>
        target.addEventListener(type, listener),
      removeEventListener: (type: "visibilitychange", listener: () => void) =>
        target.removeEventListener(type, listener),
      show() {
        page.visibilityState = "visible";
        target.dispatchEvent(new Event("visibilitychange"));
      },
      hide() {
        page.visibilityState = "hidden";
        target.dispatchEvent(new Event("visibilitychange"));
      },
    };
    return page;
  }

  afterEach(() => vi.useRealTimers());

  it("relit l'heure à chaque minute pleine", () => {
    vi.useFakeTimers();
    let instant = new Date("2026-12-09T10:30:15+01:00");
    const ticks: Date[] = [];
    const stop = watchNow(
      () => instant,
      (now) => ticks.push(now),
      fakePage(),
    );
    instant = new Date("2026-12-09T10:31:00+01:00");
    vi.advanceTimersByTime(44_999);
    expect(ticks).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(ticks).toEqual([instant]);
    stop();
  });

  it("relit l'heure dès que l'onglet redevient visible, sans attendre la minute", () => {
    vi.useFakeTimers();
    let instant = new Date("2026-12-09T10:30:50+01:00");
    const ticks: Date[] = [];
    const page = fakePage();
    const stop = watchNow(
      () => instant,
      (now) => ticks.push(now),
      page,
    );

    // Onglet en arrière-plan: les minuteries sont gelées, l'horloge avance
    page.hide();
    expect(ticks).toHaveLength(0);
    instant = new Date("2026-12-09T14:05:40+01:00");
    page.show();
    expect(ticks).toEqual([instant]);

    // La minuterie d'avant (10 s) est annulée: la suivante part de 14:05:40, pour 14:06
    vi.advanceTimersByTime(19_999);
    expect(ticks).toHaveLength(1);
    instant = new Date("2026-12-09T14:06:00+01:00");
    vi.advanceTimersByTime(1);
    expect(ticks).toEqual([new Date("2026-12-09T14:05:40+01:00"), instant]);
    stop();
  });

  it("cesse de relire l'heure une fois arrêtée", () => {
    vi.useFakeTimers();
    const ticks: Date[] = [];
    const page = fakePage();
    const stop = watchNow(
      () => new Date("2026-12-09T10:30:15+01:00"),
      (now) => ticks.push(now),
      page,
    );
    stop();
    page.show();
    vi.advanceTimersByTime(120_000);
    expect(ticks).toHaveLength(0);
  });
});
