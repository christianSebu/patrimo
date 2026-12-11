import Link from "next/link";
import { redirect } from "next/navigation";
import { resendConfigure } from "@/lib/email";
import { CarteConnexion } from "./carte";
import { FormulaireConnexion } from "./formulaire";
import { BoutonCle } from "./bouton-cle";
import { siteWebAuthn } from "@/lib/cles-acces";
import { installationOuverte } from "@/lib/data/installation";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; reinitialise?: string; installe?: string }>;
}) {
  const { callbackUrl, error, reinitialise, installe } = await searchParams;
  // Instance neuve (aucun compte, INSTALL_TOKEN défini) : on va créer le compte.
  if (await installationOuverte()) redirect("/connexion/installation");

  return (
    <CarteConnexion sousTitre="Connexion">
      {installe && <p className="text-center text-sm text-positif">Compte créé : connectez-vous.</p>}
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
