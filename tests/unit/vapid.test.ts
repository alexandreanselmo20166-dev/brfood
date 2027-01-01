import { describe, expect, it } from "vitest";
import { authorization, newKeys } from "../../supabase/functions/avisar-pedido/vapid";

const bytes = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

describe("assinatura do aviso push", () => {
  it("assina para o serviço do aparelho e a chave pública confere", async () => {
    const { publicKey, privateJwk } = await newKeys();
    const header = await authorization("https://fcm.googleapis.com/fcm/send/abc", publicKey, privateJwk, "https://loja.test");
    const [, token = "", k] = /^vapid t=(.+), k=(.+)$/.exec(header) ?? [];
    expect(k).toBe(publicKey);
    const [head = "", claims = "", signature = ""] = token.split(".");
    expect(JSON.parse(new TextDecoder().decode(bytes(claims)))).toMatchObject({ aud: "https://fcm.googleapis.com", sub: "https://loja.test" });
    const key = await crypto.subtle.importKey("raw", bytes(publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, bytes(signature), new TextEncoder().encode(`${head}.${claims}`))).toBe(true);
  });
});
