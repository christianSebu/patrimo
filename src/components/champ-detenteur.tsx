import type { OwnerType } from "@/generated/prisma/enums";
import { estSociete, libelleDetenteur, trierDetenteurs } from "@/lib/societes";

type Detenteur = { id: string; name: string; type: OwnerType };

// Choix du détenteur dans les formulaires : Personnel, puis les sociétés
// regroupées sous « Professionnel ».
export function ChampDetenteur({ detenteurs, defaut, name = "ownerId" }: { detenteurs: Detenteur[]; defaut?: string; name?: string }) {
  const tries = trierDetenteurs(detenteurs);
  const perso = tries.filter((d) => !estSociete(d.type));
  const societes = tries.filter((d) => estSociete(d.type));
  return (
    <select
      name={name}
      required
      defaultValue={defaut}
      aria-label="Détenteur"
      className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
    >
      {perso.map((d) => (
        <option key={d.id} value={d.id}>
          {libelleDetenteur(d)}
        </option>
      ))}
      {societes.length > 0 && (
        <optgroup label="Professionnel">
          {societes.map((d) => (
            <option key={d.id} value={d.id}>
              {libelleDetenteur(d)}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}
