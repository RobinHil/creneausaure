import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import WeekSelector from "./WeekSelector.tsx";

/** Balises ouvrantes des boutons, dans l'ordre. */
function buttons(html: string): string[] {
  return html.match(/<button[^>]*>/g) ?? [];
}

describe("WeekSelector", () => {
  it("rend trois boutons dans un groupe nommé, seul l'actif pressé", () => {
    const html = renderToString(<WeekSelector week={2} onSelect={() => {}} />);
    expect(html).toMatch(/<div role="group" aria-label="Semaine"/);
    const tags = buttons(html);
    expect(tags).toHaveLength(3);
    expect(tags.map((tag) => tag.match(/aria-pressed="(\w+)"/)?.[1])).toEqual([
      "false",
      "false",
      "true",
    ]);
    for (const tag of tags) expect(tag).toContain('type="button"');
    expect(tags[0]).toContain("bg-surface text-encre");
    // Segment choisi: fondu plein encre qui reprend le libellé court ou long.
    expect(tags[2]).toContain('data-short="Suiv." data-long="Suivante"');
    for (const tag of tags) {
      expect(tag).toContain(
        "after:bg-encre after:text-fond after:opacity-0 after:transition-opacity",
      );
      expect(tag).toContain("aria-pressed:after:opacity-100");
    }
  });

  it("porte les libellés courts et longs", () => {
    const html = renderToString(<WeekSelector week={1} onSelect={() => {}} />);
    for (const label of ["Préc.", "Cette sem.", "Suiv."]) {
      expect(html).toContain(`<span class="xl:hidden">${label}</span>`);
    }
    for (const label of ["Précédente", "Cette semaine", "Suivante"]) {
      expect(html).toContain(`<span class="hidden xl:inline">${label}</span>`);
    }
  });
});
