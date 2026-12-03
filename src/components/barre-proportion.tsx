"use client";

import { usePrivacy } from "@/lib/privacy-context";

// Barre « personnel / professionnel » du tableau de bord (#40). Masquée en
// mode confidentialité, comme le camembert : la proportion trahirait les
// ordres de grandeur.
export function BarreProportion({ gauche, droite }: { gauche: number; droite: number }) {
  const { hidden } = usePrivacy();
  const a = Math.max(gauche, 0);
  const b = Math.max(droite, 0);
  if (hidden || a + b === 0) return null;
  return (
    <div className="my-3 flex h-2 gap-1 overflow-hidden rounded-full" aria-hidden>
      {a > 0 && <div className="rounded-full bg-primary" style={{ flexGrow: a }} />}
      {b > 0 && <div className="rounded-full bg-muted-foreground/45" style={{ flexGrow: b }} />}
    </div>
  );
}
