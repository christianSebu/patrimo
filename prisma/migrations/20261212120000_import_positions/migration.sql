-- Import CSV des positions (#50) : réglages par compte et historique des imports.
ALTER TABLE "Account" ADD COLUMN "importPositions" JSONB;

CREATE TABLE "ImportPortefeuille" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "nomFichier" TEXT NOT NULL,
    "nbLignes" INTEGER NOT NULL,
    "etat" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ImportPortefeuille_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ImportPortefeuille_accountId_createdAt_idx" ON "ImportPortefeuille"("accountId", "createdAt");
ALTER TABLE "ImportPortefeuille" ADD CONSTRAINT "ImportPortefeuille_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
