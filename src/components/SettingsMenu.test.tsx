import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SettingsMenu from "./SettingsMenu.tsx";

const props = {
  onSelect: () => {},
  freeBands: true,
  onToggleFreeBands: () => {},
  dinoPlus: true,
  onToggleDinoPlus: () => {},
};

describe("SettingsMenu", () => {
  it("nomme le bouton Réglages, quel que soit le thème, et ouvre un menu titré (#126)", () => {
    for (const theme of ["light", "dark", "system"] as const) {
      const html = renderToString(<SettingsMenu {...props} theme={theme} />);
      const button = /<button[^>]*>/.exec(html)![0];
      expect(button).toContain('aria-label="Réglages"');
      expect(button).toContain('type="button"');
      const menu = new RegExp(`popoverTarget="([^"]+)"`, "i").exec(button)![1];
      const dialog = new RegExp(`<div[^>]*id="${menu}" popover="auto"[^>]*>`).exec(html)![0];
      expect(dialog).toContain('role="dialog"');
      const title = /aria-labelledby="([^"]+)"/.exec(dialog)![1];
      expect(html).toContain(`<p id="${title}"`);
      expect(html).toMatch(new RegExp(`<p id="${title}"[^>]*>Réglages</p><fieldset>`));
    }
  });

  it("range les thèmes dans la section Thème: trois radios libellées", () => {
    const html = renderToString(<SettingsMenu {...props} theme="system" />);
    expect(html).toMatch(/<fieldset><legend[^>]*>Thème<\/legend>/);
    const radios = [
      ...html.matchAll(
        /<input type="radio"[^>]*\/><svg[^>]*><path[^>]*><\/path><\/svg><\/span><svg.*?<\/svg>([^<]+)/g,
      ),
    ];
    expect(radios.map(([, label]) => label)).toEqual(["Clair", "Sombre", "Système"]);
    expect(radios.map(([tag]) => tag.includes('checked=""'))).toEqual([false, false, true]);
  });

  it("porte la bascule des créneaux libres dans la section Affichage, un switch qui dit son état (#70)", () => {
    for (const freeBands of [true, false]) {
      const html = renderToString(<SettingsMenu {...props} theme="light" freeBands={freeBands} />);
      const toggle =
        /<fieldset[^>]*><legend[^>]*>Affichage<\/legend><label[^>]*>Créneaux libres<span[^>]*><input type="checkbox" role="switch"[^>]*\/>/.exec(
          html,
        )!;
      expect(toggle[0].includes('checked=""')).toBe(freeBands);
    }
  });

  it("porte Dino+ dans la section Affichage, le même switch que les créneaux libres, activé ou non", () => {
    for (const dinoPlus of [true, false]) {
      const html = renderToString(<SettingsMenu {...props} theme="light" dinoPlus={dinoPlus} />);
      const switches = [
        ...html.matchAll(
          /<label[^>]*>([^<]+)<span[^>]*><input type="checkbox" role="switch"[^>]*\/>/g,
        ),
      ];
      expect(switches.map(([, label]) => label)).toEqual(["Créneaux libres", "Dino+"]);
      expect(switches[1]![0].includes('checked=""')).toBe(dinoPlus);
      expect(switches[0]![0].replace(/ ?checked=""/, "")).toBe(
        switches[1]![0].replace(/ ?checked=""/, "").replace("Dino+", "Créneaux libres"),
      );
    }
  });

  it("finit le menu par Se déconnecter, séparé des sections (#73)", () => {
    const html = renderToString(<SettingsMenu {...props} theme="light" />);
    expect(html).toMatch(
      /<\/fieldset><div class="[^"]*border-t-2[^"]*"><button type="button"[^>]*>.*<svg[^>]*aria-hidden="true"[^>]*>.*<\/svg>Se déconnecter<\/button><\/div><\/div>$/,
    );
  });
});
