const ED25519_PUBLIC_KEY_BYTES = 32;
const ED25519_SIGNATURE_BYTES = 64;

/**
 * Checks the Ed25519 signature Discord puts on every interaction request.
 *
 * Pass the `X-Signature-Ed25519` and `X-Signature-Timestamp` headers and the
 * raw request body, before any JSON parsing. Uses WebCrypto only, so it runs
 * the same in Node 22 and in Cloudflare Workers.
 *
 * Returns false, never throws, for a bad signature, a malformed key or
 * signature, or a body that doesn't match.
 *
 * `publicKeyHex` must be the application's public key from the Discord
 * developer portal, never a value taken from the request. Ed25519 accepts
 * some signatures for any message under degenerate keys (all zeros, for
 * example), so the key has to come from trusted configuration.
 */
export async function verifyDiscordRequest(
  publicKeyHex: string,
  signatureHex: string,
  timestamp: string,
  rawBody: string,
): Promise<boolean> {
  const publicKey = hexToBytes(publicKeyHex, ED25519_PUBLIC_KEY_BYTES);
  const signature = hexToBytes(signatureHex, ED25519_SIGNATURE_BYTES);
  if (!publicKey || !signature) {
    return false;
  }

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      publicKey,
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const message = new TextEncoder().encode(timestamp + rawBody);
    return await crypto.subtle.verify("Ed25519", key, signature, message);
  } catch {
    return false;
  }
}

function hexToBytes(hex: string, expectedLength: number): Uint8Array<ArrayBuffer> | null {
  if (hex.length !== expectedLength * 2 || !/^[0-9a-f]*$/i.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(expectedLength);
  for (let i = 0; i < expectedLength; i++) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}
