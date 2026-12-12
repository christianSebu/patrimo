import { test } from "node:test";
import assert from "node:assert/strict";
import { classeDe, convertirPositions, detecterReglagesPositions, planImport, type PositionExistante } from "./positions";

// Export de portefeuille type courtier : préambule, en-tête, lignes, total.
const EXPORT = [
  "Portefeuille PEA;;;;;",
  "Arrêté au 10/12/2026;;;;;",
  "Libellé;Code ISIN;Quantité;Cours;PRU;Valorisation",
  "Amundi MSCI World;FR0010756098;70;548,62;412,30;38 403,40",
  "TotalEnergies;FR0000120271;80;55,84;;4 467,20",
  "Fonds euros Suravenir;;;;;21 500,00",
  "Ligne cassée;;abc;;;",
  "Total;;;;;64 370,60",
].join("\n");

test("détection : en-tête après le préambule, colonnes reconnues par leur nom", () => {
  const { reglages, entetes } = detecterReglagesPositions(EXPORT);
  assert.equal(reglages.separateur, ";");
  assert.equal(reglages.lignesIgnorees, 2);
  assert.equal(entetes[0], "Libellé");
  assert.deepEqual(
    { lib: reglages.colLibelle, isin: reglages.colIsin, q: reglages.colQuantite, cours: reglages.colCours, pru: reglages.colPru, val: reglages.colValeur },
    { lib: 0, isin: 1, q: 2, cours: 3, pru: 4, val: 5 }
  );
});

test("lecture : valeur lue, ou quantité × cours à défaut ; total ignoré ; ligne illisible signalée", () => {
  const { reglages } = detecterReglagesPositions(EXPORT);
  const { positions, illisibles } = convertirPositions(EXPORT, reglages);
  assert.deepEqual(
    positions.map((p) => [p.libelle, p.isin, p.quantite, p.cours, p.pru, p.valeur]),
    [
      ["Amundi MSCI World", "FR0010756098", 70, 548.62, 412.3, 38403.4],
      ["TotalEnergies", "FR0000120271", 80, 55.84, null, 4467.2],
      ["Fonds euros Suravenir", null, null, null, null, 21500],
    ]
  );
  assert.deepEqual(illisibles, [{ ligne: 7, raison: "ni cours ni valeur lisibles" }]);
});

test("classe d'actifs déduite du libellé, AUTRE par défaut", () => {
  assert.equal(classeDe("Fonds euros Suravenir"), "FONDS_EURO");
  assert.equal(classeDe("SCPI Transitions Europe"), "IMMOBILIER");
  assert.equal(classeDe("Amundi MSCI World"), "ACTIONS");
  assert.equal(classeDe("Carmignac Sécurité obligataire"), "OBLIGATIONS");
  assert.equal(classeDe("Support inconnu"), "AUTRE");
});

const existantes: PositionExistante[] = [
  { id: "h1", isin: "FR0010756098", label: "Amundi MSCI World", quantity: 60, unitValue: 500, averageCost: 400, totalValue: 30000 },
  { id: "h2", isin: null, label: "Fonds euros  SURAVENIR", quantity: null, unitValue: null, averageCost: null, totalValue: 20000 },
  { id: "h3", isin: "FR0000121014", label: "LVMH", quantity: 10, unitValue: 600, averageCost: 702, totalValue: 6000 },
];

test("rapprochement : ISIN, sinon libellé normalisé ; PRU saisi gardé si le fichier n'en donne pas ; absentes non retirées par défaut", () => {
  const { reglages } = detecterReglagesPositions(EXPORT);
  const { positions } = convertirPositions(EXPORT, reglages);
  const plan = planImport(existantes, positions, { retirerAbsentes: false });
  assert.deepEqual(plan.maj.map((m) => [m.id, m.data.quantity, m.data.averageCost, m.data.totalValue]), [
    ["h1", 70, 412.3, 38403.4],
    ["h2", null, null, 21500],
  ]);
  assert.deepEqual(plan.creer.map((c) => [c.label, c.isin, c.averageCost]), [["TotalEnergies", "FR0000120271", null]]);
  assert.deepEqual(plan.retirer, []);
});

test("réimport du même fichier : aucune création ; retrait des absentes seulement si demandé", () => {
  const { reglages } = detecterReglagesPositions(EXPORT);
  const { positions } = convertirPositions(EXPORT, reglages);
  const apres: PositionExistante[] = [
    ...existantes.slice(0, 2),
    { id: "h4", isin: "FR0000120271", label: "TotalEnergies", quantity: 80, unitValue: 55.84, averageCost: null, totalValue: 4467.2 },
    existantes[2],
  ];
  assert.equal(planImport(apres, positions, { retirerAbsentes: false }).creer.length, 0);
  const avecRetrait = planImport(apres, positions, { retirerAbsentes: true });
  assert.deepEqual(avecRetrait.retirer, ["h3"]);
});

test("PRU du fichier remplace le PRU saisi quand il est fourni", () => {
  const plan = planImport(existantes, [{ libelle: "LVMH", isin: "FR0000121014", quantite: 10, cours: 612.4, pru: 650, valeur: 6124, date: null }], { retirerAbsentes: false });
  assert.equal(plan.maj[0].data.averageCost, 650);
});

test("valorisation du fichier gardée quand elle est donnée (ligne en devise) ; quantité × cours seulement à défaut", () => {
  const csv = ["Libellé;Code ISIN;Quantité;Cours;Valorisation", "Apple;US0378331005;10;190,00;1 754,00", "Air Liquide;FR0000120073;5;170,00;"].join("\n");
  const { reglages } = detecterReglagesPositions(csv);
  const { positions } = convertirPositions(csv, reglages);
  assert.deepEqual(positions.map((p) => p.valeur), [1754, 850]);
});
