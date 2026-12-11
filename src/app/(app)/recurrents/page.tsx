import { redirect } from "next/navigation";

// Ancienne page, devenue l'onglet « Récurrents » du Budget : les favoris restent valables.
export default async function RecurrentsPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const { vue } = await searchParams;
  redirect(`/budget?onglet=recurrents${vue ? `&vue=${encodeURIComponent(vue)}` : ""}`);
}
