-- Détenteurs : Personnel + sociétés créées par l'utilisateur.
ALTER TYPE "OwnerType" ADD VALUE 'SARL';
ALTER TYPE "OwnerType" ADD VALUE 'SASU';
ALTER TYPE "OwnerType" ADD VALUE 'SAS';
ALTER TYPE "OwnerType" ADD VALUE 'EI';
ALTER TYPE "OwnerType" ADD VALUE 'AUTRE';

-- Le nom affiché d'une société devient son nom (ex-« nom légal »).
UPDATE "Owner" SET "name" = "legalName" WHERE "legalName" IS NOT NULL AND "type" <> 'PERSONNEL';

ALTER TABLE "Owner" DROP COLUMN "legalName";
