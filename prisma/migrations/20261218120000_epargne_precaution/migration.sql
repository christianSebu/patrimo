-- Épargne de précaution (#58)
ALTER TABLE "Account" ADD COLUMN "inclureEpargnePrecaution" BOOLEAN;
ALTER TABLE "ReglagesAlertes" ADD COLUMN "objectifPrecaution" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN "precaution" BOOLEAN NOT NULL DEFAULT false;
