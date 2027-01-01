// Assinatura VAPID (RFC 8292) só com a criptografia do próprio ambiente.
export const base64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const text = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));
const ALGORITHM = { name: "ECDSA", namedCurve: "P-256" };

export async function newKeys() {
  const pair = await crypto.subtle.generateKey(ALGORITHM, true, ["sign", "verify"]);
  return {
    publicKey: base64url(await crypto.subtle.exportKey("raw", pair.publicKey)),
    privateJwk: await crypto.subtle.exportKey("jwk", pair.privateKey),
  };
}

export async function authorization(endpoint: string, publicKey: string, privateJwk: JsonWebKey, subject: string) {
  const key = await crypto.subtle.importKey("jwk", privateJwk, ALGORITHM, false, ["sign"]);
  const payload = `${text({ typ: "JWT", alg: "ES256" })}.${text({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(payload));
  return `vapid t=${payload}.${base64url(signature)}, k=${publicKey}`;
}
