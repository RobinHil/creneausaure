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
  const matchMedia = (query: string) => ({
    matches: query === "(prefers-color-scheme: dark)" && systemDark,
  });
  new Function("localStorage", "matchMedia", "document", bootScript)(
    localStorage,
    matchMedia,
    page.document,
  );
  return page;
}

const state = ({ root, metas }: ReturnType<typeof fakePage>) => ({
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
    expect(state(page)).toEqual({ theme: "dark", media: ["not all", "all"] });
    applyTheme("system", page.root as unknown as HTMLElement, false);
    expect(state(page)).toEqual({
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

  it("suit le système quand le stockage est refusé", () => {
    const page = fakePage();
    const refuse = {
      getItem: () => {
        throw new DOMException("refusé", "SecurityError");
      },
    };
    new Function("localStorage", "matchMedia", "document", bootScript)(
      refuse,
      () => ({ matches: true }),
      page.document,
    );
    expect(page.root.dataset.theme).toBe("dark");
  });
});
