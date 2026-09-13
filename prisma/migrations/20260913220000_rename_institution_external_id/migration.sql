-- Renomme la colonne (préservation des données, pas un drop+add) : le
-- fournisseur DSP2 a changé (GoCardless Bank Account Data → Enable Banking),
-- le nom générique "externalId" survit à un futur changement de fournisseur.
ALTER TABLE "Institution" RENAME COLUMN "gocardlessId" TO "externalId";
