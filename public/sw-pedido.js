/* global self, URL, URLSearchParams, fetch */
// Avisa o cliente quando o pedido dele muda, mesmo com a página fechada.
const TEXT = {
  aceito: "A loja aprovou o seu pedido",
  em_preparo: "Seu pedido está em preparo",
  pronto: "Seu pedido está pronto",
  saiu_para_entrega: "Seu pedido saiu para entrega",
  entregue: "Pedido entregue. Bom apetite!",
  recusado: "A loja não pôde aceitar o seu pedido",
  cancelado: "Seu pedido foi cancelado",
};

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    const subscription = await self.registration.pushManager.getSubscription();
    const order = await fetch("/aviso-pedido", { method: "POST", body: new URLSearchParams({ intent: "ler", endpoint: subscription?.endpoint ?? "" }) })
      .then((r) => r.json()).catch(() => null);
    await self.registration.showNotification((order && TEXT[order.status]) || "Seu pedido mudou", {
      body: order ? `Pedido nº ${order.number}${order.reason ? `. Motivo: ${order.reason}` : ""}` : "Toque para ver.",
      tag: "meu-pedido",
      renotify: true,
      vibrate: [300, 100, 300],
      icon: "/favicon.svg",
      data: { url: order ? `/loja/${order.slug}/pedido/${order.chave}` : "/" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((windows) => {
      const open = windows.find((w) => w.url === url);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
