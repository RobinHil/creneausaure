import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ThemeSwitch from "./ThemeSwitch.tsx";

const props = { onSelect: () => {}, freeBands: true, onToggleFreeBands: () => {} };

describe("ThemeSwitch", () => {
  it("nomme le bouton d'après le thème choisi et ouvre un groupe de trois radios libellées", () => {
    const html = renderToString(<ThemeSwitch {...props} theme="system" />);
    const button = /<button[^>]*>/.exec(html)![0];
    expect(button).toContain('aria-label="Thème: Système"');
    expect(button).toContain('type="button"');
    const menu = new RegExp(`popoverTarget="([^"]+)"`, "i").exec(button)![1];
    expect(html).toContain(`id="${menu}" popover="auto"`);

    expect(html).toMatch(/<fieldset><legend[^>]*>Thème<\/legend>/);
    const radios = [...html.matchAll(/<input type="radio"[^>]*\/>(?:<svg.*?<\/svg>)([^<]+)/g)];
    expect(radios.map(([, label]) => label)).toEqual(["Clair", "Sombre", "Système"]);
    expect(radios.map(([tag]) => tag.includes('checked=""'))).toEqual([false, false, true]);
  });

  it("finit le menu par un bouton Se déconnecter, après le groupe des thèmes (#73)", () => {
    const html = renderToString(<ThemeSwitch {...props} theme="light" />);
    expect(html).toMatch(
      /<\/fieldset><label[^>]*>Créneaux libres.*<\/label><button type="button"[^>]*>.*<svg[^>]*aria-hidden="true"[^>]*>.*<\/svg>Se déconnecter<\/button><\/div>$/,
    );
  });

  it("porte la bascule des créneaux libres, un switch libellé qui dit son état (#70)", () => {
    for (const freeBands of [true, false]) {
      const html = renderToString(<ThemeSwitch {...props} theme="light" freeBands={freeBands} />);
      const toggle =
        /<label[^>]*>Créneaux libres<span[^>]*><input type="checkbox" role="switch"[^>]*\/>/.exec(
          html,
        )!;
      expect(toggle[0].includes('checked=""')).toBe(freeBands);
    }
  });
});
