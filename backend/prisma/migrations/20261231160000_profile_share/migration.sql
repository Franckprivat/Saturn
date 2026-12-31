-- Partage du profil : lien stable réinitialisable et carte de contact dans les discussions
ALTER TYPE "MessageType" ADD VALUE 'PROFILE';

-- AlterTable
ALTER TABLE "user" ADD COLUMN "shareToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "user_shareToken_key" ON "user"("shareToken");
