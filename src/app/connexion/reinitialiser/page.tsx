import { CarteConnexion } from "../carte";
import { FormulaireNouveauMotDePasse } from "../reinitialisation-formulaires";

export default async function ReinitialiserPage({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  return (
    <CarteConnexion sousTitre="Nouveau mot de passe">
      {jeton ? <FormulaireNouveauMotDePasse jeton={jeton} /> : <p className="text-sm text-negatif">Lien incomplet : refaites une demande.</p>}
    </CarteConnexion>
  );
}
