declare module "virtual:snapshot" {
  import type { Snapshot } from "./lib/snapshot.ts";

  const snapshot: Snapshot;
  export default snapshot;
}
