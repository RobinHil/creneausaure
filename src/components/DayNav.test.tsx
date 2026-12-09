import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DayNav from "./DayNav.tsx";

/** Balise ouvrante du bouton qui porte ce nom accessible. */
function button(html: string, name: string): string {
  const at = html.indexOf(`aria-label="${name}"`);
  return html.slice(html.lastIndexOf("<button", at), html.indexOf(">", at) + 1);
}

function render(hasPrevious: boolean, hasNext: boolean): string {
  return renderToString(
    <DayNav
      title="lundi 30 novembre"
      subtitle="mis à jour"
      hasPrevious={hasPrevious}
      hasNext={hasNext}
      onStep={() => {}}
    />,
  );
}

describe("DayNav", () => {
  it("nomme les flèches et les dessine rondes de 44 px", () => {
    const html = render(true, true);
    for (const name of ["Jour précédent", "Jour suivant"]) {
      const tag = button(html, name);
      expect(tag).toContain('type="button"');
      expect(tag).toContain("size-11");
      expect(tag).toContain("rounded-full");
      expect(tag).toContain("disabled:opacity-40");
      expect(tag).not.toMatch(/\sdisabled=""/);
    }
    expect(html).toMatch(/<h1[^>]*>lundi 30 novembre<\/h1>/);
  });

  it("désactive la flèche qui sortirait de la fenêtre", () => {
    const first = render(false, true);
    expect(button(first, "Jour précédent")).toMatch(/\sdisabled=""/);
    expect(button(first, "Jour suivant")).not.toMatch(/\sdisabled=""/);

    const last = render(true, false);
    expect(button(last, "Jour précédent")).not.toMatch(/\sdisabled=""/);
    expect(button(last, "Jour suivant")).toMatch(/\sdisabled=""/);
  });
});
