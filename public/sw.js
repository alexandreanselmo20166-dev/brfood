/* global self, URL */
// Mostra o aviso de pedido novo, mesmo com o painel fechado, e abre os pedidos ao tocar nele.
const slug = new URL(self.location.href).searchParams.get("loja");
const orders = slug ? `/painel/${encodeURIComponent(slug)}/pedidos` : "/painel";

self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Saiu um pedido novo!", {
      body: "Toque para ver e aceitar.",
      tag: "pedido",
      renotify: true,
      // Fica na tela até alguém tocar ou fechar.
      requireInteraction: true,
      vibrate: [400, 150, 400, 150, 400],
      icon: "/favicon.svg",
      data: { url: orders },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? orders, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (windows) => {
      const open = windows.find((w) => w.url === url) ?? windows[0];
      if (!open) return self.clients.openWindow(url);
      if (open.url !== url) await open.navigate(url).catch(() => {});
      return open.focus();
    }),
  );
});
