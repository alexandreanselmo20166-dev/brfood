/** Inscreve este aparelho nos avisos que chegam com o painel fechado. */
export async function enablePush(slug: string): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || (await Notification.requestPermission()) !== "granted") return false;
  await navigator.serviceWorker.register(`/sw.js?loja=${encodeURIComponent(slug)}`);
  const worker = await navigator.serviceWorker.ready;
  const { key } = (await (await fetch(`/painel/${slug}/push`)).json()) as { key: string | null };
  if (!key) return false;
  const bytes = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const subscription = (await worker.pushManager.getSubscription()) ?? (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }));
  return save(slug, subscription.endpoint, "ligar");
}

export async function disablePush(slug: string) {
  const worker = await navigator.serviceWorker?.getRegistration();
  const subscription = await worker?.pushManager?.getSubscription();
  if (subscription) await save(slug, subscription.endpoint, "desligar");
}

async function save(slug: string, endpoint: string, intent: "ligar" | "desligar") {
  return (await fetch(`/painel/${slug}/push`, { method: "POST", body: new URLSearchParams({ intent, endpoint }) })).ok;
}
