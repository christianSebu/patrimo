import { Amount } from "@/components/amount";

// Ce qui revient vraiment au propriétaire d'un actif financé à crédit :
// sa valeur moins le reste dû des crédits qui lui sont liés. Rien affiché
// sans crédit lié (la valeur nette serait la valeur elle-même).
export function ValeurNette({ valeur, restesDus }: { valeur: number; restesDus: number[] }) {
  if (restesDus.length === 0) return null;
  const resteDu = restesDus.reduce((s, r) => s + r, 0);
  const nette = valeur - resteDu;
  return (
    <div className="mt-3 border-t border-border pt-3">
      <div className="text-xs text-muted-foreground">Valeur nette</div>
      <div className={`text-xl font-semibold tabular-nums ${nette < 0 ? "text-negatif" : "text-positif"}`}>
        <Amount value={nette} />
      </div>
      <div className="text-xs text-muted-foreground">
        après <Amount value={resteDu} /> de crédit restant dû
        {nette < 0 && " : la revente ne suffirait pas à solder le crédit"}
      </div>
    </div>
  );
}
