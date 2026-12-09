-- AlterTable
ALTER TABLE "AuthUser" ADD COLUMN     "codesSecours" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "reinitEmpreinte" TEXT,
ADD COLUMN     "reinitExpire" TIMESTAMP(3),
ADD COLUMN     "totpActif" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "totpDernierPas" INTEGER,
ADD COLUMN     "totpSecret" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "AuthUser_reinitEmpreinte_key" ON "AuthUser"("reinitEmpreinte");

