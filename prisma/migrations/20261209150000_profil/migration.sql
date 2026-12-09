-- AlterTable
ALTER TABLE "AuthUser" ADD COLUMN     "nom" TEXT,
ADD COLUMN     "prenom" TEXT,
ADD COLUMN     "telephone" TEXT;


-- Nom existant découpé au premier espace : « Prénom Nom… ».
UPDATE "AuthUser"
SET "prenom" = split_part(trim("name"), ' ', 1),
    "nom" = NULLIF(trim(substring(trim("name") from position(' ' in trim("name")) + 1)), '')
WHERE "name" IS NOT NULL AND position(' ' in trim("name")) > 0;
