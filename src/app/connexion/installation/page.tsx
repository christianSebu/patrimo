import { notFound } from "next/navigation";
import { CarteConnexion } from "../carte";
import { FormulaireInstallation } from "./formulaire";
import { installationOuverte } from "@/lib/data/installation";

export const dynamic = "force-dynamic";

// Premier lancement (#43) : introuvable dès qu'un compte existe ou sans INSTALL_TOKEN.
export default async function InstallationPage() {
  if (!(await installationOuverte())) notFound();
  return (
    <CarteConnexion sousTitre="Installation">
      <FormulaireInstallation emailAutorise={process.env.AUTH_ALLOWED_EMAIL ?? ""} />
    </CarteConnexion>
  );
}
