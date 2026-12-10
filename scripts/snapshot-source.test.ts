import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_SNAPSHOT_FILE, snapshotOptions, snapshotSource } from "./snapshot-source.ts";

const DEFAULT = { required: false, demo: false };
const REQUIRED = { required: true, demo: false };
const DEMO = { required: false, demo: true };

describe("snapshotSource", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "creneausaure-"));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("prend snapshot.json quand il existe", async () => {
    await writeFile(join(root, "snapshot.json"), "{}");
    expect(snapshotSource(root, DEFAULT)).toBe(join(root, "snapshot.json"));
    expect(snapshotSource(root, REQUIRED)).toBe(join(root, "snapshot.json"));
  });

  it("prend la démonstration versionnée sans snapshot.json", () => {
    expect(snapshotSource(root, DEFAULT)).toBe(join(root, DEMO_SNAPSHOT_FILE));
  });

  it("échoue sans snapshot.json quand REQUIRE_SNAPSHOT=1", () => {
    expect(() => snapshotSource(root, REQUIRED)).toThrow("REQUIRE_SNAPSHOT=1");
  });

  it("prend la démonstration avec DEMO_SNAPSHOT=1 même si snapshot.json existe", async () => {
    await writeFile(join(root, "snapshot.json"), "{}");
    expect(snapshotSource(root, DEMO)).toBe(join(root, DEMO_SNAPSHOT_FILE));
  });

  it("refuse DEMO_SNAPSHOT=1 avec REQUIRE_SNAPSHOT=1", async () => {
    await writeFile(join(root, "snapshot.json"), "{}");
    expect(() => snapshotSource(root, { required: true, demo: true })).toThrow(
      "DEMO_SNAPSHOT=1 et REQUIRE_SNAPSHOT=1 sont incompatibles",
    );
  });
});

describe("snapshotOptions", () => {
  it("n'active une option que pour la valeur 1", () => {
    expect(snapshotOptions({})).toEqual(DEFAULT);
    expect(snapshotOptions({ REQUIRE_SNAPSHOT: "0", DEMO_SNAPSHOT: "true" })).toEqual(DEFAULT);
    expect(snapshotOptions({ REQUIRE_SNAPSHOT: "1", DEMO_SNAPSHOT: "1" })).toEqual({
      required: true,
      demo: true,
    });
  });
});
