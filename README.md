# Patrimo

Agrégateur patrimonial personnel (Finary-like), mono-utilisateur. Voir `spec-patrimo-v1.md` pour la spécification complète.

Stack : Next.js 15 (App Router) + TypeScript, Prisma 7 + PostgreSQL (Neon), Tailwind CSS, GoCardless (DSP2).

## Setup local

```bash
npm install
```

### Base de données

En dev, une base Postgres locale gérée par Prisma tourne en arrière-plan :

```bash
npx prisma dev -n patrimo -d   # démarre le serveur (une fois)
npx prisma dev ls              # vérifier qu'il tourne / récupérer l'URL
npx prisma migrate dev         # appliquer le schéma
npx prisma db seed             # peupler catégories + classes d'actifs
```

`DATABASE_URL` dans `.env` pointe vers ce serveur local par défaut. **En production (Vercel), remplacer par la connection string Neon** dans les variables d'environnement Vercel — jamais commitée.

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
