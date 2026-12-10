"use client";

import { useState, useSyncExternalStore } from "react";
import { usePrivacy } from "@/lib/privacy-context";

// iOS : l'accès au capteur de mouvement se demande depuis un toucher.
type DeviceMotionIOS = typeof DeviceMotionEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

// Téléphone ou tablette avec capteur de mouvement ; sinon l'option est masquée.
const avecCapteur = () => typeof DeviceMotionEvent !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

// Option « secouer pour masquer » (#45), propre à cet appareil.
export function OptionSecousse() {
  const { secousse, setSecousse } = usePrivacy();
  const dispo = useSyncExternalStore(() => () => {}, avecCapteur, () => false);
  const [message, setMessage] = useState<string | null>(null);

  if (!dispo) return null;

  async function basculer() {
    setMessage(null);
    if (secousse) return setSecousse(false);
    const demande = (DeviceMotionEvent as DeviceMotionIOS).requestPermission;
    if (demande) {
      const reponse = await demande().catch(() => "denied" as const);
      if (reponse !== "granted") {
        return setMessage("Accès au capteur de mouvement refusé. Autorisez-le dans les réglages du navigateur pour utiliser le geste.");
      }
    }
    setSecousse(true);
  }

  return (
    <div className="space-y-2">
      <h2 className="text-sm font-medium text-muted-foreground">Sur cet appareil</h2>
      <label className="flex max-w-sm items-start gap-3 text-sm">
        <input type="checkbox" checked={secousse} onChange={basculer} className="mt-1" />
        <span>
          Secouer pour masquer les montants
          <span className="block text-xs text-muted-foreground">
            Trois secousses rapides cachent tous les montants. Pour les réafficher, utilisez le bouton.
          </span>
        </span>
      </label>
      {message && <p className="text-sm text-negatif">{message}</p>}
    </div>
  );
}
