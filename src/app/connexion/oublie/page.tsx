import { notFound } from "next/navigation";
import { resendConfigure } from "@/lib/email";
import { CarteConnexion } from "../carte";
import { FormulaireOubli } from "../reinitialisation-formulaires";

export default function MotDePasseOubliePage() {
  if (!resendConfigure()) notFound(); // sans Resend : npm run creer-compte (README)
  return (
    <CarteConnexion sousTitre="Mot de passe oublié">
      <FormulaireOubli />
    </CarteConnexion>
  );
}
