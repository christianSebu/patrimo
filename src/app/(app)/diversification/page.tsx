import { lireVue } from "@/lib/vues";
import { getDiversification } from "@/lib/data/diversification";
import { VueDiversification } from "./vue";

export default async function DiversificationPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const vue = lireVue((await searchParams).vue, "CONSOLIDE");
  const { analyse, seuils } = await getDiversification(vue);
  return <VueDiversification a={analyse} seuils={seuils} vue={vue} />;
}
