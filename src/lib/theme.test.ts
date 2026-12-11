import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import templateHtml from "../../scripts/password-template.html?raw";
import { THEME_KEY, type Theme } from "./preferences.ts";
import { applyTheme, resolveTheme } from "./theme.ts";

/** <html> réduit à ce que touchent le script de index.html et applyTheme. */
function fakePage() {
  const metas = (["light", "dark"] as const).map((own) => ({
    dataset: { themeColor: own },
    media: `(prefers-color-scheme: ${own})`,
  }));
  const root = { dataset: {} as Record<string, string>, querySelectorAll: () => metas };
  return { root, metas, document: { documentElement: root, querySelectorAll: () => metas } };
}

/** Premier script classique d'une page: celui du thème, exécuté avant tout le reste. */
const scriptOf = (page: string) => /<script>([\s\S]*?)<\/script>/.exec(page)![1]!;
const bootScript = scriptOf(indexHtml);

function boot(stored: string | null, systemDark: boolean) {
  const page = fakePage();
  const localStorage = { getItem: (key: string) => (key === THEME_KEY ? stored : null) };
  const system = fakeSystem(systemDark);
  new Function("localStorage", "matchMedia", "document", bootScript)(
    localStorage,
    (query: string) => (query === "(prefers-color-scheme: dark)" ? system : fakeSystem(false)),
    page.document,
  );
  return { ...page, system };
}

/** Media query du thème système, que le test fait changer. */
function fakeSystem(matches: boolean) {
  const listeners: (() => void)[] = [];
  return {
    matches,
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
    change(dark: boolean) {
      this.matches = dark;
      for (const listener of listeners) listener();
    },
  };
}

const state = ({ root, metas }: ReturnType<typeof fakePage>) => ({
  choice: root.dataset.themeChoice,
  theme: root.dataset.theme,
  media: metas.map((meta) => meta.media),
});

describe("resolveTheme", () => {
  it("garde Clair et Sombre, et prend celui du système pour Système", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("applyTheme", () => {
  it("ne garde que la theme-color du thème choisi, et rend leur media query pour Système", () => {
    const page = fakePage();
    applyTheme("dark", page.root as unknown as HTMLElement, false);
    expect(state(page)).toEqual({ choice: "dark", theme: "dark", media: ["not all", "all"] });
    applyTheme("system", page.root as unknown as HTMLElement, false);
    expect(state(page)).toEqual({
      choice: "system",
      theme: "light",
      media: ["(prefers-color-scheme: light)", "(prefers-color-scheme: dark)"],
    });
  });
});

describe("script de thème", () => {
  it.each([
    ["index.html", indexHtml],
    ["l'écran de mot de passe", templateHtml],
  ])(
    "se place en tête de %s, avant toute feuille de style et tout le corps de la page",
    (_, page) => {
      const at = page.indexOf(scriptOf(page));
      for (const tag of ["<link", "<style", "<body"].filter((tag) => page.includes(tag))) {
        expect(at, tag).toBeLessThan(page.indexOf(tag));
      }
    },
  );

  it("est le même dans l'écran de mot de passe, commentaires mis à part", () => {
    const code = (script: string) => script.replaceAll(/^\s*\/\/.*\n/gm, "");
    expect(code(scriptOf(templateHtml))).toBe(code(bootScript));
  });

  it.each([
    [null, "system"],
    ["system", "system"],
    ["light", "light"],
    ["dark", "dark"],
    ["mauve", "system"],
  ] as const)("mémorisé %s: applique ce qu'applique applyTheme pour %s", (stored, theme: Theme) => {
    for (const systemDark of [false, true]) {
      const expected = fakePage();
      applyTheme(theme, expected.root as unknown as HTMLElement, systemDark);
      expect(state(boot(stored, systemDark)), `système sombre: ${systemDark}`).toEqual(
        state(expected),
      );
    }
  });

  it("en Système, suit le système jusqu'à ce qu'un choix fixe le remplace", () => {
    const page = boot(null, false);
    page.system.change(true);
    expect(page.root.dataset.theme).toBe("dark");
    // L'application monte et l'on choisit Clair: le script de tête ne touche plus au thème.
    applyTheme("light", page.root as unknown as HTMLElement, true);
    page.system.change(false);
    page.system.change(true);
    expect(page.root.dataset.theme).toBe("light");
  });

  it("garde un choix fixe quand le système change", () => {
    const page = boot("dark", false);
    page.system.change(false);
    expect(page.root.dataset.theme).toBe("dark");
  });

  it("suit le système quand le stockage est refusé", () => {
    const page = fakePage();
    const refuse = {
      getItem: () => {
        throw new DOMException("refusé", "SecurityError");
      },
    };
    new Function("localStorage", "matchMedia", "document", bootScript)(
      refuse,
      () => fakeSystem(true),
      page.document,
    );
    expect(page.root.dataset.theme).toBe("dark");
  });
});
