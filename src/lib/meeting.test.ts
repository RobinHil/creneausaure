import { describe, expect, it } from "vitest";
import { meetingLink } from "./meeting.ts";

describe("meetingLink", () => {
  it("garde un lien https de Teams ou de Microsoft", () => {
    for (const url of [
      "https://teams.microsoft.com/meet/0000000000000?p=Anonyme",
      "https://teams.microsoft.com/l/meetup-join/19%3ameeting",
      "https://teams.live.com/meet/000",
      "https://teams.cloud.microsoft/meet/000",
      "https://microsoft.com/",
    ]) {
      expect(meetingLink(url)).toBe(new URL(url).href);
    }
  });

  it("refuse tout autre schéma, domaine ou une URL invalide", () => {
    for (const url of [
      "",
      "pas une url",
      "http://teams.microsoft.com/meet/000",
      "javascript:alert(1)//teams.microsoft.com",
      "data:text/html,teams.microsoft.com",
      "https://teams.microsoft.com.evil.test/meet/000",
      "https://evilmicrosoft.com/meet/000",
      "https://teams.microsoft.com@evil.test/meet/000",
      "https://user:pass@teams.microsoft.com/meet/000",
      "https://example.test/?u=https://teams.microsoft.com",
    ]) {
      expect(meetingLink(url)).toBeNull();
    }
  });
});
