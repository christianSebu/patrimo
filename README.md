# Patrimo

Agrégateur patrimonial personnel (Finary-like), mono-utilisateur (EUR uniquement). Voir [spec-patrimo-v1.md](./spec-patrimo-v1.md) pour la spécification complète et l'état d'avancement.

Stack : Next.js 16 (App Router) + React 19 + TypeScript, Prisma 7 + PostgreSQL (Neon), Tailwind CSS 4, Recharts, NextAuth v5 (Credentials), Enable Banking (DSP2), Estima, Resend.

## Setup local

```bash
npm install
```

### Base de données

Neon (Postgres managé), même base en dev et en prod pour l'instant. `DATABASE_URL` dans `.env` (jamais commitée) pointe dessus.

> Le Postgres local embarqué (`npx prisma dev`) a été essayé puis abandonné : déconnexions fréquentes en cours de session (`ECONNREFUSED`, `Connection terminated unexpectedly`). Ne pas y revenir sans bonne raison.

```bash
npx prisma migrate deploy   # applique les migrations en attente (jamais migrate dev sur Neon — voir note ci-dessous)
npx prisma db seed          # peuple catégories + classes d'actifs + détenteurs
```

**Pour une nouvelle migration de schéma :** `prisma migrate dev` fonctionne normalement sur un vrai Postgres comme Neon (contrairement à l'ancien setup local). L'écrire, puis `npx prisma migrate deploy` pour l'appliquer.

### Développement

```bash
npm run dev      # serveur de dev sur http://localhost:3000
npm run build    # build de production
npm test         # tests unitaires (tsx --test sur src/lib/**/*.test.ts)
npm run lint     # eslint
npx tsc --noEmit # vérification des types
```

## Périmètre couvert

- **Patrimoine consolidé / séparé** : vues `Consolidé`, `Personnel` et `Professionnel` (`EURL`, `SCI`).
- **Actifs** : comptes bancaires synchronisés via Enable Banking (DSP2), comptes d'épargne et placements manuels (`PEA`, `PEA-PME`, `CTO`, `Assurance-vie`, `PER`), valorisation des positions ISIN via Boursorama (cours EUR, PRU/plus-values, frais courants), wallets crypto self-custody (`BTC`, `ETH`, `SOL`, `XRP`), immobilier physique (valorisation mensuelle via Estima) et autres actifs.
- **Passif** : crédits (`amortissable`, `in fine`, `paliers`, `dégressif`), différés, événements de cycle de vie (pause, modulation, remboursement anticipé, révision de taux, recalage), comparateur amortissable / in fine, liaison à un bien ou autre actif.
- **Budget & Stratégie** : transactions catégorisées par règles regex (avec `montantMax` optionnel), détection de virements internes et d'abonnements récurrents, plafonds mensuels, projection multi-scénarios à 10/20 ans (avec impact des frais), partage de transactions en lecture seule pour l'appli de gestion locative (`GET /api/transactions`).

## Notes d'architecture

- Prisma 7 requiert un driver adapter explicite (`@prisma/adapter-pg`) — voir `src/lib/db.ts` pour le client singleton (compatible hot-reload Next.js en dev).
- Le client généré sort dans `src/generated/prisma` (exclu de git, régénéré par `npx prisma generate`).
- Auth mono-utilisateur par email + mot de passe (`scrypt`, limitation de débit par IP hashée via `TentativeAcces`) et vérification de session systématique (`exigerSession()`) dans les Server Actions.
- Décisions d'architecture V1 (consolidation perso/pro, multi-devise, compte courant d'associé, etc.) : voir le bloc « État » et le chapitre 12 de `spec-patrimo-v1.md`.
