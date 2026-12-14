import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CLASSES } from "../lib/snapshot.ts";
import ClassToggle from "./ClassToggle.tsx";

const cyber = CLASSES[0]!;

function render(props: Partial<Parameters<typeof ClassToggle>[0]> = {}) {
  return renderToString(
    <ClassToggle schoolClass={cyber} filter={null} onToggle={() => {}} {...props} />,
  );
}

describe("ClassToggle", () => {
  it("s'annonce 'Afficher seulement' quand le filtre a un sens", () => {
    const html = render();
    expect(html).toContain("Afficher seulement ");
    expect(html).toContain("cursor-pointer");
    expect(html).not.toContain("aria-disabled");
  });

  it("grise la tête d'un jour sans cours: tirets, aria-disabled, sans curseur de clic", () => {
    const html = render({ useless: "empty" });
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("border-dashed border-encre-douce text-encre-douce");
    expect(html).toContain("cursor-default");
    expect(html).not.toContain("cursor-pointer");
    expect(html).not.toContain("Afficher seulement");
    expect(html).toContain("Cyber");
    expect(html).toContain('aria-label="Cyber, filtre indisponible: aucun cours ce jour"');
    // Même gabarit que les deux classes affichées: ni œil, ni mention, ni croix.
    expect(html).not.toContain("masqué");
    expect(html).not.toContain("seul<");
  });

  it("dit pourquoi quand les classes ont les mêmes cours", () => {
    expect(render({ useless: "same" })).toContain(
      'aria-label="Cyber, filtre indisponible: les deux classes ont le même programme"',
    );
  });

  it("inverse les tirets dans la tête du jour courant", () => {
    const html = render({ useless: "same", compact: true, inverted: true });
    expect(html).toContain("border-dashed border-fond text-fond");
  });
});
