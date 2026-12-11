import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { InstallGuide } from "../lib/install.ts";
import InstallButton from "./InstallButton.tsx";

const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");
const guide = (guide: InstallGuide) =>
  renderToString(<InstallButton install={{ kind: "guide", guide }} />);

describe("InstallButton", () => {
  it("ne rend rien sans installation possible, ni dans l'application installée", () => {
    expect(renderToString(<InstallButton install={null} />)).toBe("");
  });

  it("boîte du navigateur: un bouton nommé, sans aide", () => {
    const html = renderToString(<InstallButton install={{ kind: "prompt", prompt: () => {} }} />);
    expect(html).toMatch(/^<button type="button" aria-label="Installer l&#x27;application"/);
    expect(html).not.toContain("popover");
  });

  it("aide: le bouton ouvre un popover titré Installer Créneausaure", () => {
    const html = guide("ios");
    const button = /<button[^>]*>/.exec(html)![0];
    expect(button).toContain('aria-label="Installer l&#x27;application"');
    const id = /popoverTarget="([^"]+)"/i.exec(button)![1];
    expect(html).toContain(`id="${id}" popover="auto" role="dialog"`);
    expect(text(html)).toContain("Installer Créneausaure");
  });

  it.each([
    ["ios", ["Partager", "Sur l'écran d'accueil, puis Ajouter", "retapez le mot de passe"]],
    ["safari-mac", ["Fichier", "Ajouter au Dock", "macOS 14"]],
    ["firefox-android", ["menu de Firefox", "Ajouter à l'écran d'accueil, ou Installer"]],
    ["firefox-windows", ["Ajouter l'onglet à la barre des tâches", "Edge ou Chrome"]],
    ["samsung", ["Ajouter la page à, puis Écran d'accueil"]],
    ["chromium-android", ["Ajouter à l'écran d'accueil, ou Ajouter au téléphone"]],
    ["chrome", ["Caster, enregistrer et partager", "Installer la page en tant qu'appli"]],
    ["chromeos", ["Caster, enregistrer et partager", "Installer la page en tant qu'appli"]],
    ["edge", ["Applications", "Installer ce site en tant qu'application"]],
    ["unsupported", ["ne propose pas l'installation", "Chrome ou Edge"]],
  ] as const)("aide %s: la marche à suivre de ce navigateur", (kind, steps) => {
    for (const step of steps) expect(text(guide(kind))).toContain(step);
  });

  it.each([
    ["ios", ["Restez appuyé sur l'icône", "Supprimer le signet, ou Supprimer l'app"]],
    ["safari-mac", ["Aller, puis Départ", "dossier Applications", "Corbeille"]],
    ["firefox-android", ["Restez appuyé sur l'icône", "Désinstaller ou Supprimer"]],
    ["firefox-windows", ["Retirer l'onglet de la barre des tâches"]],
    ["samsung", ["Restez appuyé sur l'icône", "Désinstaller ou Supprimer"]],
    ["chromium-android", ["Restez appuyé sur l'icône", "Désinstaller ou Supprimer"]],
    ["chrome", ["menu à trois points de sa fenêtre", "Désinstaller Créneausaure, puis Supprimer"]],
    ["chromeos", ["clic droit sur l'icône Créneausaure", "Désinstaller, puis confirmez"]],
    ["edge", ["edge://apps", "Détails, puis Désinstaller"]],
  ] as const)("aide %s: désinstaller, en une ou deux étapes", (kind, steps) => {
    const uninstall = guide(kind).split(">Désinstaller</p>")[1]!;
    for (const step of steps) expect(text(uninstall)).toContain(step);
    expect(uninstall.match(/<li/g)!.length).toBeLessThanOrEqual(2);
  });

  it("navigateur sans installation: rien à désinstaller", () => {
    expect(guide("unsupported")).not.toContain("Désinstaller");
  });
});
