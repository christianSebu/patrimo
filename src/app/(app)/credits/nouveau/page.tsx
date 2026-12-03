import { listOwners } from "@/lib/data/accounts";
import { listProperties } from "@/lib/data/properties";
import { listOtherAssets } from "@/lib/data/other-assets";
import { createLoanAction } from "../actions";
import { LoanFields } from "../loan-fields";
import { EnTete } from "@/components/mise-en-page";

export default async function NouveauCreditPage() {
  const [owners, properties, otherAssets] = await Promise.all([listOwners(), listProperties(), listOtherAssets()]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-lg space-y-6">
      <EnTete etiquette="Passif" titre="Nouveau crédit" />
      <form action={createLoanAction} className="space-y-4">
        <LoanFields
          owners={owners}
          properties={properties}
          otherAssets={otherAssets}
          defaults={{ startDate: today, firstPaymentDate: today }}
        />
        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
        >
          Créer le crédit
        </button>
      </form>
    </div>
  );
}
