-- AlterTable
ALTER TABLE "AuthUser" DROP COLUMN "emailVerified",
ADD COLUMN     "passwordHash" TEXT;

-- DropTable
DROP TABLE "AuthVerificationToken";

