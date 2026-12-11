-- Seuils de la page Diversification (#48), en % du patrimoine brut.
ALTER TABLE "ReglagesAlertes" ADD COLUMN "seuilLigne" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN "seuilBien" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN "seuilEtablissement" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN "seuilImmobilier" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN "seuilNonLiquide" INTEGER NOT NULL DEFAULT 70;
