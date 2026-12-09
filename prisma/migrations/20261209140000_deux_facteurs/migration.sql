-- AlterTable
ALTER TABLE "AuthUser" ADD COLUMN     "codesSecours" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "totpActif" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totpDernierPas" INTEGER,
ADD COLUMN     "totpSecret" TEXT;

