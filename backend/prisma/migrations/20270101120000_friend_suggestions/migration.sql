-- Suggestions d'amis : personnes que l'utilisateur a choisi de ne plus voir proposées
-- CreateTable
CREATE TABLE "FriendSuggestionDismissal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "dismissedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FriendSuggestionDismissal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FriendSuggestionDismissal_userId_dismissedId_key" ON "FriendSuggestionDismissal"("userId", "dismissedId");

-- AddForeignKey
ALTER TABLE "FriendSuggestionDismissal" ADD CONSTRAINT "FriendSuggestionDismissal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FriendSuggestionDismissal" ADD CONSTRAINT "FriendSuggestionDismissal_dismissedId_fkey" FOREIGN KEY ("dismissedId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
