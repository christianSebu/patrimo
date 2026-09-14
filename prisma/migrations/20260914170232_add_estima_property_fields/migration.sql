-- CreateEnum
CREATE TYPE "EstimaPropertyType" AS ENUM ('APPARTEMENT', 'MAISON');

-- CreateEnum
CREATE TYPE "EstimaPropertyCondition" AS ENUM ('NEUF', 'BON_ETAT', 'A_RENOVER');

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "dpeClass" TEXT,
ADD COLUMN     "estimaCondition" "EstimaPropertyCondition",
ADD COLUMN     "estimaPropertyType" "EstimaPropertyType",
ADD COLUMN     "floor" INTEGER,
ADD COLUMN     "hasElevator" BOOLEAN,
ADD COLUMN     "hasOutdoor" BOOLEAN,
ADD COLUMN     "hasParking" BOOLEAN,
ADD COLUMN     "rooms" INTEGER,
ADD COLUMN     "surface" DOUBLE PRECISION;
