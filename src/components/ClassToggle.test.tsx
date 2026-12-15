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

  describe("dino à gauche du libellé (#157)", () => {
    const dino = (html: string) => html.match(/<svg[^>]*data-humeur="([^"]*)"/)?.[1];

    it("est content quand la classe est affichée, seule ou avec l'autre", () => {
      expect(dino(render({ dino: "trex" }))).toBe("content");
      expect(dino(render({ dino: "trex", filter: "cyber" }))).toBe("content");
    });

    it("s'endort quand la tête est grisée: classe masquée ou jour sans objet", () => {
      expect(dino(render({ dino: "trex", filter: "dev" }))).toBe("endormi");
      expect(dino(render({ dino: "trex", useless: "empty" }))).toBe("endormi");
    });

    it("précède le libellé, hors du texte et du nom accessible", () => {
      const html = render({ dino: "trex" });
      expect(html.indexOf("<svg")).toBeLessThan(html.indexOf("Afficher seulement"));
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toContain("aria-label");
    });

    it("a son sens par jour en vue semaine, et par classe en vue jour", () => {
      expect(render({ dino: "trex" })).toContain('data-emplacement="class-cyber"');
      expect(render({ dino: "trex", date: "2026-12-09", compact: true })).toContain(
        'data-emplacement="class-cyber:2026-12-09"',
      );
    });

    it("s'efface seul quand la tête d'un jour est étroite", () => {
      const html = render({ dino: "trex", compact: true });
      expect(html).toContain("hidden size-[1.1em] @[8.25rem]:block");
      // La classe seule loge aussi sa croix: son dino demande plus de place
      expect(render({ dino: "trex", compact: true, filter: "cyber" })).toContain(
        "@[9.75rem]:block",
      );
    });

    it("n'existe pas sans dino tiré", () => {
      expect(render()).not.toContain("data-humeur");
    });
  });
});
