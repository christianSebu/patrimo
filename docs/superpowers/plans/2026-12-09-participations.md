# Participations dans les sociétés — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** saisir qui détient chaque société et pondérer le patrimoine Consolidé/Professionnel par la part réelle de l'utilisateur.

**Architecture:** `src/lib/participations.ts` (calcul pur de la part réelle, contrôle des boucles et des totaux) ; table `Participation` ; pondération au chargement du patrimoine (`chargerPatrimoine` dans `dashboard.ts`, et le chargement de `projection.ts`) pour que tous les consommateurs en héritent ; éditeur d'associés dans « Mes sociétés ».

**Tech Stack:** Next 16, Prisma 7, node:test.

**Spec:** `docs/superpowers/specs/2026-12-09-participations-design.md`

## Global Constraints

- Branche `societes`. Pas de push ni de migration sans accord.
- Part réelle = fraction 0..1 ; société sans participation = 1 ; Personnel = 1.
- Pourcentage : 0 < p ≤ 100, deux décimales ; total par société ≤ 100 ; détenteur ≠ société ; pas de boucle.
- Pondération : vues `CONSOLIDE` et `PROFESSIONNEL` seulement, montants de patrimoine seulement (pas le budget, pas les fiches).

## Review Focus

1. Chaîne EURL 100 % → SCI 90 % + Perso 10 % → SCI = 1 — test tâche 1.
2. Associé extérieur (SCI 50 % Perso, reste non saisi) → 0,5 — test tâche 1.
3. Boucle A→B→A refusée — test tâche 1.
4. Total > 100 % refusé ; détenteur = société refusé — test tâche 1.
5. Crédit d'une société à 50 % : dette comptée à 50 % dans le net Consolidé — test tâche 2.

---

### Task 1: Calcul et règles (pur)

**Files:** Create `src/lib/participations.ts`, `src/lib/participations.test.ts`.

**Produces:**
- `type Participation = { societeId: string; detenteurId: string; pourcentage: number }`
- `partsReelles(societeIds: string[], participations: Participation[], personnelId: string): Map<string, number>` — mémoïsé, sans boucle supposée (garantie par `verifierParticipation`).
- `verifierParticipation(nouvelle: Participation, existantes: Participation[], personnelId: string): string | null` — message d'erreur ou null (remplace une participation existante du même couple).

- [ ] Tests : chaîne réelle → SCI 1, EURL 1 ; 50 % Perso seul → 0,5 ; sans participation → 1 ; boucle refusée ; total 60+50 refusé ; détenteur = société refusé ; pourcentage 0 ou 120 refusé ; société détenue par Personnel → part directe. FAIL → implémenter → PASS → commit `feat(participations): part réelle calculée en cascade`.

### Task 2: Données, migration, pondération

**Files:** `prisma/schema.prisma` (modèle `Participation`, relations `participationsRecues` / `participationsDetenues` sur `Owner`, cascade), `prisma/migrations/20261209130000_participations/migration.sql` (écrite via `migrate diff`, non appliquée), `src/lib/data/participations.ts` (`chargerParts(): Promise<Map<string, number>>` — Personnel et sociétés), `src/lib/data/dashboard.ts`, `src/lib/data/projection.ts`.

**Produces:** `ponderer<T>(valeur, part)` appliqué au chargement : soldes, valeurs des positions, valorisations des biens et autres actifs, capital initial et restant dû des crédits — multipliés par la part du détenteur, en vues `CONSOLIDE`/`PROFESSIONNEL`.

- [ ] Test pur (dans `participations.test.ts`) de la fonction de pondération d'un patrimoine chargé : compte de 1 000 € + crédit de 400 € restant d'une société à 0,5 → 500 € et 200 €. FAIL → implémenter → `npm test`, `tsc` → commit `feat(participations): patrimoine pondéré par la part réelle`.

### Task 3: Écran et actions

**Files:** `src/lib/data/participations.ts` (`enregistrerParticipation`, `retirerParticipation`, avec `verifierParticipation`), `src/app/(app)/parametres/societes-actions.ts`, `src/app/(app)/parametres/societes.tsx`, `src/lib/data/societes.ts` (`listerSocietes` renvoie associés et part réelle).

- [ ] Sous chaque société : part réelle (entier, une décimale si besoin), associés avec ✕, ajout (détenteur : Toi ou une autre société ; %), total saisi ; avertissement « ne pas saisir les parts d'une société comme actif d'une autre ». Tests, tsc, lint, build → commit `feat(participations): associés dans Mes sociétés`.

### Task 4: Vérification

- [ ] Migration : demander l'accord (avec celle des sociétés, au déploiement). Build, tests ; README (une ligne dans Fonctionnalités) → commit.
