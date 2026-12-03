-- AlterTable
ALTER TABLE "Loan" ADD COLUMN     "otherAssetId" TEXT;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_otherAssetId_fkey" FOREIGN KEY ("otherAssetId") REFERENCES "OtherAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
