import { afterEach, describe, expect, it, vi } from "vitest";
import { readView, saveView } from "./preferences.ts";

/** Stockage en mémoire, au comportement de localStorage pour ce qui sert ici. */
function memoryStorage(): Pick<Storage, "getItem" | "setItem"> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("preferences", () => {
  it("ne retient aucune vue tant que rien n'est choisi", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    expect(readView()).toBeNull();
  });

  it("relit la vue mémorisée", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    saveView("week");
    expect(readView()).toBe("week");
    saveView("day");
    expect(readView()).toBe("day");
  });

  it("ignore une valeur inconnue", () => {
    const storage = memoryStorage();
    storage.setItem("creneausaure.vue", "mois");
    vi.stubGlobal("window", { localStorage: storage });
    expect(readView()).toBeNull();
  });

  it("ne retient rien hors navigateur", () => {
    expect(readView()).toBeNull();
  });

  it("ne lève rien quand le stockage est refusé", () => {
    const refuse = () => {
      throw new DOMException("refusé", "SecurityError");
    };
    vi.stubGlobal("window", { localStorage: { getItem: refuse, setItem: refuse } });
    expect(() => saveView("week")).not.toThrow();
    expect(readView()).toBeNull();
  });
});
