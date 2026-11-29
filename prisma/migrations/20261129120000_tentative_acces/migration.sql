-- CreateTable
CREATE TABLE "TentativeAcces" (
    "id" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TentativeAcces_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TentativeAcces_cle_createdAt_idx" ON "TentativeAcces"("cle", "createdAt");

