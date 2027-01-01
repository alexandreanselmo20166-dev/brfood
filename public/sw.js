/* global self, URL */
// Só serve para mostrar a notificação de pedido novo e abrir a tela de pedidos ao tocar nela.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/painel", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (windows) => {
      const open = windows.find((w) => w.url === url) ?? windows[0];
      if (!open) return self.clients.openWindow(url);
      if (open.url !== url) await open.navigate(url).catch(() => {});
      return open.focus();
    }),
  );
});
