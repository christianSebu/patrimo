-- Alerte « virement reçu » (toutes les entrées d'argent).
ALTER TABLE "ReglagesAlertes" ADD COLUMN     "virementsRecus" BOOLEAN NOT NULL DEFAULT true;
