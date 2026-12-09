import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ViewToggle from "./ViewToggle.tsx";

describe("ViewToggle", () => {
  it("rend Jour et Semaine dans un groupe nommé, seule la vue affichée pressée", () => {
    const html = renderToString(<ViewToggle view="week" onSelect={() => {}} />);
    expect(html).toMatch(/<div role="group" aria-label="Vue"/);
    const tags = html.match(/<button[^>]*>[^<]*/g) ?? [];
    expect(tags).toHaveLength(2);
    expect(tags[0]).toMatch(/aria-pressed="false"[^>]*bg-surface text-encre[^>]*>Jour$/);
    expect(tags[1]).toMatch(/aria-pressed="true"[^>]*bg-encre text-fond[^>]*>Semaine$/);
    for (const tag of tags) expect(tag).toContain('type="button"');
  });
});
