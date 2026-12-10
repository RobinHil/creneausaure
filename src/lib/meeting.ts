// Lien de visioconférence d'un cours en distanciel (URL du flux, docs/ZEUS-ICS.md, Distanciel).

/** Domaines de Teams et de Microsoft, sous-domaines compris. */
const MEETING_DOMAINS = ["microsoft.com", "teams.live.com", "cloud.microsoft"] as const;

/**
 * URL cliquable d'un lien de réunion: seulement en https et sur un domaine Teams ou
 * Microsoft, sans identifiants; null pour tout le reste (javascript:, http:, autre site).
 */
export function meetingLink(url: string): string | null {
  // new URL plutôt que URL.canParse, absent avant Safari 17 (D020 vise Safari 16.4).
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
  const host = parsed.hostname;
  const trusted = MEETING_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  return trusted ? parsed.href : null;
}
