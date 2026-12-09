import Link from "next/link";
import { resendConfigure } from "@/lib/email";
import { CarteConnexion } from "./carte";
import { FormulaireConnexion } from "./formulaire";
import { BoutonCle } from "./bouton-cle";
import { siteWebAuthn } from "@/lib/cles-acces";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; inactivite?: string; reinitialise?: string }>;
}) {
  const { callbackUrl, error, inactivite, reinitialise } = await searchParams;

  return (
    <CarteConnexion sousTitre="Connexion">
      {inactivite && <p className="text-center text-sm text-muted-foreground">Déconnecté après 15 minutes d&apos;inactivité.</p>}
      {reinitialise && <p className="text-center text-sm text-positif">Mot de passe changé : connectez-vous.</p>}
      {siteWebAuthn() && <BoutonCle callbackUrl={callbackUrl ?? ""} />}
      <FormulaireConnexion callbackUrl={callbackUrl ?? ""} erreurInitiale={!!error} />
      {resendConfigure() && (
        <Link href="/connexion/oublie" className="block text-center text-sm text-muted-foreground hover:underline">
          Mot de passe oublié ?
        </Link>
      )}
    </CarteConnexion>
  );
}
