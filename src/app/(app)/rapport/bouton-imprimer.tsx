"use client";

// L'impression du navigateur propose aussi « Enregistrer au format PDF ».
export function BoutonImprimer() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90 print:hidden"
    >
      Imprimer ou enregistrer en PDF
    </button>
  );
}
