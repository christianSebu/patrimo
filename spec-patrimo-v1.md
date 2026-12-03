# Spec — Patrimo

*Agrégateur patrimonial personnel*

**Version :** 1.1 (mise à jour d'état)
**Date :** 12 septembre 2026 (mise à jour le 3 décembre 2026)
**Auteur :** Christian
**Statut :** V1 + majorité de la roadmap V2 livrées en production

---

## État au 03/12/2026

**Chapitre 11 (L1→L10) et la majorité de la roadmap V2 livrés, déployés en production** : https://patrimo.example.com (repo github.com/christianSebu/patrimo).

### Écarts et évolutions par rapport à la spec initiale

- **Stack réelle :** Next.js 16 (App Router) + React 19, Prisma 7 (`@prisma/adapter-pg`), Tailwind CSS 4, Recharts 3.
- **Pivot fournisseur DSP2 : GoCardless → Enable Banking.** Les chapitres 1, 3.1 et 5 décrivent une intégration GoCardless (flow, endpoints, budget de 50 requisitions/mois) qui ne reflète plus l'implémentation réelle. GoCardless Bank Account Data a fermé les inscriptions en libre-service (juillet 2025, définitif). Remplacé par **Enable Banking** (`src/lib/enablebanking/client.ts`), accès « Restricted Production » gratuit en mono-utilisateur : auth par JWT RS256 auto-signé (paire de clés + certificat enregistrés sur leur control panel), flow en 2 appels (`/auth` puis `/sessions`), ASPSP identifié par `(name, country)` et `externalAccountId` (`ebAccount.uid`). *Piège spécifique à Enable Banking :* en mode Restricted Production, seuls les comptes explicitement liés sur leur control panel remontent des données.
- **Authentification & Sécurité :** passage d'un lien magique email à une authentification NextAuth v5 **Credentials (email + mot de passe `scrypt`)**, avec limitation des tentatives par IP hashée (`TentativeAcces`, 20 essais / 15 min) et garde systématique `exigerSession()` dans toutes les Server Actions.
- **V2.2 livrée — Valorisation automatique des titres & suivi de performance :** scraping des cotations EUR par ISIN sur Boursorama (`src/lib/prices/boursorama.ts`), extraction des frais courants (`Holding.fraisCourants`), saisie du PRU (`Holding.averageCost`), calcul des plus/moins-values latentes et dividendes annuels (`src/lib/performance.ts`), frais de gestion contrat (`Account.fraisGestion`).
- **V2.4 livrée — Immobilier, Estima et Autres actifs :**
  - `/biens` (`Property`, `PropertyValuation`) relié aux crédits (`Loan.propertyId`), avec valorisation automatique mensuelle via le service externe **Estima** (`src/lib/estima/client.ts`, cron `/api/cron/property-valuations`) et affichage du score de confiance.
  - `/autres-actifs` (`OtherAsset`, `OtherAssetValuation`) pour véhicules, montres, etc., également reliables aux crédits (`Loan.otherAssetId`).
- **Crypto self-custody livrée :** wallets `BTC`, `ETH`, `SOL`, `XRP` suivis par adresse publique via API/RPC publiques + cours EUR CoinGecko (`src/lib/wallet/client.ts`).
- **V2.5 livrée — Budget & Récurrents :**
  - `/budget` par vue (`Consolidé`, `Personnel`, `Professionnel`), plafonds mensuels par catégorie (`BudgetPlafond`), revenu attendu (`BudgetMois`), inclusion sélective des comptes (`Account.includeInBudget`), salaire de fin de mois (25→31) rattaché au mois suivant, transactions mises de côté (`Transaction.miseDeCote`).
  - `/recurrents` : détection automatique des abonnements mensuels et annuels (`src/lib/recurrents.ts`) avec masquage possible (`RecurrentIgnore`).
  - Règles de catégorisation enrichies d'un `montantMax` optionnel, et gestion dédiée des opérations non encore comptabilisées (`Transaction.enAttente`).
- **V2.6 livrée — Projection de patrimoine :** `/projection` (`src/lib/projection.ts`) avec 3 scénarios (Prudent, Médian, Optimiste) à 10 ou 20 ans, intégrant l'épargne mensuelle, les frais pondérés des enveloppes/supports et les vrais échéanciers de crédits.
- **Partage de transactions vers l'appli de gestion locative : retiré (décembre 2026).** l'appli de gestion locative importe désormais ses relevés lui-même ; `GET /api/transactions` et `Account.partageLocatis` ont été supprimés.
- **Arborescence et UI « Pétrole et sable » (#39, déc. 2026) :**
  - Vitrine publique sur `/`, application authentifiée sous `/tableau-de-bord`, `/actifs` (vue unifiée), `/comptes`, `/biens`, `/autres-actifs`, `/credits` (et `/credits/simulation`), `/budget`, `/recurrents`, `/projection`, `/valorisation`, `/transactions`, `/parametres`, `/connexion` (les vues de répartition du §8.1 `/repartition` sont intégrées au tableau de bord).
  - Thème clair/sombre (« Pétrole et sable ») avec typographie Geist, cartes double bord, navigation avec icônes fines, mode confidentialité (`PrivacyProvider`).
- **Déduplication transactions (corrigée depuis le 14/09/2026) :** fallback compté `(bookingDate, amount, label)` quand Enable Banking ne fournit pas d'`externalId` (cas Crédit Mutuel / cartes à débit différé), et gestion des opérations sans date de comptabilisation via `enAttente`.

### Ce qu'il reste à faire par rapport à la spec

- **Roadmap V2 restante :**
  - **V2.1 — Import CSV/XLSX/PDF de relevés** (Chapitre 9 : `FeedMode.FILE_IMPORT`, format pivot, parsers générique et spécifiques, `IMPORT_BATCH` / `ASSET_MAPPING`).
  - **V2.3 — Passage à Powens / Bridge via l'EURL** (optionnel, si besoin de synchro auto sur AV/PEA).
  - **V2.7 — Export comptable EURL / SCI.**
- **Finitions V1 non implémentées ou partielles :**
  - `/parametres` ne gère aujourd'hui que le nom affiché et le mot de passe (pas d'UI CRUD pour les catégories, les règles `CategorizationRule` ni une vue dédiée aux connexions DSP2).
  - Dashboard : pas de bloc « 10 dernières transactions » (§8.2.6) ni de signalement visuel spécifique des prêts `IN_FINE` (§6.4.2).
  - Crédits : `REVISION_TAUX` ne plafonne pas automatiquement les prêts `REVISABLE_CAPE` à ±1 / ±2 points (§6.7) ; déblocages progressifs VEFA (`DEBLOCAGE`, §6.5) non implémentés.
  - Comptes DSP2 : profondeur d'historique réellement obtenue par banque (§5.3) non affichée explicitement.
  - Alertes/notifications (§2.2) : seule l'alerte email d'expiration DSP2 à J-7 est en place ; routes cron (`/api/cron/*`) à passer en garde *fail-closed* si `CRON_SECRET` est absent.

## Chapitre 0 — Contexte et objectif

### 0.1 Objectif

Construire un outil personnel d'agrégation et de suivi patrimonial, dans l'esprit de Finary, couvrant l'ensemble du patrimoine :

- Comptes courants (personnels et sociétés)
- Comptes d'épargne (Livret A, LDDS, LEP, CEL/PEL, livrets bancaires)
- PEA / PEA-PME
- Comptes-titres ordinaires (CTO)
- Assurance-vie
- PER (individuel et/ou entreprise)
- Crédits associés (immobiliers, conso, découverts autorisés)

**Usage strictement personnel — mono-utilisateur.** Pas d'ouverture à des tiers en V1.

### 0.2 Principe directeur

> Automatiser ce que la réglementation permet d'automatiser, structurer proprement le reste en saisie manuelle.

Ce n'est pas un compromis technique, c'est une contrainte réglementaire (voir chapitre 1). L'architecture doit traiter les deux sources de données (API / manuel) comme des citoyens de première classe, avec le même modèle de données en sortie.

---

## Chapitre 1 — La contrainte fondatrice : périmètre DSP2

### 1.1 Ce que la DSP2 couvre réellement

La directive DSP2 impose aux banques d'ouvrir l'accès aux **comptes de paiement** (« payment accounts ») uniquement. C'est le cœur du problème.

| Type de compte | Couvert par DSP2 / GoCardless | Commentaire |
|---|---|---|
| Compte courant personnel | ✅ Oui | Cas nominal |
| Compte courant société (EURL/SCI) | ⚠️ Variable | Souvent supporté, parfois avec restrictions |
| Livret A / LDDS / LEP | ⚠️ Variable | Dépend de l'implémentation de la banque ; souvent exposé comme compte annexe |
| CEL / PEL | ⚠️ Variable | Souvent absent |
| PEA / CTO | ❌ Non | Hors périmètre DSP2 (compte d'instruments financiers) |
| Assurance-vie | ❌ Non | Contrat d'assurance, pas un compte bancaire |
| PER | ❌ Non | Idem |
| Crédits (immo, conso) | ❌ Non | Hors périmètre DSP2 |
| Découvert autorisé | ⚠️ Partiel | Parfois exposé comme solde négatif + limite |

### 1.2 Conséquence sur la conception

Trois modes d'alimentation à supporter :

1. **`API_SYNC`** — données récupérées automatiquement via GoCardless (comptes de paiement)
2. **`MANUAL`** — saisie manuelle, avec historique de valorisations datées (PEA, AV, PER, crédits)
3. **`FILE_IMPORT`** — import de relevés CSV/PDF téléchargés depuis les espaces clients (V2, voir chapitre 9)

### 1.3 Alternative écartée pour la V1

Passer par Powens/Bridge donnerait accès aux AV et PEA via leurs connecteurs propriétaires (scraping des espaces clients, hors DSP2). **Écarté** : contrat B2B obligatoire avec entité légale, coût mensuel fixe, sur devis. À réévaluer en V2 si la saisie manuelle devient pénible.

---

## Chapitre 2 — Périmètre fonctionnel V1

### 2.1 Dans le périmètre

| # | Fonctionnalité | Priorité |
|---|---|---|
| F1 | Connexion des comptes bancaires via GoCardless | P0 |
| F2 | Synchronisation automatique des soldes et transactions | P0 |
| F3 | Saisie manuelle des actifs non-DSP2 (PEA, AV, PER, CTO) | P0 |
| F4 | Saisie manuelle des crédits avec échéancier | P0 |
| F5 | Dashboard patrimoine net (actif − passif) | P0 |
| F6 | Répartition par classe d'actifs et par enveloppe fiscale | P1 |
| F7 | Catégorisation automatique des transactions | P1 |
| F8 | Suivi de l'évolution du patrimoine dans le temps | P1 |
| F9 | Distinction patrimoine personnel / professionnel (EURL, SCI) | P1 |
| F10 | Gestion du renouvellement des consentements DSP2 | P0 |

### 2.2 Hors périmètre V1 (repoussé en V2 — statut au 03/12/2026)

- Multi-utilisateurs / authentification tierce *(toujours hors périmètre — mono-utilisateur)*
- Import automatique de relevés PDF/CSV *(⏳ V2.1 — spécifié au chapitre 9, à implémenter)*
- Valorisation temps réel des lignes titres (cours de bourse) *(✅ V2.2 livré via Boursorama ISIN EUR)*
- Immobilier physique et valorisation de biens *(✅ V2.4 livré via `/biens`, Estima et `/autres-actifs`)*
- Crypto *(✅ livré — wallets self-custody BTC/ETH/SOL/XRP)*
- Budget prévisionnel / enveloppes budgétaires *(✅ V2.5 livré — `/budget` + `/recurrents`)*
- Application mobile *(⏳ non fait ; manifest PWA basique en place)*
- Alertes et notifications *(⚠️ partiel — alerte email J-7 expiration DSP2 livrée ; pas d'alertes seuils/anomalies)*

---

## Chapitre 3 — Architecture technique

### 3.1 Stack

Alignée sur ton stack habituel, aucune nouveauté à apprendre sauf l'intégration GoCardless.

| Couche | Techno |
|---|---|
| Framework | Next.js 15 (App Router) + TypeScript |
| Base de données | PostgreSQL (Neon) |
| ORM | Prisma |
| UI | Tailwind CSS + shadcn/ui |
| Graphiques | Recharts |
| Hébergement | Vercel |
| Auth | NextAuth (provider unique, mono-user) |
| Jobs planifiés | Vercel Cron |
| Agrégation bancaire | GoCardless Bank Account Data API |

### 3.2 Découpage en modules

```
┌─────────────────────────────────────────────┐
│              UI (Next.js App Router)         │
│  Dashboard │ Comptes │ Transactions │ Crédits│
└──────────────────┬──────────────────────────┘
                   │
┌──────────────────┴──────────────────────────┐
│           Couche services (métier)           │
│  NetWorth │ Categorization │ Valuation       │
└──────────────────┬──────────────────────────┘
                   │
┌─────────┬────────┴────────┬──────────────────┐
│ GoCardless│  Saisie        │  Cron jobs       │
│ Connector │  manuelle      │  (sync, consent) │
└─────────┴─────────────────┴──────────────────┘
                   │
┌──────────────────┴──────────────────────────┐
│         PostgreSQL (Neon) via Prisma         │
└─────────────────────────────────────────────┘
```

### 3.3 Sécurité — non négociable

Cette base contient l'intégralité de ta situation financière. Exigences minimales :

- **Aucun identifiant bancaire stocké** — GoCardless gère l'auth, tu ne manipules que des tokens
- Chiffrement au repos des tokens GoCardless (`SECRET_ID`, `SECRET_KEY`, `access_token`) via variable d'environnement + chiffrement applicatif (`node:crypto`, AES-256-GCM)
- Variables d'environnement dans Vercel, jamais commitées
- Accès à l'app protégé par auth (même mono-user) — pas de déploiement public non protégé
- Neon : activer le chiffrement au repos (par défaut) et restreindre l'IP allowlist si possible
- Pas de logs contenant montants ou IBAN en production

---

## Chapitre 4 — Modèle de données

### 4.1 Diagramme entité-relation

```mermaid
erDiagram
    OWNER ||--o{ ACCOUNT : "détient"
    INSTITUTION ||--o{ ACCOUNT : "héberge"
    INSTITUTION ||--o{ CONNECTION : "connectée via"
    CONNECTION ||--o{ ACCOUNT : "alimente"
    ACCOUNT ||--o{ BALANCE_SNAPSHOT : "historise"
    ACCOUNT ||--o{ TRANSACTION : "contient"
    ACCOUNT ||--o{ HOLDING : "contient"
    ACCOUNT ||--o{ LOAN : "associé à"
    LOAN ||--o{ LOAN_SCHEDULE : "échéancier"
    CATEGORY ||--o{ TRANSACTION : "classe"
    ASSET_CLASS ||--o{ HOLDING : "type"

    OWNER {
        string id PK
        string name
        enum type "PERSONNEL|EURL|SCI"
        string legalName
    }

    INSTITUTION {
        string id PK
        string name
        string gocardlessId
        string logoUrl
        string country
    }

    CONNECTION {
        string id PK
        string institutionId FK
        string requisitionId
        string agreementId
        datetime consentGivenAt
        datetime consentExpiresAt
        enum status "ACTIVE|EXPIRED|ERROR|PENDING"
        datetime lastSyncAt
        string lastError
    }

    ACCOUNT {
        string id PK
        string ownerId FK
        string institutionId FK
        string connectionId FK "nullable"
        string label
        string iban "nullable, chiffré"
        enum accountType
        enum feedMode "API_SYNC|MANUAL"
        enum fiscalEnvelope
        decimal currentBalance
        string currency
        boolean isActive
        datetime lastValuedAt
    }

    BALANCE_SNAPSHOT {
        string id PK
        string accountId FK
        date valuationDate
        decimal balance
        enum source "API|MANUAL"
    }

    TRANSACTION {
        string id PK
        string accountId FK
        string externalId "dédoublonnage"
        date bookingDate
        date valueDate
        decimal amount
        string currency
        string label
        string counterparty
        string categoryId FK
        boolean isInternalTransfer
    }

    HOLDING {
        string id PK
        string accountId FK
        string assetClassId FK
        string label
        string isin "nullable"
        decimal quantity "nullable"
        decimal unitValue "nullable"
        decimal totalValue
        date valuationDate
    }

    LOAN {
        string id PK
        string ownerId FK
        string accountId FK "nullable"
        string label
        enum loanType "IMMOBILIER|CONSO|PRO|DECOUVERT|RELAIS"
        enum amortizationType "AMORTISSABLE|IN_FINE|PALIERS|DEGRESSIF"
        enum rateType "FIXE|VARIABLE|REVISABLE_CAPE"
        decimal initialAmount
        decimal remainingCapital
        decimal interestRate
        decimal insuranceRate
        enum insuranceBase "CAPITAL_INITIAL|CAPITAL_RESTANT_DU"
        date startDate
        date firstPaymentDate
        date endDate
        int durationMonths
        decimal monthlyPayment
        date lastUpdatedAt
        date lastReconciledAt
    }

    LOAN ||--o{ LOAN_PHASE : "phases"
    LOAN ||--o{ LOAN_EVENT : "événements"

    LOAN_PHASE {
        string id PK
        string loanId FK
        int sequence
        enum phaseType "DIFFERE_TOTAL|DIFFERE_PARTIEL|AMORTISSEMENT|PALIER"
        date startDate
        date endDate
        decimal paymentAmount "nullable"
        decimal rateOverride "nullable"
        boolean capitalizeInterest
    }

    LOAN_EVENT {
        string id PK
        string loanId FK
        enum eventType "PAUSE|MODULATION|REMB_ANTICIPE|REVISION_TAUX|RECALAGE"
        date effectiveDate
        date endDate "nullable"
        decimal amount "nullable"
        decimal newRate "nullable"
        enum pauseMode "REPORT_TOTAL|REPORT_PARTIEL"
        enum pauseImpact "ALLONGE_DUREE|AUGMENTE_ECHEANCES"
        string note
    }

    LOAN_SCHEDULE {
        string id PK
        string loanId FK
        int installmentNumber
        date dueDate
        enum status "PREVU|PAYE|REPORTE|SUSPENDU"
        decimal principalPart
        decimal interestPart
        decimal insurancePart
        decimal totalPayment
        decimal remainingAfter
        boolean isRecalculated
    }

    CATEGORY {
        string id PK
        string name
        string parentId FK
        enum type "REVENU|DEPENSE|EPARGNE|TRANSFERT"
        string icon
    }

    ASSET_CLASS {
        string id PK
        string name
        enum bucket "LIQUIDITES|ACTIONS|OBLIGATIONS|IMMOBILIER|FONDS_EURO|AUTRE"
    }
```

### 4.2 Énumérations clés

**`accountType`**
```
COMPTE_COURANT
LIVRET_A | LDDS | LEP | CEL | PEL | LIVRET_BANCAIRE
PEA | PEA_PME | CTO
ASSURANCE_VIE
PER_INDIVIDUEL | PER_ENTREPRISE
COMPTE_COURANT_SOCIETE
COMPTE_COURANT_ASSOCIE
```

**`fiscalEnvelope`** — essentiel pour le pilotage patrimonial
```
AUCUNE              // compte courant
EPARGNE_REGLEMENTEE // Livret A, LDDS, LEP
PEA                 // exonération après 5 ans
ASSURANCE_VIE       // abattement après 8 ans
PER                 // déductibilité à l'entrée
PROFESSIONNELLE     // comptes société
```

**`ownerType`** — permet la ségrégation perso/pro
```
PERSONNEL
EURL         // Mon EURL
SCI          // Ma SCI
```

### 4.3 Points de conception à noter

**Pourquoi `BALANCE_SNAPSHOT` séparé de `ACCOUNT.currentBalance` ?**
`currentBalance` est un cache dénormalisé pour l'affichage rapide. `BALANCE_SNAPSHOT` porte l'historique, indispensable pour tracer l'évolution du patrimoine. Pour les comptes `MANUAL`, chaque saisie crée un snapshot ; pour les `API_SYNC`, le cron crée un snapshot quotidien.

**Pourquoi `HOLDING` plutôt que de stocker juste une valeur totale ?**
Pour un PEA ou une AV, tu voudras à terme voir la composition (fonds euro vs UC, lignes titres). En V1 tu peux te contenter d'un seul HOLDING par compte représentant la valeur globale, mais le modèle permet d'affiner sans migration.

**Pourquoi `isInternalTransfer` sur TRANSACTION ?**
Un virement de ton compte courant vers ton Livret A n'est ni un revenu ni une dépense. Sans ce flag, tous tes indicateurs de flux sont faux. La détection se fait par appariement montant/date opposés entre deux comptes que tu possèdes.

---

## Chapitre 5 — Intégration GoCardless

### 5.1 Flow de connexion

```mermaid
sequenceDiagram
    participant U as Toi (UI)
    participant A as App Next.js
    participant G as GoCardless API
    participant B as Banque

    U->>A: "Ajouter une banque"
    A->>G: POST /token/new (secret_id, secret_key)
    G-->>A: access_token (24h)
    A->>G: GET /institutions?country=fr
    G-->>A: liste des banques
    U->>A: sélectionne "Crédit Agricole Centre-Est"
    A->>G: POST /agreements/enduser (max_historical_days, access_valid_for_days)
    G-->>A: agreement_id
    A->>G: POST /requisitions (institution_id, agreement, redirect)
    G-->>A: requisition_id + link
    A-->>U: redirection vers le link
    U->>B: authentification + consentement (SCA)
    B-->>A: redirect vers callback
    A->>G: GET /requisitions/{id}
    G-->>A: liste des account_id
    A->>A: création des ACCOUNT en base
```

### 5.2 Endpoints à implémenter

| Endpoint GoCardless | Usage | Fréquence |
|---|---|---|
| `POST /api/v2/token/new/` | Obtenir access_token | À chaque batch (token 24h) |
| `POST /api/v2/token/refresh/` | Rafraîchir | Si refresh_token valide |
| `GET /api/v2/institutions/?country=fr` | Liste des banques FR | Au setup, puis mise en cache |
| `POST /api/v2/agreements/enduser/` | Créer l'accord (durée, historique) | À chaque nouvelle connexion |
| `POST /api/v2/requisitions/` | Démarrer le flow de consentement | À chaque nouvelle connexion |
| `GET /api/v2/requisitions/{id}/` | Récupérer les comptes liés | Après callback |
| `GET /api/v2/accounts/{id}/details/` | IBAN, nom, devise | Une fois par compte |
| `GET /api/v2/accounts/{id}/balances/` | Soldes | Quotidien |
| `GET /api/v2/accounts/{id}/transactions/` | Transactions | Quotidien |

### 5.3 Paramètres de l'agreement

```typescript
{
  institution_id: "CREDIT_AGRICOLE_XXX",
  max_historical_days: 730,      // demander le max ; la banque peut réduire
  access_valid_for_days: 90,     // plafond DSP2
  access_scope: ["balances", "details", "transactions"]
}
```

> **Note pédagogique** — `max_historical_days: 730` est une *demande*. Beaucoup de banques françaises ne renvoient que 90 jours d'historique. L'app doit accepter ce que la banque donne sans planter, et afficher clairement à l'utilisateur la profondeur d'historique réellement obtenue par compte.

### 5.4 Gestion du cycle de vie des consentements

C'est **le** point qui casse les agrégateurs maison. Le consentement DSP2 expire à 90 jours, sans exception.

Logique à implémenter (cron quotidien) :

| Jours avant expiration | Action |
|---|---|
| 14 | Statut `EXPIRING_SOON`, bannière dans l'UI |
| 7 | Bannière en warning + email (Resend) |
| 0 | Statut `EXPIRED`, sync désactivée, CTA "Reconnecter" |

Quand une connexion expire, **ne pas supprimer les comptes ni l'historique**. Le compte passe en lecture seule avec sa dernière valeur connue, et la reconnexion doit se rattacher aux comptes existants (matching par IBAN, pas par `account_id` GoCardless qui change à chaque requisition).

> **Piège connu** — l'`account_id` GoCardless n'est pas stable entre deux requisitions. La clé de réconciliation fiable est l'IBAN (ou, à défaut, le couple institution + 4 derniers chiffres + type de compte).

### 5.5 Budget requisitions (tier gratuit : 50/mois)

| Poste | Consommation |
|---|---|
| 10 comptes, connexion initiale | ~4-6 requisitions (1 par *banque*, pas par compte) |
| Renouvellement trimestriel | ~4-6 requisitions / 3 mois |
| Marge de développement et tests | ~20/mois pendant la phase de build |

Confortable. Attention toutefois : une requisition = une connexion à une *institution*, pas à un compte. Si tes 10 comptes sont répartis sur 4 banques, tu consommes 4 requisitions.

---

## Chapitre 6 — Saisie manuelle des actifs non-DSP2

### 6.1 Principe

Pour PEA, AV, PER, CTO et crédits, l'app doit rendre la saisie **rapide et peu fréquente**. L'objectif : une mise à jour mensuelle en moins de 5 minutes.

### 6.2 Écran de valorisation mensuelle

Un seul écran listant tous les comptes `MANUAL`, avec :

- La dernière valeur saisie et sa date
- Un champ de saisie de la nouvelle valeur
- Un indicateur de fraîcheur (vert < 30j, orange < 60j, rouge > 60j)
- Un bouton "Tout valider" qui crée les `BALANCE_SNAPSHOT` en une fois

```
┌────────────────────────────────────────────────────┐
│  Valorisation manuelle — Septembre 2026            │
├────────────────────────────────────────────────────┤
│  PEA Boursobank        12 500 €  (12/08)  [______] │
│  AV Linxea Spirit      30 000 €  (12/08)  [______] │
│  PER Yomoni             6 000 €  (05/07) ⚠ [______]│
│  CTO Trade Republic     4 200 €  (12/08)  [______] │
├────────────────────────────────────────────────────┤
│                          [ Valider tout ]          │
└────────────────────────────────────────────────────┘
```

### 6.3 Saisie des crédits

Un crédit se saisit une fois, puis se met à jour automatiquement par calcul. Contrairement aux AV, un crédit est **déterministe** : si la structure est bien modélisée, aucune ressaisie mensuelle n'est nécessaire.

**À la création :**
- Montant emprunté, taux nominal, type de taux
- Taux d'assurance + base de calcul (capital initial ou restant dû)
- Date de déblocage, date de première échéance, durée
- Type d'amortissement
- Phases éventuelles (différé, paliers)

**Puis :** l'app génère l'échéancier complet (`LOAN_SCHEDULE`), et le capital restant dû se déduit de la date courante.

---

### 6.4 Types d'amortissement

Le champ `amortizationType` détermine le moteur de calcul appliqué.

#### 6.4.1 `AMORTISSABLE` — amortissement constant (mensualité fixe)

Le cas standard du crédit immobilier français. Mensualité constante, part d'intérêts décroissante, part de capital croissante.

```
m = C × i / (1 − (1 + i)^(−n))
```
avec `i = taux annuel / 12`, `C` = capital, `n` = nombre de mensualités.

Pour chaque échéance `k` :
```
intérêts_k  = CRD_(k−1) × i
capital_k   = m − intérêts_k
CRD_k       = CRD_(k−1) − capital_k
```

#### 6.4.2 `IN_FINE`

Seuls les intérêts sont payés pendant toute la durée ; le capital est remboursé intégralement à la dernière échéance. Fréquent en SCI et en investissement locatif (déductibilité maximale des intérêts).

```
échéance_k = C × i           pour k < n
échéance_n = C × i + C       pour k = n
CRD         = C constant jusqu'à l'échéance finale
```

> **Impact patrimonial** — un prêt in fine maintient le passif à son maximum pendant toute sa durée. Le dashboard doit le signaler visuellement, sinon la courbe de patrimoine net paraît anormalement plate.

#### 6.4.3 `PALIERS` — échéances progressives ou lissées

La mensualité change à dates fixes. Deux usages courants :
- **Lissage multi-prêts** : le prêt principal compense la fin d'un prêt aidé (PTZ, prêt employeur) pour maintenir une charge globale constante
- **Progressivité** : mensualité croissante anticipant une hausse de revenus

Modélisé par plusieurs `LOAN_PHASE` de type `PALIER`, chacune avec son `paymentAmount`. Le moteur enchaîne les phases, le CRD de fin d'une phase devenant le capital initial de la suivante.

#### 6.4.4 `DEGRESSIF` — amortissement constant du capital

La part de capital est fixe (`C / n`), les intérêts décroissent, donc la mensualité décroît. Rare en France pour les particuliers, plus fréquent sur les prêts professionnels.

```
capital_k   = C / n           (constant)
intérêts_k  = CRD_(k−1) × i
échéance_k  = C/n + intérêts_k    (décroissante)
```

---

### 6.5 Différés

Le différé est une phase initiale où le capital n'est pas (ou peu) remboursé. C'est le cas normal sur un prêt finançant des travaux ou une VEFA, et fréquent en SCI.

| Type | Ce qui est payé | Effet sur le CRD |
|---|---|---|
| `DIFFERE_TOTAL` | Rien (ou assurance seule) | Les intérêts sont **capitalisés** : le CRD augmente |
| `DIFFERE_PARTIEL` | Intérêts + assurance | Le CRD reste constant |

**Différé partiel** (le plus courant) :
```
échéance_différé = C × i + assurance
CRD à la fin du différé = C  (inchangé)
```

**Différé total avec capitalisation** :
```
CRD_k = CRD_(k−1) × (1 + i)          pendant le différé
CRD à la fin du différé = C × (1 + i)^(durée_différé)
```

> **Piège** — après un différé total, la mensualité d'amortissement se calcule sur le **capital capitalisé**, pas sur le capital initial. Oublier ça fausse tout l'échéancier. Le flag `capitalizeInterest` sur `LOAN_PHASE` pilote ce comportement.

**Cas VEFA / déblocages progressifs :** le capital est débloqué par tranches et les intérêts intercalaires portent uniquement sur les sommes débloquées. Modélisé par une série de `LOAN_EVENT` de type `DEBLOCAGE` avec montant et date — hors périmètre V1 sauf si tu as un prêt VEFA en cours.

---

### 6.6 Pauses et reports d'échéances

La plupart des contrats immobiliers autorisent la suspension de 1 à 12 échéances, souvent après 12 ou 24 mois de remboursement. C'est un `LOAN_EVENT` de type `PAUSE`.

#### 6.6.1 Deux modes de pause

| `pauseMode` | Ce qui est suspendu | Effet sur le CRD |
|---|---|---|
| `REPORT_PARTIEL` | Part capital uniquement | CRD constant pendant la pause ; tu continues à payer intérêts + assurance |
| `REPORT_TOTAL` | Capital **et** intérêts | Les intérêts non payés sont capitalisés : **le CRD augmente** |

#### 6.6.2 Deux modes de rattrapage

| `pauseImpact` | Conséquence |
|---|---|
| `ALLONGE_DUREE` | La durée totale augmente du nombre d'échéances suspendues (plus quelques-unes si report total). Mensualité inchangée. |
| `AUGMENTE_ECHEANCES` | La durée reste fixe, les échéances restantes sont recalculées à la hausse sur le CRD post-pause. |

#### 6.6.3 Algorithme de recalcul

```
1. Générer l'échéancier jusqu'à la date de début de pause
2. Marquer les échéances de la période de pause en status SUSPENDU
   - REPORT_PARTIEL : principalPart = 0, interestPart et insurancePart maintenus
   - REPORT_TOTAL   : tout à 0, CRD_k = CRD_(k−1) × (1 + i)
3. Au terme de la pause, recalculer la suite :
   - ALLONGE_DUREE      : même mensualité, recalculer n restant sur le nouveau CRD
   - AUGMENTE_ECHEANCES : même n restant, recalculer m sur le nouveau CRD
4. Marquer les échéances régénérées avec isRecalculated = true
```

Calcul de la durée restante à mensualité constante :
```
n = −ln(1 − CRD × i / m) / ln(1 + i)
```

> **Coût caché à afficher** — une pause de 3 échéances en report total sur un prêt à 3,5 % coûte bien plus que 3 mensualités, à cause des intérêts capitalisés qui portent intérêt jusqu'à la fin. L'écran de simulation doit montrer le surcoût total en euros, pas juste le report de date.

---

### 6.7 Autres événements du cycle de vie

| `eventType` | Déclencheur | Traitement |
|---|---|---|
| `MODULATION` | Tu modifies la mensualité (±10 à 30 % selon contrat) | Recalcul de `n` restant sur la nouvelle mensualité |
| `REMB_ANTICIPE` | Versement exceptionnel | Déduit du CRD, puis choix : réduire la durée (recommandé) ou la mensualité |
| `REVISION_TAUX` | Prêt variable / révisable | Nouveau taux à date d'effet, recalcul de la suite ; si `REVISABLE_CAPE`, plafonner à ±1 ou ±2 points |
| `RECALAGE` | Correction manuelle annuelle | Écrase le CRD calculé avec la valeur réelle du relevé bancaire |

**Principe de conception :** l'échéancier n'est jamais modifié en place. Chaque `LOAN_EVENT` déclenche une **régénération de la partie postérieure** à sa date d'effet. Le passé reste figé, ce qui garantit que l'historique du patrimoine net ne change pas rétroactivement.

---

### 6.8 Recalage annuel

Les écarts d'arrondi, les dates de valeur et les régularisations d'assurance créent une dérive de quelques euros à quelques dizaines d'euros par an. Un bouton **"Recaler"** permet de saisir le CRD réel figurant sur le relevé annuel de prêt :

- Crée un `LOAN_EVENT` de type `RECALAGE`
- Régénère l'échéancier à partir de cette date sur la base du CRD réel
- Conserve l'écart constaté en note, pour détecter une dérive anormale (au-delà de ~0,5 %, c'est le signe d'un paramètre mal saisi, pas d'un arrondi)

---

### 6.9 Écran de simulation

Au-delà du suivi, un simulateur intégré exploitant le même moteur :

- **Simuler un remboursement anticipé** : montant → économie d'intérêts, nouvelle durée ou nouvelle mensualité, indemnité de remboursement anticipé (plafonnée légalement à 3 % du CRD ou 6 mois d'intérêts, le plus faible)
- **Simuler une pause** : nombre d'échéances + mode → surcoût total et nouvelle date de fin
- **Simuler une modulation** : nouvelle mensualité → impact sur durée et coût total
- **Comparer amortissable vs in fine** : utile pour tes arbitrages en SCI

---

## Chapitre 7 — Calculs métier

### 7.1 Patrimoine net

```
Patrimoine brut = Σ(soldes comptes courants + épargne)
                + Σ(valorisations PEA, CTO, AV, PER)
                + Σ(comptes sociétés, si consolidé)

Passif          = Σ(capital restant dû des crédits)
                + Σ(découverts utilisés)

Patrimoine net  = Patrimoine brut − Passif
```

### 7.2 Vues de répartition à produire

| Vue | Dimension | Intérêt |
|---|---|---|
| Par classe d'actifs | Liquidités / Actions / Fonds euro / Obligations | Allocation d'actifs |
| Par enveloppe fiscale | PEA / AV / PER / Épargne réglementée / Taxable | Optimisation fiscale |
| Par détenteur | Personnel / EURL / SCI | Ségrégation patrimoniale |
| Par établissement | Par banque | Risque de concentration |
| Liquide vs immobilisé | Disponible < 1 mois vs bloqué | Matelas de sécurité |

### 7.3 Indicateurs du dashboard

- **Patrimoine net** + variation sur 1 mois / 3 mois / 1 an
- **Taux d'endettement** = (mensualités crédits / revenus mensuels)
- **Matelas de sécurité** = liquidités disponibles / dépenses mensuelles moyennes (en mois)
- **Épargne nette du mois** = (revenus − dépenses), hors transferts internes
- **Part du patrimoine en enveloppe fiscalement avantagée**

### 7.4 Catégorisation des transactions

V1 : moteur de règles simple, pas de ML.

```typescript
// Règle = pattern sur le libellé + montant optionnel → catégorie
{
  pattern: /EDF|ENGIE|TOTAL ENERGIES/i,
  category: "Énergie",
  priority: 10
}
```

Ordre d'application :
1. Règles manuelles définies par l'utilisateur (priorité haute)
2. Règles par défaut livrées avec l'app
3. Détection des transferts internes (appariement montant opposé ±3 jours entre deux comptes possédés)
4. Fallback : `Non catégorisé`

Écran de revue des transactions non catégorisées, avec apprentissage : quand tu catégorises manuellement, proposer de créer une règle depuis le libellé.

---

## Chapitre 8 — Écrans

### 8.1 Arborescence

```
/                        Dashboard
/comptes                 Liste de tous les comptes, groupés par détenteur
/comptes/[id]            Détail d'un compte (solde, transactions, historique)
/comptes/connecter       Flow d'ajout d'une banque via GoCardless
/valorisation            Saisie manuelle mensuelle (écran 6.2)
/transactions            Liste filtrable, catégorisation
/credits                 Liste des crédits + échéanciers
/credits/[id]            Détail et tableau d'amortissement
/repartition             Vues d'allocation (graphiques)
/parametres              Connexions, règles de catégorisation, catégories
```

### 8.2 Dashboard — contenu

1. **Bandeau patrimoine net** — chiffre principal + variation période
2. **Courbe d'évolution** — patrimoine net sur 12 mois (Recharts, `AreaChart`)
3. **Donut de répartition** — par classe d'actifs
4. **Alertes** — consentements expirants, valorisations périmées, comptes en erreur
5. **Répartition perso / pro** — deux cartes distinctes
6. **Dernières transactions** — 10 plus récentes, tous comptes confondus

### 8.3 Principe UI

Les montants sont l'information principale : typographie tabulaire (`font-variant-numeric: tabular-nums`), alignement à droite, pas de décimales sur les gros montants du dashboard. Prévoir un mode "masquer les montants" (toggle qui remplace par des •••) pour consulter l'app en public.

---

## Chapitre 9 — Module d'import de relevés (V2)

> **Statut :** hors périmètre V1. Spécifié ici pour que l'architecture V1 ne bloque pas son ajout.

### 9.1 Pourquoi ce module

La saisie manuelle globale (chapitre 6.2) te donne une valeur par contrat. L'import de relevés te donne le **détail des lignes** : ISIN, quantités, valeurs unitaires, répartition fonds euro / unités de compte. C'est ce qui permet de passer d'un suivi patrimonial à une véritable analyse d'allocation.

Le déclencheur pour l'implémenter : quand tu veux répondre à « quelle est mon exposition actions réelle, toutes enveloppes confondues ? » — question à laquelle une valeur globale par contrat ne répond pas.

### 9.2 Principe : format pivot

Chaque établissement a son propre format d'export. Plutôt que d'écrire une logique métier par établissement, on normalise vers un **format pivot** unique, et on écrit un parser léger par source.

```
Fichier source (CSV/XLSX/PDF)
        │
        ▼
   Parser dédié (1 par établissement)
        │
        ▼
   Format pivot (ImportedPosition[])
        │
        ▼
   Validation + rapprochement
        │
        ▼
   HOLDING + BALANCE_SNAPSHOT
```

### 9.3 Format pivot

```typescript
type ImportedPosition = {
  // Identification
  isin?: string;              // null pour fonds euro
  label: string;              // libellé du support
  assetClassHint?: string;    // "FONDS_EURO" | "ACTIONS" | "OBLIGATIONS" | ...

  // Valorisation
  quantity?: number;          // null si valorisé globalement
  unitValue?: number;
  totalValue: number;         // seul champ obligatoire
  currency: string;           // défaut "EUR"

  // Contexte
  valuationDate: Date;
  weightPercent?: number;     // si fourni par la source
};

type ImportResult = {
  sourceFile: string;
  institution: string;
  accountHint?: string;       // n° de contrat détecté
  valuationDate: Date;
  positions: ImportedPosition[];
  totalDeclared?: number;     // total annoncé par le relevé
  warnings: string[];
};
```

### 9.4 Contrat d'un parser

```typescript
interface StatementParser {
  id: string;                      // "linxea-spirit", "boursobank-pea"
  label: string;
  supportedFormats: ('csv' | 'xlsx' | 'pdf')[];

  // Détection automatique de la source à partir du contenu
  detect(content: Buffer, filename: string): boolean;

  parse(content: Buffer): Promise<ImportResult>;
}
```

Les parsers sont enregistrés dans un registre, et l'import tente une détection automatique avant de demander à l'utilisateur de choisir la source.

### 9.5 Parsers à prévoir

| Source | Format probable | Difficulté | Priorité |
|---|---|---|---|
| Boursobank (PEA/CTO) | CSV export positions | Faible | P0 |
| Linxea (AV) | PDF relevé de situation | Élevée | P1 |
| Trade Republic | CSV / PDF | Moyenne | P1 |
| Yomoni (PER) | PDF | Élevée | P2 |
| Générique | CSV avec mapping de colonnes manuel | Faible | P0 |

> **Le parser générique est le plus important.** Un écran de mapping (« quelle colonne contient l'ISIN ? la valeur ? ») couvre n'importe quelle source CSV sans écrire de code. Commence par là : il rend les parsers dédiés optionnels plutôt que bloquants.

### 9.6 Extraction PDF

Les relevés d'assurance-vie sont majoritairement en PDF, souvent avec un tableau de positions.

- Bibliothèque : `pdf-parse` pour l'extraction texte, `pdf2json` si la structure tabulaire est nécessaire
- Les PDF d'assureurs sont rarement des scans — l'extraction texte suffit généralement, pas besoin d'OCR
- Approche robuste : extraction texte brut puis parsing par expressions régulières ancrées sur les libellés (« Valeur de rachat », « Total du contrat »), plutôt que par position dans la page qui change à chaque refonte de gabarit

**Fallback assumé :** si un PDF résiste, l'écran d'import doit permettre le **copier-coller du tableau** depuis le PDF vers une zone de texte, avec parsing de ce qui est collé. C'est moins élégant qu'un parser, mais ça marche toujours et ça prend 30 secondes.

### 9.7 Rapprochement et validation

Avant écriture en base, un écran de prévisualisation :

1. **Rattachement au compte** — l'import propose un compte existant (par n° de contrat ou nom d'établissement), l'utilisateur confirme ou corrige
2. **Contrôle de cohérence** — somme des positions vs `totalDeclared` du relevé ; écart > 0,5 % → warning bloquant
3. **Mapping des classes d'actifs** — les libellés inconnus sont proposés au mapping, et le choix est mémorisé pour les imports suivants (table `ASSET_MAPPING`)
4. **Détection de doublon** — un import à la même `valuationDate` sur le même compte remplace le précédent plutôt que de s'ajouter

### 9.8 Impact sur le modèle de données

Deux tables à ajouter en V2 :

```mermaid
erDiagram
    ACCOUNT ||--o{ IMPORT_BATCH : "imports"
    IMPORT_BATCH ||--o{ HOLDING : "produit"
    ASSET_MAPPING }o--|| ASSET_CLASS : "résout vers"

    IMPORT_BATCH {
        string id PK
        string accountId FK
        string parserId
        string sourceFilename
        date valuationDate
        decimal totalImported
        decimal totalDeclared
        enum status "DRAFT|VALIDE|REJETE"
        datetime createdAt
    }

    ASSET_MAPPING {
        string id PK
        string sourceLabel "libellé brut du relevé"
        string isin "nullable"
        string assetClassId FK
        datetime learnedAt
    }
```

**Ce que ça implique pour la V1 :** rien à faire, sauf ne pas supprimer `HOLDING` du schéma sous prétexte qu'une seule ligne par compte suffit. La table existe dès la V1 avec un holding unique par compte manuel ; l'import viendra simplement en créer plusieurs.

### 9.9 Cadence d'usage cible

| Fréquence | Action |
|---|---|
| Mensuel | Saisie manuelle globale (5 min) — suffit pour le patrimoine net |
| Trimestriel | Import de relevés détaillés (15 min) — met à jour l'allocation réelle |
| Annuel | Recalage des crédits sur les relevés de prêt |

L'import n'a pas vocation à être mensuel : les relevés détaillés ne sont souvent disponibles qu'au trimestre, et l'allocation d'actifs ne bouge pas assez vite pour justifier plus.

---

## Chapitre 10 — Roadmap V2

| # | Fonctionnalité | Déclencheur | Statut (03/12/2026) |
|---|---|---|---|
| V2.1 | Import CSV/PDF de relevés (AV, PEA) — **spécifié au chapitre 9** | Si tu veux le détail des lignes, pas juste la valeur globale | ⏳ À faire |
| V2.2 | Valorisation auto des lignes titres via API cours (ISIN) | Si tu détailles les holdings | ✅ Livré (scraping Boursorama EUR + frais courants + PRU) |
| V2.3 | Passage à Powens/Bridge via l'EURL | Si tu veux l'auto sur AV/PEA | ⏳ À faire (optionnel) |
| V2.4 | Module immobilier (biens, valorisation, lien avec SCI) | Lien avec ton portefeuille existant | ✅ Livré (`/biens` + Estima + `/autres-actifs`) |
| V2.5 | Budget prévisionnel et enveloppes | Si l'usage dérive vers le pilotage de dépenses | ✅ Livré (`/budget` + `/recurrents`) |
| V2.6 | Projections de patrimoine (scénarios) | Pour la stratégie patrimoniale long terme | ✅ Livré (`/projection` 3 scénarios + frais) |
| V2.7 | Export comptable pour l'EURL / la SCI | Si utile au-delà du suivi | ⏳ À faire |

---

## Chapitre 11 — Plan d'implémentation

Découpage en lots validables un par un.

| Lot | Contenu | Critère de validation |
|---|---|---|
| **L1** | Setup projet, schéma Prisma, seed des catégories et classes d'actifs | `prisma migrate` passe, base peuplée |
| **L2** | Auth NextAuth mono-user + layout de base | Connexion fonctionnelle, routes protégées |
| **L3** | CRUD comptes manuels + saisie de valorisation | Saisie d'un PEA, historique visible |
| **L4a** | Moteur crédits : amortissable + in fine + dégressif | Échéanciers conformes à un tableau bancaire réel |
| **L4b** | Phases : différés (total/partiel) et paliers | Différé partiel vérifié sur un prêt réel |
| **L4c** | Événements : pause, modulation, remb. anticipé, recalage | Régénération correcte, passé figé |
| **L4d** | Écran de simulation | Surcoût d'une pause calculé juste |
| **L5** | Calculs patrimoine net + dashboard statique | Chiffre juste sur données manuelles seules |
| **L6** | Intégration GoCardless — flow de connexion | Une banque connectée, comptes créés |
| **L7** | Sync soldes + transactions + cron quotidien | Transactions remontées, snapshots quotidiens |
| **L8** | Gestion des consentements (expiration, reconnexion) | Reconnexion sans perte d'historique |
| **L9** | Catégorisation + détection transferts internes | Flux mensuels cohérents |
| **L10** | Vues de répartition + graphiques | Dashboard complet |

**Recommandation d'ordre :** commencer par L1→L5 (tout le manuel) avant de toucher à GoCardless. Tu auras un outil déjà utile, et l'intégration API viendra enrichir une structure déjà validée plutôt que de la piloter.

---

## Chapitre 12 — Décisions d'architecture V1 (tranchées)

1. **Consolidation perso/pro** — ✅ **Tranché :** vues `Consolidé`, `Personnel` et `Professionnel` (EURL + SCI) avec sélecteur sur le dashboard, le budget et la projection.
2. **Compte courant d'associé** — ✅ **Tranché (pour la V1) :** enum `COMPTE_COURANT_ASSOCIE` conservé dans le schéma, logique créance/dette perso↔société reportée (non implémentée en V1).
3. **Profondeur d'historique** — ✅ **Tranché :** démarrage sur l'historique renvoyé par la banque sans reconstitution pré-90 jours (la reconstitution par import CSV relève de V2.1).
4. **Fréquence de sync** — ✅ **Tranché :** synchronisation quotidienne via Vercel Cron (`/api/cron/sync` à 06h00 UTC) + bouton de synchronisation manuelle sur la fiche compte.
5. **Multi-devise** — ✅ **Tranché :** `EUR` uniquement (`currency = "EUR"` figé).
