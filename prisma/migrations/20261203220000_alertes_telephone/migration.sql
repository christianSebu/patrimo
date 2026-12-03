-- CreateTable
CREATE TABLE "AbonnementPush" (
    "id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AbonnementPush_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReglagesAlertes" (
    "id" TEXT NOT NULL DEFAULT 'reglages',
    "plafonds" BOOLEAN NOT NULL DEFAULT true,
    "depenseInhabituelle" BOOLEAN NOT NULL DEFAULT true,
    "seuilDepense" DECIMAL(18,2) NOT NULL DEFAULT 300,
    "consentements" BOOLEAN NOT NULL DEFAULT true,
    "synchroEchec" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ReglagesAlertes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlerteEnvoyee" (
    "cle" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlerteEnvoyee_pkey" PRIMARY KEY ("cle")
);

-- CreateIndex
CREATE UNIQUE INDEX "AbonnementPush_endpoint_key" ON "AbonnementPush"("endpoint");

