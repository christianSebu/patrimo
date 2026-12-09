-- CreateTable
CREATE TABLE "Participation" (
    "id" TEXT NOT NULL,
    "societeId" TEXT NOT NULL,
    "detenteurId" TEXT NOT NULL,
    "pourcentage" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "Participation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Participation_societeId_detenteurId_key" ON "Participation"("societeId", "detenteurId");

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_societeId_fkey" FOREIGN KEY ("societeId") REFERENCES "Owner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_detenteurId_fkey" FOREIGN KEY ("detenteurId") REFERENCES "Owner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

