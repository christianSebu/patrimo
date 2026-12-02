"use client";

import { useFormStatus } from "react-dom";

// Bouton de formulaire qui se désactive pendant l'action serveur : retour
// visuel (synchro bancaire de plusieurs secondes) et pas de double envoi.
export function BoutonEnvoi({
  children,
  enCours = "…",
  className,
  title,
}: {
  children: React.ReactNode;
  enCours?: React.ReactNode;
  className?: string;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} title={title} className={`${className ?? ""} disabled:cursor-wait disabled:opacity-60`}>
      {pending ? enCours : children}
    </button>
  );
}
