-- CreateTable
CREATE TABLE "OtherAsset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "acquisitionDate" DATE,
    "acquisitionValue" DECIMAL(18,2),
    "currentValue" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastValuedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtherAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtherAssetValuation" (
    "id" TEXT NOT NULL,
    "otherAssetId" TEXT NOT NULL,
    "valuationDate" DATE NOT NULL,
    "value" DECIMAL(18,2) NOT NULL,
    "source" "BalanceSource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtherAssetValuation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OtherAsset_ownerId_idx" ON "OtherAsset"("ownerId");

-- CreateIndex
CREATE INDEX "OtherAssetValuation_otherAssetId_valuationDate_idx" ON "OtherAssetValuation"("otherAssetId", "valuationDate");

-- CreateIndex
CREATE UNIQUE INDEX "OtherAssetValuation_otherAssetId_valuationDate_key" ON "OtherAssetValuation"("otherAssetId", "valuationDate");

-- AddForeignKey
ALTER TABLE "OtherAsset" ADD CONSTRAINT "OtherAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Owner"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OtherAssetValuation" ADD CONSTRAINT "OtherAssetValuation_otherAssetId_fkey" FOREIGN KEY ("otherAssetId") REFERENCES "OtherAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
