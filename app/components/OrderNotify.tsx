import { useEffect, useState } from "react";

/** Liga o aviso no celular do cliente, que chega mesmo com a página fechada. */
export function OrderNotify({ slug, chave }: { slug: string; chave: string }) {
  const [state, setState] = useState<"hidden" | "off" | "busy" | "on" | "error">("hidden");
  useEffect(() => {
    if ("serviceWorker" in navigator && "PushManager" in window) setState("off");
  }, []);

  async function enable() {
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("error");
      const registration = await navigator.serviceWorker.register("/sw-pedido.js", { scope: "/loja/" });
      const worker = registration.active ?? registration.waiting ?? registration.installing;
      if (worker && worker.state !== "activated") {
        await new Promise<void>((done) => worker.addEventListener("statechange", () => { if (worker.state === "activated") done(); }));
      }
      const { key } = (await (await fetch("/aviso-pedido")).json()) as { key: string | null };
      if (!key) return setState("error");
      const bytes = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
      const subscription = (await registration.pushManager.getSubscription())
        ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }));
      const saved = await fetch("/aviso-pedido", { method: "POST", body: new URLSearchParams({ intent: "seguir", loja: slug, chave, endpoint: subscription.endpoint }) });
      setState(((await saved.json()) as { ok: boolean }).ok ? "on" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "hidden") return null;
  if (state === "on") return <p className="track-note" role="status">🔔 Aviso ligado. Você será avisado quando o pedido mudar.</p>;
  return (
    <div className="notify">
      <button type="button" className="solid" disabled={state === "busy"} onClick={() => void enable()}>🔔 Avisar quando meu pedido mudar</button>
      {state === "error" && <p className="track-note" role="alert">Não foi possível ligar o aviso neste aparelho. Deixe esta tela aberta para acompanhar.</p>}
    </div>
  );
}
