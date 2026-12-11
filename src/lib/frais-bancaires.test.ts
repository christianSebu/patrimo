import { test } from "node:test";
import assert from "node:assert/strict";
import { REGLES_FRAIS_BANCAIRES } from "./frais-bancaires";

// Même comparaison que matchTransaction : expression régulière insensible à la casse, la plus prioritaire d'abord.
const categorie = (libelle: string) =>
  [...REGLES_FRAIS_BANCAIRES].sort((a, b) => b.priority - a.priority).find((r) => new RegExp(r.pattern, "i").test(libelle))?.categoryName ?? null;

test("frais bancaires reconnus et rangés par type", () => {
  assert.equal(categorie("COTISATION CARTE VISA"), "Cotisations bancaires");
  assert.equal(categorie("F COTIS EUROCOMPTE SERENITE"), "Cotisations bancaires");
  assert.equal(categorie("*FRAIS OFFRE METAL COTISATION MENSUELLE OFFRE METAL"), "Cotisations bancaires");
  assert.equal(categorie("COMMISSION D'INTERVENTION"), "Commissions bancaires");
  assert.equal(categorie("FRAIS TENUE DE COMPTE"), "Commissions bancaires");
  assert.equal(categorie("AGIOS DU TRIMESTRE"), "Agios");
  assert.equal(categorie("INTERETS DEBITEURS 3T"), "Agios");
  assert.equal(categorie("FRAIS PAIEMENT HORS ZONE EURO"), "Frais à l'étranger");
  assert.equal(categorie("COMMISSION SUR PAIEMENT ETRANGER"), "Frais à l'étranger");
});

test("ce qui n'est pas un frais bancaire n'est pas attrapé", () => {
  assert.equal(categorie("FRAIS DE PORT AMAZON"), null);
  assert.equal(categorie("COTISATION ASSOCIATION SPORTIVE"), null);
  assert.equal(categorie("CARTE 12/11 CARREFOUR"), null);
});

import { resumeFraisBancaires } from "./frais-bancaires";

test("résumé annuel : total, année précédente, par banque et par type ; remboursement déduit", () => {
  const op = (d: string, montant: number, type: string, etablissement: string) => ({ date: new Date(d + "T00:00:00Z"), montant, type, etablissement });
  const r = resumeFraisBancaires(
    [
      op("2026-01-05", -12, "Cotisations bancaires", "Banque A"),
      op("2026-02-05", -12, "Cotisations bancaires", "Banque A"),
      op("2026-03-10", -8, "Commissions bancaires", "Banque B"),
      op("2026-03-12", 8, "Commissions bancaires", "Banque B"), // remboursée par la banque
      op("2026-07-01", -3.5, "Frais à l'étranger", "Banque A"),
      op("2025-06-01", -20, "Agios", "Banque B"),
      op("2024-06-01", -99, "Agios", "Banque B"), // hors des deux années
    ],
    2026
  );
  assert.equal(r.total, 27.5);
  assert.equal(r.precedent, 20);
  assert.deepEqual(r.parEtablissement, [{ nom: "Banque A", valeur: 27.5 }]);
  assert.deepEqual(r.parType, [{ nom: "Cotisations bancaires", valeur: 24 }, { nom: "Frais à l'étranger", valeur: 3.5 }]);
});

test("résumé annuel : aucune opération → zéro partout", () => {
  assert.deepEqual(resumeFraisBancaires([], 2026), { total: 0, precedent: 0, parEtablissement: [], parType: [] });
});
