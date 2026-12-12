-- Colonnes nommées d'après GoCardless, qui stockent les identifiants Enable Banking.
-- Renommage (et non suppression + ajout, que proposait le diff) : les valeurs sont gardées.
ALTER TABLE "Connection" RENAME COLUMN "requisitionId" TO "sessionId";
ALTER TABLE "Connection" RENAME COLUMN "agreementId" TO "authorizationId";

-- Type de compte « compte courant d'associé » : jamais traité à part, aucun compte en base.
-- Échoue (sans rien modifier) si un compte de ce type a été créé entre-temps.
BEGIN;
CREATE TYPE "AccountType_new" AS ENUM ('COMPTE_COURANT', 'LIVRET_A', 'LDDS', 'LEP', 'CEL', 'PEL', 'LIVRET_BANCAIRE', 'PEA', 'PEA_PME', 'CTO', 'ASSURANCE_VIE', 'PER_INDIVIDUEL', 'PER_ENTREPRISE', 'COMPTE_COURANT_SOCIETE', 'CRYPTO');
ALTER TABLE "Account" ALTER COLUMN "accountType" TYPE "AccountType_new" USING ("accountType"::text::"AccountType_new");
ALTER TYPE "AccountType" RENAME TO "AccountType_old";
ALTER TYPE "AccountType_new" RENAME TO "AccountType";
DROP TYPE "AccountType_old";
COMMIT;
