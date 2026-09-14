-- CreateEnum
CREATE TYPE "CryptoChain" AS ENUM ('BTC', 'ETH');

-- AlterEnum
ALTER TYPE "AccountType" ADD VALUE 'CRYPTO';

-- AlterEnum
ALTER TYPE "AssetBucket" ADD VALUE 'CRYPTO';

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "cryptoAddress" TEXT,
ADD COLUMN     "cryptoChain" "CryptoChain";

-- RenameIndex
ALTER INDEX "Institution_gocardlessId_key" RENAME TO "Institution_externalId_key";
