"use client";

import { useEffect, useState } from "react";
import { abonnerAppareil, desabonnerAppareil, envoyerAlerteTest } from "./alertes-actions";

type Etat = "chargement" | "non-supporte" | "refuse" | "inactif" | "actif" | "sans-cle";

// Clé publique VAPID en base64url → octets, la forme attendue par le navigateur.
function versOctets(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const brut = atob(base64);
  const octets = new Uint8Array(new ArrayBuffer(brut.length));
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return octets;
}

// Abonnement de CET appareil aux alertes (issue #36) : chaque téléphone ou
// navigateur s'abonne séparément.
export function AlertesAppareil({ clePublique }: { clePublique: string | null }) {
  const [etat, setEtat] = useState<Etat>("chargement");
  const [message, setMessage] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    (async () => {
      if (!clePublique) return setEtat("sans-cle");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return setEtat("non-supporte");
      }
      const enregistrement = await navigator.serviceWorker.register("/sw.js");
      const abonnement = await enregistrement.pushManager.getSubscription();
      setEtat(abonnement ? "actif" : Notification.permission === "denied" ? "refuse" : "inactif");
    })().catch(() => setEtat("non-supporte"));
  }, [clePublique]);

  async function activer() {
    setOccupe(true);
    setMessage(null);
    try {
      if ((await Notification.requestPermission()) !== "granted") return setEtat("refuse");
      const enregistrement = await navigator.serviceWorker.ready;
      const abonnement = await enregistrement.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: versOctets(clePublique!),
      });
      await abonnerAppareil(abonnement.toJSON());
      setEtat("actif");
    } catch (error) {
      setMessage(`Activation impossible : ${error instanceof Error ? error.message : "erreur inconnue"}.`);
    } finally {
      setOccupe(false);
    }
  }

  async function desactiver() {
    setOccupe(true);
    setMessage(null);
    try {
      const abonnement = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (abonnement) {
        await desabonnerAppareil(abonnement.endpoint);
        await abonnement.unsubscribe();
      }
      setEtat("inactif");
    } finally {
      setOccupe(false);
    }
  }

  async function tester() {
    setOccupe(true);
    try {
      const envois = await envoyerAlerteTest();
      setMessage(envois > 0 ? "Notification d'essai envoyée." : "Aucun appareil n'a pu la recevoir.");
    } finally {
      setOccupe(false);
    }
  }

  const bouton = "rounded-full border border-input px-4 py-1.5 text-sm transition-colors hover:bg-muted disabled:opacity-50";

  return (
    <div className="space-y-2">
      {etat === "chargement" && <p className="text-sm text-muted-foreground">Vérification de cet appareil…</p>}
      {etat === "sans-cle" && (
        <p className="text-sm text-alerte">Les clés de notification ne sont pas configurées sur le serveur.</p>
      )}
      {etat === "non-supporte" && (
        <p className="text-sm text-muted-foreground">
          Ce navigateur ne reçoit pas les notifications. Sur iPhone, installe d&apos;abord Patrimo sur l&apos;écran
          d&apos;accueil (Partager, puis « Sur l&apos;écran d&apos;accueil »), puis ouvre cette page depuis l&apos;icône.
        </p>
      )}
      {etat === "refuse" && (
        <p className="text-sm text-alerte">
          Les notifications sont bloquées pour Patrimo. Autorise-les dans les réglages du navigateur, puis recharge la page.
        </p>
      )}
      {etat === "inactif" && (
        <button type="button" onClick={activer} disabled={occupe} className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50">
          Activer les alertes sur cet appareil
        </button>
      )}
      {etat === "actif" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-positif">Alertes actives sur cet appareil.</span>
          <button type="button" onClick={tester} disabled={occupe} className={bouton}>
            Envoyer une notification d&apos;essai
          </button>
          <button type="button" onClick={desactiver} disabled={occupe} className={bouton}>
            Désactiver
          </button>
        </div>
      )}
      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </div>
  );
}
