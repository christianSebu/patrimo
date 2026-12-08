# Import CSV des relevés (#37) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** importer un relevé CSV (n'importe quelle banque, en euros) sur un compte manuel, avec détection des colonnes, aperçu, déduplication et annulation.

**Architecture:** une bibliothèque pure (`src/lib/import-csv/`) lit le texte (parseur, détection, conversion en opérations) et se teste sans base ; `src/lib/data/import-releve.ts` fait l'aperçu et l'import contre la base en réutilisant `aInserer`, `matchTransaction` et `detectInternalTransfers` ; un composant client dans l'onglet Transactions orchestre fichier → réglages → aperçu → import.

**Tech Stack:** Next.js 16 (Server Actions), Prisma 7, node:test (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-08-import-csv-design.md`

## Global Constraints

- Branche `import-csv` (issue de `open-source`). Pas de push sans « deploie ».
- **Base Neon partagée dev/prod : la migration n'est appliquée qu'avec l'accord de Christian** (elle est additive ; demander au moment de l'essai réel de la tâche 5).
- Fichier ≤ 2 Mo. Comptes visés : `feedMode = MANUAL` et non crypto.
- Formats de date : `JJ/MM/AAAA`, `JJ/MM/AA`, `AAAA-MM-JJ`, `JJ.MM.AAAA`, `JJ-MM-AAAA` ; dates < 1990 ou futures = illisibles.
- Dates à minuit UTC (`Date.UTC`). Aucune nouvelle dépendance. Pas de prettier.
- Textes en français, apostrophes JSX en `&apos;`.

## Review Focus

1. Relevé avec lignes de présentation avant l'en-tête et ligne « Solde au… » en bas : en-tête trouvé, ligne finale signalée illisible — test tâche 2.
2. Fichier Windows-1252 (accents « Libellé », « Débit ») : décodé sans caractères cassés — test tâche 2.
3. Colonnes Débit en valeurs positives : importées en négatif ; ligne avec débit ET crédit remplis = illisible — test tâche 3.
4. Réimport du même fichier puis d'un relevé chevauchant : 0 puis seulement les nouvelles — test tâche 4 (`aInserer` sur le résultat de la conversion).
5. Libellé entre guillemets contenant `;` et `""` : un seul champ, guillemets restitués — test tâche 1.

---

### Task 1: Parseur CSV

**Files:** Create `src/lib/import-csv/csv.ts`, `src/lib/import-csv/csv.test.ts`

**Interfaces — Produces:**
- `decoderFichier(octets: Uint8Array): string` — UTF-8 (BOM retiré) si décodable strictement (`TextDecoder("utf-8", { fatal: true })`), sinon `windows-1252`.
- `detecterSeparateur(texte: string): ";" | "," | "\t"` — celui qui donne le même nombre de champs (≥ 3) sur le plus de lignes.
- `lireCsv(texte: string, separateur: string): string[][]` — RFC 4180 : guillemets, `""`, retours à la ligne dans un champ, `\r\n` ; champs non retouchés sauf trim.

- [ ] **Step 1: Tests**

```ts
test("guillemets : séparateur et guillemets doublés dans un champ", () => {
  assert.deepEqual(lireCsv('a;"b;c ""x""";d\n', ";"), [["a", 'b;c "x"', "d"]]);
});
test("fins de ligne Windows et ligne vide finale", () => {
  assert.deepEqual(lireCsv("a,b\r\nc,d\r\n", ","), [["a", "b"], ["c", "d"]]);
});
test("séparateur : point-virgule malgré des virgules décimales", () => {
  assert.equal(detecterSeparateur("Date;Libellé;Montant\n01/02/2026;CB;-12,50\n02/02/2026;VIR;100,00\n"), ";");
});
test("Windows-1252 : accents décodés", () => {
  assert.equal(decoderFichier(new Uint8Array([0x4c, 0x69, 0x62, 0x65, 0x6c, 0x6c, 0xe9])), "Libellé");
});
test("UTF-8 avec BOM : BOM retiré", () => {
  assert.equal(decoderFichier(new Uint8Array([0xef, 0xbb, 0xbf, 0x61])), "a");
});
```

- [ ] **Step 2:** `npm test` → FAIL (module introuvable).
- [ ] **Step 3:** Implémenter.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(import-csv): parseur CSV et décodage`.

### Task 2: Détection des réglages

**Files:** Create `src/lib/import-csv/reglages.ts`, `src/lib/import-csv/reglages.test.ts`

**Interfaces:**
- Consumes: `detecterSeparateur`, `lireCsv`.
- Produces:
  - `type FormatDate = "JJ/MM/AAAA" | "JJ/MM/AA" | "AAAA-MM-JJ" | "JJ.MM.AAAA" | "JJ-MM-AAAA"`
  - `type Reglages = { separateur: string; lignesIgnorees: number; colDate: number; colLibelle: number; montant: { mode: "signe"; col: number } | { mode: "debitCredit"; colDebit: number; colCredit: number }; colSolde: number | null; formatDate: FormatDate; inverserSigne: boolean }`
  - `detecterReglages(texte: string): { reglages: Reglages; entetes: string[] }` — en-tête = première ligne au nombre de champs majoritaire ; colonnes par en-têtes normalisés (minuscules, sans accents) : date ← `date`, `date operation`, `date comptable`, `booking date` ; libellé ← `libelle`, `description`, `label`, `operation`, `details` ; montant ← `montant`, `amount`, `montant eur` ; débit ← `debit` ; crédit ← `credit` ; solde ← `solde`, `balance` ; format de date = le premier qui lit toutes les valeurs non vides de la colonne date.
  - `lireDate(v: string, f: FormatDate): Date | null`, `lireMontant(v: string): number | null` (virgule/point, espaces et espaces insécables U+00A0/U+202F, `€`, `+`/`-` ; `""` → null).

- [ ] **Step 1: Tests**

```ts
const releve = "Banque X\nCompte 123\n\nDate;Libellé;Débit;Crédit;Solde\n03/11/2026;CARREFOUR;54,20;;1 245,80\n05/11/2026;VIR SALAIRE;;2 300,00;3 545,80\nSolde au 30/11/2026;;;;3 545,80\n";
test("relevé avec préambule : en-tête et colonnes débit/crédit trouvés", () => {
  const { reglages } = detecterReglages(releve);
  assert.equal(reglages.lignesIgnorees, 3);
  assert.deepEqual(reglages.montant, { mode: "debitCredit", colDebit: 2, colCredit: 3 });
  assert.equal(reglages.colSolde, 4);
  assert.equal(reglages.formatDate, "JJ/MM/AAAA");
});
test("montant : formats français et anglais", () => {
  assert.equal(lireMontant("1 234,56 €"), 1234.56);
  assert.equal(lireMontant("-1,234.56"), -1234.56);
  assert.equal(lireMontant("+12"), 12);
  assert.equal(lireMontant(""), null);
});
test("date ISO et date à deux chiffres", () => {
  assert.deepEqual(lireDate("2026-11-03", "AAAA-MM-JJ"), new Date(Date.UTC(2026, 10, 3)));
  assert.deepEqual(lireDate("03/11/26", "JJ/MM/AA"), new Date(Date.UTC(2026, 10, 3)));
  assert.equal(lireDate("31/02/2026", "JJ/MM/AAAA"), null);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implémenter.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(import-csv): détection des colonnes et formats`.

### Task 3: Conversion en opérations

**Files:** Create `src/lib/import-csv/operations.ts`, `src/lib/import-csv/operations.test.ts`

**Interfaces:**
- Consumes: `Reglages`, `lireCsv`, `lireDate`, `lireMontant`.
- Produces: `convertir(texte: string, r: Reglages, aujourdhui: Date): { operations: OperationLue[]; illisibles: { ligne: number; raison: string }[]; solde: { date: Date; valeur: number } | null }` avec `type OperationLue = { bookingDate: Date; amount: number; label: string }`. `ligne` = numéro dans le fichier (1 = première ligne). Débit → `-|v|`, crédit → `+|v|`, `inverserSigne` appliqué en dernier ; montant arrondi au centime ; libellé vide = illisible ; date < 1990-01-01 ou > `aujourdhui` = illisible ; `solde` = valeur de la ligne lisible la plus récente (dernière dans le fichier à date égale).

- [ ] **Step 1: Tests** (réutiliser `releve` de la tâche 2 via `detecterReglages`)

```ts
test("débit positif importé en négatif, crédit en positif, ligne de solde illisible", () => {
  const { reglages } = detecterReglages(releve);
  const r = convertir(releve, reglages, new Date(Date.UTC(2026, 11, 8)));
  assert.deepEqual(r.operations.map((o) => o.amount), [-54.2, 2300]);
  assert.deepEqual(r.illisibles.map((i) => i.ligne), [7]);
  assert.deepEqual(r.solde, { date: new Date(Date.UTC(2026, 10, 5)), valeur: 3545.8 });
});
test("débit et crédit remplis sur la même ligne : illisible", () => { /* ligne "04/11/2026;X;10;10;" → raison contient "débit et crédit" */ });
test("date future : illisible", () => { /* aujourdhui = 01/11/2026 → les deux lignes illisibles */ });
test("inverser le signe", () => { /* mode signe, inverserSigne: true → 12,50 devient -12.5 */ });
```

- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implémenter. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(import-csv): conversion des lignes en opérations`.

### Task 4: Schéma, aperçu et import

**Files:**
- Modify: `prisma/schema.prisma` ; Create: `prisma/migrations/20261208120000_import_releve/migration.sql` (généré par `npx prisma migrate diff --from-schema-datamodel <ancien> --to-schema-datamodel prisma/schema.prisma --script`, sans l'appliquer)
- Create: `src/lib/data/import-releve.ts`, `src/lib/data/import-releve.test.ts`

**Interfaces:**
- Schéma : `model ImportReleve { id String @id @default(cuid()); accountId String; account Account @relation(..., onDelete: Cascade); nomFichier String; nbOperations Int; createdAt DateTime @default(now()); transactions Transaction[]; @@index([accountId, createdAt]) }` ; `Transaction.importReleveId String?` + relation `onDelete: Cascade` ; `Account.importCsv Json?`.
- Consumes: `convertir` (tâche 3), `aInserer`, `matchTransaction`, `detectInternalTransfers`, `loadRulesOrdered` (à exporter de `transactions.ts`).
- Produces:
  - `preparerImport(ops: OperationLue[], existantes: CleTransaction[], regles): { nouvelles: (OperationLue & { categoryId: string | null })[]; dejaPresentes: number }` — pure, testée.
  - `apercuImport(accountId: string, texte: string, r: Reglages)` → `{ lues, nouvelles (30 premières avec catégorie), nbNouvelles, dejaPresentes, illisibles, solde }`.
  - `importerReleve(accountId: string, texte: string, r: Reglages, nomFichier: string)` → `{ importees: number }` — refuse un compte non `MANUAL` ou crypto ; dans une transaction Prisma : crée `ImportReleve`, insère (`externalId` null, `valueDate = bookingDate`), enregistre `Account.importCsv = r`, upsert du `BalanceSnapshot` (source `MANUAL`) si `solde`, et `currentBalance` si c'est la date la plus récente ; puis `detectInternalTransfers()`.
  - `annulerImport(importId: string)` → supprime l'`ImportReleve` (cascade sur ses opérations).

- [ ] **Step 1: Tests de `preparerImport`**

```ts
test("réimport du même relevé : rien de nouveau", () => {
  const ops = [op("2026-11-03", -54.2, "CARREFOUR"), op("2026-11-05", 2300, "VIR SALAIRE")];
  assert.equal(preparerImport(ops, ops, []).nouvelles.length, 0);
});
test("relevé chevauchant : seules les nouvelles opérations", () => {
  const r = preparerImport([op("2026-11-05", 2300, "VIR SALAIRE"), op("2026-11-07", -9.9, "NETFLIX")], [op("2026-11-05", 2300, "VIR SALAIRE")], []);
  assert.deepEqual(r.nouvelles.map((o) => o.label), ["NETFLIX"]);
  assert.equal(r.dejaPresentes, 1);
});
test("deux achats identiques le même jour : les deux importés", () => { /* deux fois la même op, existantes [] → 2 */ });
test("catégorie proposée par les règles", () => { /* règle NETFLIX → "cat-abo" */ });
```

- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implémenter (schéma + `npx prisma generate` + migration SQL écrite, non appliquée). **Step 4:** `npm test` et `npx tsc --noEmit` → PASS.
- [ ] **Step 5:** Commit `feat(import-csv): aperçu, import et annulation`.

### Task 5: Interface

**Files:**
- Create: `src/components/import-releve.tsx` (client), `src/app/(app)/comptes/[id]/import-actions.ts` (Server Actions `apercuImportAction`, `importerReleveAction`, `annulerImportAction`, chacune `exigerSession()` puis `revalidatePath`)
- Modify: `src/app/(app)/comptes/[id]/page.tsx` (onglet Transactions aussi pour `MANUAL` non crypto ; bloc import + liste des 5 derniers imports avec « Annuler » au-dessus de `ListeTransactions`)

**Interfaces:** Consumes `decoderFichier`, `detecterReglages`, `Reglages` (côté client : lecture du fichier, refus > 2 Mo), `apercuImport`, `importerReleve`, `annulerImport`. Réglages initiaux = `Account.importCsv` s'il existe et que le nombre de colonnes correspond, sinon `detecterReglages`.

- [ ] **Step 1:** Implémenter ; `npm test`, `npx tsc --noEmit`, `npx eslint` sur les fichiers touchés, `npx next build` → OK.
- [ ] **Step 2: Essai réel** — demander à Christian l'accord pour appliquer la migration additive (`PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 npx prisma migrate deploy`) ; sans accord, s'arrêter à la vérification du build et le signaler. Avec accord : `npm run dev`, compte manuel de test, import d'un CSV préambule + débit/crédit → aperçu « 2 nouvelles », import, réimport → « 0 nouvelle, 2 déjà présentes », annulation → opérations retirées ; supprimer le compte de test.
- [ ] **Step 3:** Commit `feat(import-csv): écran d'import dans l'onglet Transactions` ; fermer #37 seulement au déploiement.
