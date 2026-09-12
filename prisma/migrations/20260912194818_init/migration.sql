-- CreateEnum
CREATE TYPE "OwnerType" AS ENUM ('PERSONNEL', 'EURL', 'SCI');

-- CreateEnum
CREATE TYPE "ConnectionStatus" AS ENUM ('ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'ERROR', 'PENDING');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('COMPTE_COURANT', 'LIVRET_A', 'LDDS', 'LEP', 'CEL', 'PEL', 'LIVRET_BANCAIRE', 'PEA', 'PEA_PME', 'CTO', 'ASSURANCE_VIE', 'PER_INDIVIDUEL', 'PER_ENTREPRISE', 'COMPTE_COURANT_SOCIETE', 'COMPTE_COURANT_ASSOCIE');

-- CreateEnum
CREATE TYPE "FeedMode" AS ENUM ('API_SYNC', 'MANUAL');

-- CreateEnum
CREATE TYPE "FiscalEnvelope" AS ENUM ('AUCUNE', 'EPARGNE_REGLEMENTEE', 'PEA', 'ASSURANCE_VIE', 'PER', 'PROFESSIONNELLE');

-- CreateEnum
CREATE TYPE "BalanceSource" AS ENUM ('API', 'MANUAL');

-- CreateEnum
CREATE TYPE "CategoryType" AS ENUM ('REVENU', 'DEPENSE', 'EPARGNE', 'TRANSFERT');

-- CreateEnum
CREATE TYPE "AssetBucket" AS ENUM ('LIQUIDITES', 'ACTIONS', 'OBLIGATIONS', 'IMMOBILIER', 'FONDS_EURO', 'AUTRE');

-- CreateEnum
CREATE TYPE "LoanType" AS ENUM ('IMMOBILIER', 'CONSO', 'PRO', 'DECOUVERT', 'RELAIS');

-- CreateEnum
CREATE TYPE "AmortizationType" AS ENUM ('AMORTISSABLE', 'IN_FINE', 'PALIERS', 'DEGRESSIF');

-- CreateEnum
CREATE TYPE "RateType" AS ENUM ('FIXE', 'VARIABLE', 'REVISABLE_CAPE');

-- CreateEnum
CREATE TYPE "InsuranceBase" AS ENUM ('CAPITAL_INITIAL', 'CAPITAL_RESTANT_DU');

-- CreateEnum
CREATE TYPE "PhaseType" AS ENUM ('DIFFERE_TOTAL', 'DIFFERE_PARTIEL', 'AMORTISSEMENT', 'PALIER');

-- CreateEnum
CREATE TYPE "LoanEventType" AS ENUM ('PAUSE', 'MODULATION', 'REMB_ANTICIPE', 'REVISION_TAUX', 'RECALAGE');

-- CreateEnum
CREATE TYPE "PauseMode" AS ENUM ('REPORT_TOTAL', 'REPORT_PARTIEL');

-- CreateEnum
CREATE TYPE "PauseImpact" AS ENUM ('ALLONGE_DUREE', 'AUGMENTE_ECHEANCES');

-- CreateEnum
CREATE TYPE "ScheduleStatus" AS ENUM ('PREVU', 'PAYE', 'REPORTE', 'SUSPENDU');

-- CreateTable
CREATE TABLE "Owner" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "OwnerType" NOT NULL,
    "legalName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Owner_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Institution" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gocardlessId" TEXT,
    "logoUrl" TEXT,
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Institution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Connection" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "requisitionId" TEXT NOT NULL,
    "agreementId" TEXT NOT NULL,
    "consentGivenAt" TIMESTAMP(3) NOT NULL,
    "consentExpiresAt" TIMESTAMP(3) NOT NULL,
    "status" "ConnectionStatus" NOT NULL DEFAULT 'PENDING',
    "lastSyncAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Connection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "connectionId" TEXT,
    "label" TEXT NOT NULL,
    "iban" TEXT,
    "accountType" "AccountType" NOT NULL,
    "feedMode" "FeedMode" NOT NULL,
    "fiscalEnvelope" "FiscalEnvelope" NOT NULL DEFAULT 'AUCUNE',
    "currentBalance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastValuedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BalanceSnapshot" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "valuationDate" DATE NOT NULL,
    "balance" DECIMAL(18,2) NOT NULL,
    "source" "BalanceSource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BalanceSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "type" "CategoryType" NOT NULL,
    "icon" TEXT,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "externalId" TEXT,
    "bookingDate" DATE NOT NULL,
    "valueDate" DATE NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "label" TEXT NOT NULL,
    "counterparty" TEXT,
    "categoryId" TEXT,
    "isInternalTransfer" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetClass" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bucket" "AssetBucket" NOT NULL,

    CONSTRAINT "AssetClass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Holding" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "assetClassId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isin" TEXT,
    "quantity" DECIMAL(18,6),
    "unitValue" DECIMAL(18,6),
    "totalValue" DECIMAL(18,2) NOT NULL,
    "valuationDate" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Holding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Loan" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "accountId" TEXT,
    "label" TEXT NOT NULL,
    "loanType" "LoanType" NOT NULL,
    "amortizationType" "AmortizationType" NOT NULL,
    "rateType" "RateType" NOT NULL,
    "initialAmount" DECIMAL(18,2) NOT NULL,
    "remainingCapital" DECIMAL(18,2) NOT NULL,
    "interestRate" DECIMAL(7,4) NOT NULL,
    "insuranceRate" DECIMAL(7,4) NOT NULL,
    "insuranceBase" "InsuranceBase" NOT NULL,
    "startDate" DATE NOT NULL,
    "firstPaymentDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "durationMonths" INTEGER NOT NULL,
    "monthlyPayment" DECIMAL(18,2) NOT NULL,
    "lastUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastReconciledAt" TIMESTAMP(3),

    CONSTRAINT "Loan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanPhase" (
    "id" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "phaseType" "PhaseType" NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "paymentAmount" DECIMAL(18,2),
    "rateOverride" DECIMAL(7,4),
    "capitalizeInterest" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "LoanPhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanEvent" (
    "id" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "eventType" "LoanEventType" NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "endDate" DATE,
    "amount" DECIMAL(18,2),
    "newRate" DECIMAL(7,4),
    "pauseMode" "PauseMode",
    "pauseImpact" "PauseImpact",
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoanEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanSchedule" (
    "id" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "installmentNumber" INTEGER NOT NULL,
    "dueDate" DATE NOT NULL,
    "status" "ScheduleStatus" NOT NULL DEFAULT 'PREVU',
    "principalPart" DECIMAL(18,2) NOT NULL,
    "interestPart" DECIMAL(18,2) NOT NULL,
    "insurancePart" DECIMAL(18,2) NOT NULL,
    "totalPayment" DECIMAL(18,2) NOT NULL,
    "remainingAfter" DECIMAL(18,2) NOT NULL,
    "isRecalculated" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "LoanSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Institution_gocardlessId_key" ON "Institution"("gocardlessId");

-- CreateIndex
CREATE INDEX "Account_ownerId_idx" ON "Account"("ownerId");

-- CreateIndex
CREATE INDEX "Account_institutionId_idx" ON "Account"("institutionId");

-- CreateIndex
CREATE INDEX "BalanceSnapshot_accountId_valuationDate_idx" ON "BalanceSnapshot"("accountId", "valuationDate");

-- CreateIndex
CREATE UNIQUE INDEX "BalanceSnapshot_accountId_valuationDate_key" ON "BalanceSnapshot"("accountId", "valuationDate");

-- CreateIndex
CREATE INDEX "Transaction_accountId_bookingDate_idx" ON "Transaction"("accountId", "bookingDate");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_accountId_externalId_key" ON "Transaction"("accountId", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "AssetClass_name_key" ON "AssetClass"("name");

-- CreateIndex
CREATE INDEX "Holding_accountId_valuationDate_idx" ON "Holding"("accountId", "valuationDate");

-- CreateIndex
CREATE INDEX "Loan_ownerId_idx" ON "Loan"("ownerId");

-- CreateIndex
CREATE INDEX "LoanPhase_loanId_sequence_idx" ON "LoanPhase"("loanId", "sequence");

-- CreateIndex
CREATE INDEX "LoanEvent_loanId_effectiveDate_idx" ON "LoanEvent"("loanId", "effectiveDate");

-- CreateIndex
CREATE INDEX "LoanSchedule_loanId_dueDate_idx" ON "LoanSchedule"("loanId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "LoanSchedule_loanId_installmentNumber_key" ON "LoanSchedule"("loanId", "installmentNumber");

-- AddForeignKey
ALTER TABLE "Connection" ADD CONSTRAINT "Connection_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "Connection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BalanceSnapshot" ADD CONSTRAINT "BalanceSnapshot_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Holding" ADD CONSTRAINT "Holding_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Holding" ADD CONSTRAINT "Holding_assetClassId_fkey" FOREIGN KEY ("assetClassId") REFERENCES "AssetClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanPhase" ADD CONSTRAINT "LoanPhase_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanEvent" ADD CONSTRAINT "LoanEvent_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanSchedule" ADD CONSTRAINT "LoanSchedule_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
