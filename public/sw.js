// Service worker de Patrimo : affiche les alertes reçues par Web Push
// (issue #36) et ouvre la bonne page au toucher de la notification.
// Aucune mise en cache : l'application reste toujours en ligne.

self.addEventListener("push", (event) => {
  let donnees = {};
  try {
    donnees = event.data ? event.data.json() : {};
  } catch {
    donnees = { corps: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(donnees.titre || "Patrimo", {
      body: donnees.corps || "",
      icon: "/api/icon/192",
      data: { url: donnees.url || "/tableau-de-bord" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/tableau-de-bord", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((fenetres) => {
      const ouverte = fenetres.find((f) => f.url.startsWith(self.location.origin));
      if (ouverte) return ouverte.navigate(url).then((f) => (f || ouverte).focus());
      return self.clients.openWindow(url);
    })
  );
});
