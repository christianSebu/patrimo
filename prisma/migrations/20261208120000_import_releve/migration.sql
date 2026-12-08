-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "importCsv" JSONB;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "importReleveId" TEXT;

-- CreateTable
CREATE TABLE "ImportReleve" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "nomFichier" TEXT NOT NULL,
    "nbOperations" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportReleve_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ImportReleve_accountId_createdAt_idx" ON "ImportReleve"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "Transaction_importReleveId_idx" ON "Transaction"("importReleveId");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_importReleveId_fkey" FOREIGN KEY ("importReleveId") REFERENCES "ImportReleve"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportReleve" ADD CONSTRAINT "ImportReleve_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

