import { describe, expect, it } from "vitest";
import { checkSize, pageSize, SIZE_LIMIT } from "./check-size.ts";
import { ENCRYPTED_MARKER } from "./encrypt.ts";

/** Page chiffrée factice: le marqueur suivi de `bytes` octets hexadécimaux aléatoires. */
function encrypted(bytes: number): string {
  const random = crypto.getRandomValues(new Uint8Array(bytes / 2));
  const hex = Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `<script>const c = {"${ENCRYPTED_MARKER}":"${hex}"};</script>`;
}

describe("pageSize", () => {
  it("mesure la taille brute en octets UTF-8 et la taille gzip", () => {
    const html = "é".repeat(10_000);
    const { raw, gzip } = pageSize(html);
    expect(raw).toBe(20_000);
    expect(gzip).toBeGreaterThan(0);
    expect(gzip).toBeLessThan(raw / 10);
  });
});

describe("checkSize", () => {
  it("fixe le seuil de docs/SPEC.md à 400 Ko gzip", () => {
    expect(SIZE_LIMIT).toBe(400_000);
  });

  it("accepte une page sous le seuil et affiche sa taille et le seuil", () => {
    expect(checkSize(encrypted(20_000), 15_000)).toMatch(
      /^page chiffrée: \d+\.\d Ko gzip \(20\.\d Ko brut\), seuil 15\.0 Ko gzip$/,
    );
  });

  it("refuse une page au-delà du seuil en affichant la taille mesurée", () => {
    expect(() => checkSize(encrypted(20_000), 5_000)).toThrow(
      /^page chiffrée trop lourde: \d+\.\d Ko gzip \(20\.\d Ko brut\), seuil 5\.0 Ko gzip$/,
    );
  });

  it("refuse une page en clair, qui ne représente pas la page publiée", () => {
    expect(() => checkSize("<!doctype html><p>EDT</p>")).toThrow("page en clair");
  });
});
