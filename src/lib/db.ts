import type { PoolConfig } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Prisma 7 requires an explicit driver adapter — no more implicit connection
// from just the datasource URL. Singleton pattern to survive Next.js dev
// hot-reload without exhausting Postgres connections.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Passer connectionString tel quel à `pg` déclenche systématiquement
// l'avertissement de dépréciation de pg-connection-string dès que
// sslmode=prefer|require|verify-ca est présent dans l'URL — que `ssl` soit
// aussi fourni à côté ou non (testé : ssl explicite ne le supprime pas,
// pg-connection-string parse la chaîne inconditionnellement). Seul moyen de
// l'éviter : ne jamais lui passer de connectionString — champs de connexion
// éclatés à la place, ssl fourni séparément. Même comportement réel (TLS
// avec vérification du certificat, ce que 'require' fait déjà aujourd'hui).
// sslmode=disable : Postgres local sans TLS (installation Docker, README).
export function poolConfigFromUrl(databaseUrl: string): PoolConfig {
  const url = new URL(databaseUrl);
  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    ssl: url.searchParams.get("sslmode") === "disable" ? false : { rejectUnauthorized: true },
  };
}

// Sans DATABASE_URL (clone neuf, tests des fonctions pures), le module se
// charge quand même : seul un accès à la base lève une erreur explicite.
export function creerPrisma(databaseUrl: string | undefined): PrismaClient {
  if (databaseUrl) return new PrismaClient({ adapter: new PrismaPg(poolConfigFromUrl(databaseUrl)) });
  return new Proxy({} as PrismaClient, {
    get() {
      throw new Error("DATABASE_URL manquante : copiez .env.example en .env et renseignez la base (voir README).");
    },
  });
}

export const prisma = globalForPrisma.prisma ?? creerPrisma(process.env.DATABASE_URL);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
