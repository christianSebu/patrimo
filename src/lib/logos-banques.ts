// Logo d'une banque saisie à la main (compte manuel), retrouvé par son nom
// dans la liste des banques Enable Banking déjà en base. Aucun appel extérieur.
const cle = (nom: string) => nom.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Banques renommées que la liste Enable Banking connaît encore sous leur ancien nom.
const ANCIENS_NOMS: Record<string, string> = { boursobank: "boursoramabanque" };

export function logoPour(nom: string, connues: { name: string; logoUrl: string | null }[]): string | null {
  const avecLogo = connues.filter((b) => b.logoUrl);
  const chercher = (c: string) =>
    c.length < 4 ? null : (avecLogo.find((b) => cle(b.name) === c) ?? avecLogo.find((b) => cle(b.name).startsWith(c)))?.logoUrl ?? null;
  const c = cle(nom);
  return chercher(c) ?? (ANCIENS_NOMS[c] ? chercher(ANCIENS_NOMS[c]) : null);
}
