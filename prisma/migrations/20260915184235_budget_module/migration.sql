-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "includeInBudget" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Owner" ADD COLUMN     "monthlyIncome" DECIMAL(18,2);
