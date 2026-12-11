-- Composition des ETF et des fonds par ISIN (#48, étape 2), en cache.
CREATE TABLE "CompositionValeur" (
    "isin" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "pays" JSONB NOT NULL DEFAULT '[]',
    "secteurs" JSONB NOT NULL DEFAULT '[]',
    "majLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompositionValeur_pkey" PRIMARY KEY ("isin")
);
