const inputClass =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

function triStateDefault(value: boolean | null | undefined): string {
  if (value === true) return "true";
  if (value === false) return "false";
  return "";
}

export interface EstimaFieldsDefaults {
  estimaPropertyType?: string | null;
  surface?: number | null;
  rooms?: number | null;
  floor?: number | null;
  hasElevator?: boolean | null;
  hasOutdoor?: boolean | null;
  hasParking?: boolean | null;
  estimaCondition?: string | null;
  dpeClass?: string | null;
}

// Caractéristiques du bien nécessaires à la valorisation automatique via
// Estima (service externe). Partagé entre le formulaire de création et
// celui de modification — noms de champs alignés sur estimaFieldsFromForm()
// dans ../actions.ts.
export function EstimaFields({ defaultValues }: { defaultValues?: EstimaFieldsDefaults }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="space-y-1">
        <label className="text-sm font-medium">Type de bien</label>
        <select name="estimaPropertyType" defaultValue={defaultValues?.estimaPropertyType ?? ""} className={inputClass}>
          <option value="">—</option>
          <option value="APPARTEMENT">Appartement</option>
          <option value="MAISON">Maison</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Surface (m²)</label>
        <input
          name="surface"
          type="text"
          inputMode="decimal"
          defaultValue={defaultValues?.surface ?? ""}
          className={inputClass}
        />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Pièces</label>
        <input
          name="rooms"
          type="number"
          min={1}
          defaultValue={defaultValues?.rooms ?? ""}
          className={inputClass}
        />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Étage</label>
        <input
          name="floor"
          type="number"
          min={0}
          defaultValue={defaultValues?.floor ?? ""}
          className={inputClass}
        />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Ascenseur</label>
        <select name="hasElevator" defaultValue={triStateDefault(defaultValues?.hasElevator)} className={inputClass}>
          <option value="">Non renseigné</option>
          <option value="true">Oui</option>
          <option value="false">Non</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Extérieur (balcon/terrasse/jardin)</label>
        <select name="hasOutdoor" defaultValue={triStateDefault(defaultValues?.hasOutdoor)} className={inputClass}>
          <option value="">Non renseigné</option>
          <option value="true">Oui</option>
          <option value="false">Non</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">Parking / box</label>
        <select name="hasParking" defaultValue={triStateDefault(defaultValues?.hasParking)} className={inputClass}>
          <option value="">Non renseigné</option>
          <option value="true">Oui</option>
          <option value="false">Non</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">État</label>
        <select name="estimaCondition" defaultValue={defaultValues?.estimaCondition ?? ""} className={inputClass}>
          <option value="">—</option>
          <option value="NEUF">Neuf</option>
          <option value="BON_ETAT">Bon état</option>
          <option value="A_RENOVER">À rénover</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-medium">DPE</label>
        <input
          name="dpeClass"
          maxLength={1}
          placeholder="A-G"
          defaultValue={defaultValues?.dpeClass ?? ""}
          className={inputClass}
        />
      </div>
    </div>
  );
}
