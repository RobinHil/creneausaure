import { describe, expect, it, vi } from "vitest";
import templateHtml from "../../scripts/password-template.html?raw";
import { logout, REMEMBER_KEYS } from "./logout.ts";

function memoryStorage(entries: Record<string, string>) {
  const data = new Map(Object.entries(entries));
  return { data, removeItem: (key: string) => void data.delete(key) };
}

describe("logout", () => {
  it("efface le mot de passe mémorisé et garde les préférences", () => {
    const storage = memoryStorage({
      staticrypt_passphrase: "haché",
      staticrypt_expiration: "1798761600000",
      "creneausaure.vue": "week",
      "creneausaure.theme": "dark",
    });
    logout(storage, { pathname: "/creneausaure/", replace: () => {} });
    expect(Object.fromEntries(storage.data)).toEqual({
      "creneausaure.vue": "week",
      "creneausaure.theme": "dark",
    });
  });

  it("recharge l'URL sans requête ni fragment, à la place de la page déchiffrée", () => {
    const replace = vi.fn();
    logout(memoryStorage({}), { pathname: "/creneausaure/index.html", replace });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/creneausaure/index.html");
  });

  it("recharge même quand le stockage est refusé", () => {
    const replace = vi.fn();
    const storage = {
      removeItem: () => {
        throw new DOMException("refusé", "SecurityError");
      },
    };
    logout(storage, { pathname: "/", replace });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/");
  });

  it("recharge même quand l'accès à localStorage lève", () => {
    const replace = vi.fn();
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new DOMException("refusé", "SecurityError");
      },
    });
    try {
      logout(undefined, { pathname: "/", replace });
    } finally {
      vi.unstubAllGlobals();
    }
    expect(replace).toHaveBeenCalledExactlyOnceWith("/");
  });

  it("vise les clés que le gabarit StaticCrypt donne à la mémorisation", () => {
    const [, expiration] = /rememberExpirationKey: "([^"]+)"/.exec(templateHtml)!;
    const [, passphrase] = /rememberPassphraseKey: "([^"]+)"/.exec(templateHtml)!;
    expect([...REMEMBER_KEYS].sort()).toEqual([expiration, passphrase].sort());
  });
});
