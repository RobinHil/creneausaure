// Secrets factices des e2e: jamais STATICRYPT_PASSWORD ni STATICRYPT_SALT de
// l'environnement, pour que les tests ne touchent pas aux vrais secrets.
export const TEST_ENV = {
  STATICRYPT_PASSWORD: "mot de passe factice des e2e",
  STATICRYPT_SALT: "e2e0000000000000000000000000e2e0",
};

/** Copie en clair de dist/index.html, faite avant le chiffrement (global-setup.ts). */
export const PLAIN_PAGE_ENV = "E2E_PLAIN_PAGE";
