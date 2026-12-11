import { Selecteur } from "@/components/mise-en-page";

// Le rapport annuel est le deuxième onglet du tableau de bord (pages distinctes, même entrée de menu).
export function OngletsTableauDeBord({ actif, vue }: { actif: "tableau" | "rapport"; vue: string }) {
  return (
    <div className="print:hidden">
      <Selecteur
        label="Sections du tableau de bord"
        options={[
          { href: `/tableau-de-bord?vue=${vue}`, label: "Tableau de bord", actif: actif === "tableau" },
          { href: `/rapport?vue=${vue}`, label: "Rapport annuel", actif: actif === "rapport" },
        ]}
      />
    </div>
  );
}
