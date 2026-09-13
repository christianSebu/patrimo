import { listOwners } from "@/lib/data/accounts";
import { listProperties } from "@/lib/data/properties";
import { createLoanAction } from "../actions";
import { LoanFields } from "../loan-fields";

export default async function NouveauCreditPage() {
  const [owners, properties] = await Promise.all([listOwners(), listProperties()]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-2xl font-semibold">Nouveau crédit</h1>
      <form action={createLoanAction} className="space-y-4">
        <LoanFields owners={owners} properties={properties} defaults={{ startDate: today, firstPaymentDate: today }} />
        <button
          type="submit"
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
        >
          Créer le crédit
        </button>
      </form>
    </div>
  );
}
