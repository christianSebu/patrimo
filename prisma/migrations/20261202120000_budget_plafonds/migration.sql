-- CreateTable
CREATE TABLE "BudgetPlafond" (
    "id" TEXT NOT NULL,
    "vue" TEXT NOT NULL,
    "mois" DATE NOT NULL,
    "categoryId" TEXT NOT NULL,
    "montant" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "BudgetPlafond_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BudgetMois" (
    "id" TEXT NOT NULL,
    "vue" TEXT NOT NULL,
    "mois" DATE NOT NULL,
    "revenuAttendu" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "BudgetMois_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BudgetPlafond_vue_mois_categoryId_key" ON "BudgetPlafond"("vue", "mois", "categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "BudgetMois_vue_mois_key" ON "BudgetMois"("vue", "mois");

-- AddForeignKey
ALTER TABLE "BudgetPlafond" ADD CONSTRAINT "BudgetPlafond_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

