# Thème « Pétrole et sable » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer le thème « Graphite & violet » (verre, dégradés, serif) par « Pétrole et sable » avec des finitions haut de gamme, sans changer la disposition ni le fonctionnement des pages.

**Architecture:** Presque tout passe par `src/app/globals.css` (jetons clair/sombre, règles globales hors couche qui s'appliquent aux 78 cartes existantes sans toucher les pages), puis la police (`src/app/layout.tsx` + retrait de `font-serif`), les icônes de la barre latérale, le camembert et l'icône de l'app. Un test lit `globals.css` et vérifie les contrastes.

**Tech Stack:** Next.js 16 (App Router), Tailwind v4 (`@theme`), `next/font/google`, tests `node:test` via `npm test`.

**Spec:** `docs/superpowers/specs/2026-12-02-petrole-sable-design.md` (ticket #39 ; les 5 choix validés par Christian le 03/12/2026).

## Global Constraints

- Ni bleu (réservé à l'appli de gestion locative) ni violet ; aucun accent confondable avec le vert des gains, le rouge des pertes ou l'ambre des alertes.
- Texte ≥ 4,5:1 de contraste, en clair comme en sombre.
- Aucune nouvelle dépendance ; aucune page réorganisée ; pas de menu flottant ni d'animation au défilement.
- Palette (spec) — sombre : fond `#0c1a1c`, cartes `#122426`, contours `#23393c`, texte `#eef3f1`, accent sable `#e6d3b0` (texte dessus `#0c1a1c`) ; clair : fond `#f5f1ea`, cartes `#fffdf8`, contours `#e5ddd0`, texte `#10302f`, accent pétrole `#145c5a` (texte dessus `#ffffff`).
- Les jetons sombres restent déclarés deux fois (préférence système et `[data-theme="dark"]`), à l'identique.
- Choix validés : double bord seulement sur `.rounded-card` ; pilule sur `button`/`a` à fond `bg-primary` ; Geist partout (nom « Patrimo » et page d'accueil compris) ; icônes SVG écrites dans le code ; gains/pertes/alertes inchangés sauf contraste insuffisant.

## Review Focus

- Contraste du texte atténué, des montants (gains, pertes), des alertes et des erreurs sur les nouveaux fonds → test de contraste (tâche 1).
- Les deux blocs de jetons sombres qui divergent (bascule manuelle ≠ préférence système) → même test, égalité des blocs (tâche 1).
- Le liseré extérieur des cartes rogné ou collé dans les grilles serrées et les conteneurs `overflow-hidden` (liste des transactions, tableau de bord) → revue visuelle (tâche 3).
- Le grain qui capte les clics ou passe au-dessus du menu mobile → `pointer-events: none` et `z-index: -1`, vérifié en revue visuelle (tâche 3).
- La pilule appliquée à des éléments qui ne sont pas des boutons (barres de progression `bg-primary`) → sélecteur limité à `button`/`a`, vérifié en revue visuelle (tâche 3).

---

### Task 1: Jetons Pétrole et sable + test de contraste

**Files:**
- Modify: `src/app/globals.css` (bloc `:root`, bloc `@media (prefers-color-scheme: dark)`, bloc `:root[data-theme="dark"]`, commentaire d'en-tête)
- Create: `src/lib/theme-contrast.test.ts`

**Interfaces:**
- Produces: jetons `--plateau`, `--liseret`, `--reflet` (utilisés par la tâche 3) ; suppression de `--card-edge` et `--body-wash` (la tâche 3 retire leurs usages).

- [ ] **Step 1: Écrire le test** `src/lib/theme-contrast.test.ts` : lit `src/app/globals.css`, extrait les déclarations `--nom: valeur;` du bloc `:root {` et des deux blocs sombres ; compose les `rgba()` sur le fond du bloc ; calcule le contraste WCAG (luminance relative sRGB). Assertions, pour le clair et le sombre :
  - `foreground`, `muted-foreground`, `positif`, `negatif`, `alerte`, `destructive` sur `background` ≥ 4,5 ;
  - `foreground` et `muted-foreground` sur `card` ≥ 4,5 ;
  - `primary-foreground` sur `primary` ≥ 4,5 ;
  - les deux blocs sombres déclarent exactement les mêmes jetons avec les mêmes valeurs ;
  - `background` vaut `#0c1a1c` (sombre) et `#f5f1ea` (clair) ; `primary` vaut `#e6d3b0` (sombre) et `#145c5a` (clair).
- [ ] **Step 2: `npm test`** — le nouveau test échoue (fond violet/graphite actuel).
- [ ] **Step 3: Remplacer les jetons** dans les trois blocs. Clair : `--background #f5f1ea`, `--foreground #10302f`, `--card #fffdf8`, `--card-foreground #10302f`, `--primary #145c5a`, `--primary-foreground #ffffff`, `--accent #2f7d78`, `--accent-foreground #ffffff`, `--accent-tint rgba(20, 92, 90, 0.14)`, `--muted rgba(20, 92, 90, 0.06)`, `--muted-foreground #526865`, `--border #e5ddd0`, `--input #d6ccbd`, `--ring #145c5a`, `--plateau rgba(16, 48, 47, 0.04)`, `--liseret rgba(16, 48, 47, 0.08)`, `--reflet rgba(255, 255, 255, 0.9)`, `--shadow-card 0 1px 2px rgba(16, 48, 47, 0.06)`. Sombre (×2, identiques) : `--background #0c1a1c`, `--foreground #eef3f1`, `--card #122426`, `--card-foreground #eef3f1`, `--primary #e6d3b0`, `--primary-foreground #0c1a1c`, `--accent #f0e2c6`, `--accent-foreground #0c1a1c`, `--accent-tint rgba(230, 211, 176, 0.22)`, `--muted rgba(230, 211, 176, 0.08)`, `--muted-foreground #93aaa8`, `--border #23393c`, `--input #2f4a4d`, `--ring #e6d3b0`, `--plateau rgba(238, 243, 241, 0.035)`, `--liseret rgba(238, 243, 241, 0.08)`, `--reflet rgba(255, 255, 255, 0.06)`, `--shadow-card 0 1px 2px rgba(0, 0, 0, 0.35)`. Gains, pertes, alertes et erreurs : garder les valeurs actuelles ; si le test les refuse en clair, passer à la teinte Tailwind 700 ou 800 du même ton (`#166534`, `#b91c1c`, `#92400e`). Supprimer `--card-edge` et `--body-wash`. Mettre à jour le commentaire d'en-tête (« Pétrole et sable », plus de verre).
- [ ] **Step 4: `npm test`** — tous les tests passent.
- [ ] **Step 5: Commit** — `git add src/app/globals.css src/lib/theme-contrast.test.ts` puis `git commit -m "Thème Pétrole et sable : jetons clair/sombre et test de contraste (#39)"`.

### Task 2: Police Geist partout

**Files:**
- Modify: `src/app/layout.tsx` (polices), `src/app/globals.css` (`@theme inline` : `--font-sans`, `--font-mono`, retrait de `--font-serif`)
- Modify: `src/components/amount.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/menu-mobile.tsx`, `src/app/(app)/budget/page.tsx`, `src/app/page.tsx` (retrait de toutes les occurrences de `font-serif`)

**Interfaces:**
- Produces: variables CSS `--font-geist-sans` et `--font-geist-mono`.

- [ ] **Step 1: Remplacer** `IBM_Plex_Sans`, `IBM_Plex_Mono`, `Source_Serif_4` par `Geist` (`variable: "--font-geist-sans"`, `subsets: ["latin"]`) et `Geist_Mono` (`variable: "--font-geist-mono"`) dans `src/app/layout.tsx` ; `@theme inline` : `--font-sans: var(--font-geist-sans)`, `--font-mono: var(--font-geist-mono)`, ligne `--font-serif` supprimée.
- [ ] **Step 2: Retirer `font-serif`** partout (`grep -rn "font-serif" src` doit ne plus rien renvoyer) ; garder `tabular-nums` dans `Amount` ; garder `tracking-tight` sur le nom « Patrimo ».
- [ ] **Step 3: Vérifier** — `npx tsc --noEmit -p .` sans erreur, `npm test` passe, `npx eslint` sur les fichiers modifiés sans erreur.
- [ ] **Step 4: Commit** — `git commit -m "Police Geist partout, montants compris (#39)"`.

### Task 3: Finitions — double bord, pilules, transitions, grain, plus de verre

**Files:**
- Modify: `src/app/globals.css` (règles hors couche en fin de fichier, `@theme`)

**Interfaces:**
- Consumes: `--plateau`, `--liseret`, `--reflet`, `--shadow-card` (tâche 1).

- [ ] **Step 1: Supprimer le verre** : règle `.bg-card` (flou) et règle `.border-border` (`--card-edge`) ; dans `body`, retirer `background-image` et `background-attachment`.
- [ ] **Step 2: Double bord** : règle hors couche `.rounded-card { box-shadow: 0 0 0 5px var(--plateau), 0 0 0 6px var(--liseret), inset 0 1px 0 var(--reflet), var(--shadow-card); }` (gagne sur l'utilitaire `shadow-[var(--shadow-card)]`, comme l'ancienne règle de verre).
- [ ] **Step 3: Pilules** : `button.bg-primary, a.bg-primary { border-radius: 9999px; }` et `button.bg-primary:active, a.bg-primary:active { transform: scale(0.98); }`.
- [ ] **Step 4: Transitions** : dans `@theme`, `--default-transition-duration: 200ms;` et `--default-transition-timing-function: cubic-bezier(0.32, 0.72, 0, 1);`.
- [ ] **Step 5: Grain** : `body::before { content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none; opacity: 0.03; background-image: url("data:image/svg+xml,…"); }` avec un SVG `feTurbulence` (`baseFrequency 0.8`, `numOctaves 3`) en données intégrées ; couper l'effet sous `prefers-reduced-transparency: reduce`.
- [ ] **Step 6: Vérifier** — `npm test`, `npx tsc --noEmit -p .`, puis `npm run dev` et revue des points de la section Review Focus sur `/tableau-de-bord`, `/budget`, `/transactions`, `/comptes/[id]` et le menu mobile (fenêtre < 1024 px), en clair et en sombre.
- [ ] **Step 7: Commit** — `git commit -m "Finitions : cartes double bord, boutons pilule, transitions, grain ; fin du verre (#39)"`.

### Task 4: Icônes fines dans la barre latérale

**Files:**
- Modify: `src/app/(app)/nav-links.tsx`

**Interfaces:**
- Consumes: rien. Produces: `NAV_ITEMS[].icon` devient un nom (`"tableau" | "actifs" | "passif" | "budget" | "recurrents" | "projection" | "valorisation" | "transactions"`) rendu par un composant local `Icone({ nom })`.

- [ ] **Step 1: Remplacer les glyphes** (⊞ ◈ ▤ ◔ ↻ ↗ ◎ ⇄) par des SVG `16×16`, `fill="none"`, `stroke="currentColor"`, `strokeWidth={1.5}`, `strokeLinecap="round"`, `aria-hidden` : grille 2×2, losange, colonnes de banque, camembert, flèches en boucle, courbe montante, maison, flèches opposées.
- [ ] **Step 2: Vérifier** — `npx tsc --noEmit -p .`, `npx eslint "src/app/(app)/nav-links.tsx"` ; revue visuelle (barre latérale et menu mobile, élément actif lisible sur la pilule).
- [ ] **Step 3: Commit** — `git commit -m "Icônes fines dans la navigation (#39)"`.

### Task 5: Camembert, icône de l'app et couleur du navigateur

**Files:**
- Modify: `src/components/asset-class-donut.tsx` (`BUCKET_COLORS`), `src/app/api/icon/[size]/route.tsx` (fond), `src/app/manifest.ts` (`theme_color`, `background_color`), `src/app/layout.tsx` (`viewport.themeColor`)

- [ ] **Step 1: Couleurs du camembert**, lisibles sur les deux fonds, sans bleu, violet ni rouge : `LIQUIDITES #d4bf94`, `ACTIONS #2f8f86`, `OBLIGATIONS #7fb8a4`, `IMMOBILIER #c8734f`, `FONDS_EURO #e0b341`, `CRYPTO #9c6b4e`, `AUTRE #8a9a97`. Les valider avec le skill `dataviz` (vérificateur de palette) et ajuster si deux teintes sont trop proches.
- [ ] **Step 2: Icône et navigateur** : fond de l'icône `#145c5a`, `theme_color #145c5a`, `background_color #0c1a1c`, `themeColor: "#145c5a"`.
- [ ] **Step 3: Vérifier** — `npx tsc --noEmit -p .`, `npm test` ; `/api/icon/192` affiche un « P » blanc sur pétrole ; le camembert du tableau de bord en clair et en sombre.
- [ ] **Step 4: Commit** — `git commit -m "Camembert, icône et couleur d'app en Pétrole et sable (#39)"`.

### Task 6: Revue finale et mise en ligne

- [ ] **Step 1:** `npm test`, `npx tsc --noEmit -p .`, `npx eslint src` sans erreur.
- [ ] **Step 2:** `npm run dev` ; Christian regarde l'app en local (clair, sombre, téléphone) et donne ses retouches ; les appliquer.
- [ ] **Step 3:** Mise en ligne seulement après son « deploie » : `git push origin main`, statut Vercel `success` via `gh api repos/christianSebu/patrimo/commits/<sha>/status`, puis fermer le ticket #39.
