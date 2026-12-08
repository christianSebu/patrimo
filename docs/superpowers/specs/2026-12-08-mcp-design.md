# Assistant Claude par MCP (ticket #35) — conception

**Date :** 08/12/2026 · **Décidé par Christian :** abonnement Claude
seulement (aucune API payante) ; serveur MCP intégré à Patrimo ; lecture
seule + **un seul outil d'écriture limité aux catégories** ; approche A (SDK
officiel dans une route Next) ; authentification par adresse secrète d'abord,
OAuth plus tard ; disponible dans la version open source.

## Pourquoi

Poser des questions en langage courant sur ses finances (« combien j'ai
dépensé en Uber cette année ? ») et faire catégoriser ce qu'aucune règle
n'attrape (227 transactions au 02/12), depuis claude.ai ou l'appli Claude,
sans payer d'API. Le connecteur Neon actuel donne à Claude tous les droits sur
toutes les bases et lui fait refaire les calculs ; ici, Claude n'a accès qu'à
ce que Patrimo expose, avec les chiffres de l'appli. Chaque personne qui
installe Patrimo peut brancher son propre Claude sur sa propre instance.

## Objectifs

- Un serveur MCP dans Patrimo, à brancher comme connecteur personnalisé dans
  claude.ai / l'appli Claude (et Claude Code).
- Outils en lecture qui renvoient les mêmes chiffres que l'appli (ils
  appellent les fonctions existantes).
- Un outil `categoriser` : la seule écriture possible.
- Désactivé par défaut ; documenté dans le README.

## Non-objectifs

- OAuth (étape suivante si l'usage se confirme).
- Toute autre écriture : comptes, montants, crédits, biens, règles hors
  catégorisation, suppression.
- Création de catégories par Claude.
- Un assistant intégré à l'interface de Patrimo (pas d'API payante).

## Anti-objectifs

- Une fuite de l'adresse qui permettrait de modifier autre chose que des
  catégories.
- Des chiffres différents de ceux de l'appli.
- Des données chiffrées (IBAN) ou de connexion bancaire renvoyées à Claude.
- Des réponses énormes (toutes les transactions d'un coup).

## Approches considérées

- **A. SDK officiel `@modelcontextprotocol/sdk` (1.32), transport web
  standard en mode sans état, dans une route Next** — retenue : la bibliothèque
  officielle, maintenue avec le protocole, plus `zod` qu'elle exige (validation
  des entrées des outils) — deux dépendances.
- B. `mcp-handler` (Vercel) — tire OpenTelemetry pour un gain minime ;
  écartée.
- C. Protocole écrit à la main — risque de casser à chaque évolution du
  protocole ; écartée.

## Comportement

### Activation et accès

- Route `src/app/api/mcp/[secret]/route.ts` (GET, POST, DELETE).
- Sans variable `MCP_SECRET` (ou avec moins de 32 caractères) : 404 pour
  tout. Avec : le segment `[secret]` doit être égal à `MCP_SECRET`
  (comparaison en temps constant, `timingSafeEqual` sur des empreintes
  SHA-256), sinon 404 aussi (on ne révèle pas que le serveur existe).
- Adresse à donner à Claude : `https://<domaine>/api/mcp/<MCP_SECRET>`.
- Le middleware d'authentification (`src/middleware.ts`) doit exclure
  `api/mcp` de son `matcher`, comme `api/cron`.

### Outils

Tous les montants en euros, arrondis au centime ; dates `AAAA-MM-JJ`. Vue
(`vue`) = `CONSOLIDE` (défaut), `PERSONNEL` ou `PROFESSIONNEL`, comme le
sélecteur de l'appli.

| Outil | Entrées | Renvoie | Fonction réutilisée |
|---|---|---|---|
| `patrimoine` | `vue` | net, brut, dettes, répartition par classe d'actifs, variation (mois, an), historique 12 mois | `getNetWorthSnapshot`, `getNetWorthVariation`, `getNetWorthHistory` |
| `budget` | `vue`, `mois` (`AAAA-MM`, défaut : mois courant), `periode` (`mois`/`3mois`/`annee`) | revenus, dépenses, épargne, par catégorie avec plafond | `periodeBudget`, `getBudgetOverview` |
| `rechercher_transactions` | `texte?`, `du?`, `au?`, `categorie?` (nom), `compte?` (nom), `montantMin?`, `montantMax?`, `nonCategorisees?`, `limite?` (défaut 50, max 200) | liste (date, libellé, montant, catégorie, compte, virement interne, mise de côté) + **total et nombre sur tout le filtre** (pas seulement la page) | requête Prisma dédiée, mêmes champs que `listTransactions` |
| `comptes` | `vue` | comptes actifs : nom, établissement, type, détenteur, solde, date du solde | `listAccountsByOwner` |
| `credits` | `vue` | crédits : nom, capital restant, mensualité, taux, fin | `listLoansByOwner`, `currentRemainingCapital` |
| `biens` | `vue` | biens : nom, valeur, date, crédit restant | `listPropertiesByOwner` |
| `a_categoriser` | `limite?` (défaut 30) | groupes de transactions non catégorisées par commerçant (`cle`, exemple de libellé, nombre, total), **y compris les groupes d'une seule transaction**, + la liste des catégories existantes (id, nom, type) | variante de `listGroupesACategoriser` avec un minimum à 1 |
| `categoriser` | `cle`, `categorieId`, `creerRegle` (booléen) | nombre de transactions catégorisées, règle créée ou non | `cleCommercant`, `categorizeTransaction` |

**`categoriser`** applique une catégorie **existante** à toutes les
transactions non catégorisées (hors virements internes) dont la clé de
commerçant vaut `cle`. Avec `creerRegle`, une règle USER est créée à partir du
libellé (comme le bouton de l'appli), puis rejouée. Catégorie inconnue ou
groupe vide : erreur explicite, rien n'est modifié. Sa description demande à
Claude de présenter ses propositions à l'utilisateur et d'attendre son accord
avant de l'appeler ; les autres outils sont annotés en lecture seule
(`readOnlyHint`), `categoriser` en non destructif (`destructiveHint: false`).

### Ce qui n'est jamais renvoyé

IBAN (chiffrés), identifiants de session ou de connexion bancaire, adresses
de wallets crypto, données d'authentification.

## Données

Aucune migration.

## Documentation

README, section « Assistant Claude (MCP) » : générer `MCP_SECRET`
(`openssl rand -hex 32`), l'ajouter à Vercel, ajouter le connecteur dans
Claude (Paramètres → Connecteurs → Ajouter un connecteur personnalisé →
l'adresse), exemples de questions, avertissement : l'adresse donne accès en
lecture à toutes les données financières, à garder secrète ; en cas de fuite,
changer `MCP_SECRET`. `.env.example` : `MCP_SECRET`.

## Laissé au constructeur

- Le format exact des réponses (JSON texte compact, lisible par Claude).
- Le découpage en fichiers (un fichier d'outils testable sans HTTP, une route
  mince).
