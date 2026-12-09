import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEMO_SNAPSHOT_FILE, snapshotSource } from "./snapshot-source.ts";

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
    expect(snapshotSource(root, false)).toBe(join(root, "snapshot.json"));
    expect(snapshotSource(root, true)).toBe(join(root, "snapshot.json"));
  });

  it("prend la démonstration versionnée sans snapshot.json", () => {
    expect(snapshotSource(root, false)).toBe(join(root, DEMO_SNAPSHOT_FILE));
  });

  it("échoue sans snapshot.json quand REQUIRE_SNAPSHOT=1", () => {
    expect(() => snapshotSource(root, true)).toThrow("REQUIRE_SNAPSHOT=1");
  });
});
