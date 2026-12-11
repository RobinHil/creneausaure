// Déconnexion: oublie le mot de passe mémorisé par "Se souvenir de moi" et rouvre l'écran de mot de passe.

/**
 * Clés de localStorage où le gabarit StaticCrypt mémorise le mot de passe haché et son
 * expiration: celles du gabarit par défaut, gardées par D013 (scripts/password-template.html).
 */
export const REMEMBER_KEYS = ["staticrypt_passphrase", "staticrypt_expiration"] as const;

/**
 * Efface le mot de passe mémorisé, et lui seul (vue et thème restent), puis recharge la page.
 * La page déchiffrée a remplacé le gabarit par `document.write`: seul un rechargement rend
 * l'écran de mot de passe. L'URL perd sa requête et son fragment, où StaticCrypt lirait
 * sinon un mot de passe (`staticrypt_pwd`) pour rouvrir la page aussitôt; `replace` retire
 * la page déchiffrée de l'historique.
 */
export function logout(
  storage?: Pick<Storage, "removeItem">,
  location: Pick<Location, "pathname" | "replace"> = window.location,
): void {
  try {
    // Lu ici: un stockage refusé lève dès l'accès à window.localStorage.
    const target = storage ?? window.localStorage;
    for (const key of REMEMBER_KEYS) target.removeItem(key);
  } catch {
    // Stockage refusé: rien n'a pu être mémorisé, le mot de passe sera redemandé.
  }
  location.replace(location.pathname);
}
