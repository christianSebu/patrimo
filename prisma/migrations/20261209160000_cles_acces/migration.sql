-- CreateTable
CREATE TABLE "CleAcces" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clePublique" BYTEA NOT NULL,
    "compteur" INTEGER NOT NULL,
    "transports" TEXT[],
    "nom" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "derniereUtilisation" TIMESTAMP(3),

    CONSTRAINT "CleAcces_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CleAcces_userId_idx" ON "CleAcces"("userId");

-- AddForeignKey
ALTER TABLE "CleAcces" ADD CONSTRAINT "CleAcces_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AuthUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

