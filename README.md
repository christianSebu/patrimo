# Patrimo

Agrégateur patrimonial personnel (Finary-like), mono-utilisateur. Voir `spec-patrimo-v1.md` pour la spécification complète.

Stack : Next.js 15 (App Router) + TypeScript, Prisma 7 + PostgreSQL (Neon), Tailwind CSS, GoCardless (DSP2).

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
npm run lint     # eslint
npx tsc --noEmit # vérification des types
```

## Notes d'architecture

- Prisma 7 requiert un driver adapter explicite (`@prisma/adapter-pg`) — voir `src/lib/db.ts` pour le client singleton (compatible hot-reload Next.js en dev).
- Le client généré sort dans `src/generated/prisma` (exclu de git, régénéré par `npx prisma generate`).
- Décisions d'architecture V1 (consolidation perso/pro, multi-devise, auth, etc.) : voir chapitre 12 de la spec et la mémoire de session associée.
