import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import App from "./App.tsx";

describe("App", () => {
  it("affiche le nom et les colonnes cyber puis dev", () => {
    const html = renderToString(<App />);
    expect(html).toContain("Créneausaure");
    expect(html.indexOf("Cyber")).toBeLessThan(html.indexOf("Dev"));
  });
});
