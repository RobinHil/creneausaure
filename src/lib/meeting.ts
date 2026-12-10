// Lien de visioconférence d'un cours en distanciel (URL du flux, docs/ZEUS-ICS.md, Distanciel).

/** Domaines de Teams et de Microsoft, sous-domaines compris. */
const MEETING_DOMAINS = ["microsoft.com", "teams.live.com", "cloud.microsoft"] as const;

/**
 * URL cliquable d'un lien de réunion: seulement en https et sur un domaine Teams ou
 * Microsoft, sans identifiants; null pour tout le reste (javascript:, http:, autre site).
 */
export function meetingLink(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
  const host = parsed.hostname;
  const trusted = MEETING_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
  return trusted ? parsed.href : null;
}
