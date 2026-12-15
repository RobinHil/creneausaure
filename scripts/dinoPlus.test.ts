import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("fondu de Dino+ (D062)", () => {
  it("dure autant en CSS que le délai avant de retirer les dinos du tirage", async () => {
    const source = await readFile("src/lib/dinoPlus.ts", "utf8");
    const fade = Number(/const FADE_MS = (\d+);/.exec(source)?.[1]);
    expect(fade).toBeGreaterThan(0);

    const css = await readFile("src/index.css", "utf8");
    const token = /--animate-fondu:\s*fondu\s+(\d+)ms/.exec(css);
    expect(token, "token --animate-fondu").not.toBeNull();
    expect(Number(token![1])).toBe(fade);

    const out = /\[data-dino-plus="out"\] \[data-plus\] \{[^}]*transition: opacity (\d+)ms/.exec(
      css,
    );
    expect(out, "fondu de sortie").not.toBeNull();
    expect(Number(out![1])).toBe(fade);

    expect(css).toMatch(
      /\[data-dino-plus="in"\] \[data-plus\] \{\s*animation: var\(--animate-fondu\);/,
    );
  });
});
