const TOKEN_BYTES = 32;

/** 32 random bytes as unpadded base64url: 43 characters. */
export const generateOverlayToken = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};
