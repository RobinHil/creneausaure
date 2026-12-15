import { afterEach, describe, expect, it, vi } from "vitest";
import {
  THEME_KEY,
  readClassFilter,
  readDinoPlus,
  readFreeBands,
  readTheme,
  readView,
  saveClassFilter,
  saveDinoPlus,
  saveFreeBands,
  saveTheme,
  saveView,
} from "./preferences.ts";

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

describe("thème", () => {
  it("ne retient aucun thème tant que rien n'est choisi", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    expect(readTheme()).toBeNull();
  });

  it("relit le thème mémorisé, Système compris", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    for (const theme of ["dark", "light", "system"] as const) {
      saveTheme(theme);
      expect(readTheme()).toBe(theme);
    }
  });

  it("ignore une valeur inconnue", () => {
    const storage = memoryStorage();
    storage.setItem(THEME_KEY, "mauve");
    vi.stubGlobal("window", { localStorage: storage });
    expect(readTheme()).toBeNull();
  });

  it("ne lève rien quand le stockage est refusé", () => {
    const refuse = () => {
      throw new DOMException("refusé", "SecurityError");
    };
    vi.stubGlobal("window", { localStorage: { getItem: refuse, setItem: refuse } });
    expect(() => saveTheme("dark")).not.toThrow();
    expect(readTheme()).toBeNull();
  });
});

describe("créneaux libres", () => {
  it("affiche les bandes tant que rien n'est choisi, et hors navigateur", () => {
    expect(readFreeBands()).toBe(true);
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    expect(readFreeBands()).toBe(true);
  });

  it("relit le choix mémorisé", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    saveFreeBands(false);
    expect(readFreeBands()).toBe(false);
    saveFreeBands(true);
    expect(readFreeBands()).toBe(true);
  });

  it("ne lève rien quand le stockage est refusé", () => {
    const refuse = () => {
      throw new DOMException("refusé", "SecurityError");
    };
    vi.stubGlobal("window", { localStorage: { getItem: refuse, setItem: refuse } });
    expect(() => saveFreeBands(false)).not.toThrow();
    expect(readFreeBands()).toBe(true);
  });
});

describe("Dino+", () => {
  it("est activé tant que rien n'est choisi, et hors navigateur", () => {
    expect(readDinoPlus()).toBe(true);
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    expect(readDinoPlus()).toBe(true);
  });

  it("relit le choix mémorisé", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    saveDinoPlus(false);
    expect(readDinoPlus()).toBe(false);
    saveDinoPlus(true);
    expect(readDinoPlus()).toBe(true);
  });

  it("ne désactive que pour la valeur off, une valeur inconnue laisse l'activé", () => {
    const storage = memoryStorage();
    vi.stubGlobal("window", { localStorage: storage });
    storage.setItem("creneausaure.dinoplus", "peut-etre");
    expect(readDinoPlus()).toBe(true);
  });

  it("ne lève rien quand le stockage est refusé", () => {
    const refuse = () => {
      throw new DOMException("refusé", "SecurityError");
    };
    vi.stubGlobal("window", { localStorage: { getItem: refuse, setItem: refuse } });
    expect(() => saveDinoPlus(false)).not.toThrow();
    expect(readDinoPlus()).toBe(true);
  });
});

describe("classe filtrée", () => {
  it("affiche les deux classes tant que rien n'est choisi, et hors navigateur", () => {
    expect(readClassFilter()).toBeNull();
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    expect(readClassFilter()).toBeNull();
  });

  it("relit le filtre mémorisé, et le retour aux deux classes", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage() });
    for (const filter of ["cyber", "dev", null] as const) {
      saveClassFilter(filter);
      expect(readClassFilter()).toBe(filter);
    }
  });

  it("ignore une valeur inconnue", () => {
    const storage = memoryStorage();
    storage.setItem("creneausaure.classe", "sre");
    vi.stubGlobal("window", { localStorage: storage });
    expect(readClassFilter()).toBeNull();
  });

  it("ne lève rien quand le stockage est refusé", () => {
    const refuse = () => {
      throw new DOMException("refusé", "SecurityError");
    };
    vi.stubGlobal("window", { localStorage: { getItem: refuse, setItem: refuse } });
    expect(() => saveClassFilter("dev")).not.toThrow();
    expect(readClassFilter()).toBeNull();
  });
});
