export type ObsAuthChallenge = { salt: string; challenge: string };

const sha256Base64 = async (text: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
};

/** obs-websocket v5: base64(sha256(base64(sha256(password + salt)) + challenge)). */
export const obsAuthentication = async (
  password: string,
  { salt, challenge }: ObsAuthChallenge,
) => sha256Base64(`${await sha256Base64(password + salt)}${challenge}`);
