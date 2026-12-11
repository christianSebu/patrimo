import { lireVue } from "@/lib/vues";
import { getDiversification, getRepartitionPlacements } from "@/lib/data/diversification";
import { VueDiversification } from "./vue";

export default async function DiversificationPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const vue = lireVue((await searchParams).vue, "CONSOLIDE");
  const [{ analyse, seuils }, placements] = await Promise.all([getDiversification(vue), getRepartitionPlacements(vue)]);
  return <VueDiversification a={analyse} seuils={seuils} vue={vue} placements={placements} />;
}
