-- AlterTable
ALTER TABLE "user" ADD COLUMN     "chatLockHash" TEXT;

-- AlterTable
ALTER TABLE "ConversationSetting" ADD COLUMN     "clearedAt" TIMESTAMP(3),
ADD COLUMN     "favoriteAt" TIMESTAMP(3),
ADD COLUMN     "lockedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ChatList" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatListItem" (
    "listId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatListItem_pkey" PRIMARY KEY ("listId","conversationId")
);

-- CreateIndex
CREATE INDEX "ChatList_userId_idx" ON "ChatList"("userId");

-- CreateIndex
CREATE INDEX "ChatListItem_conversationId_idx" ON "ChatListItem"("conversationId");

-- AddForeignKey
ALTER TABLE "ChatList" ADD CONSTRAINT "ChatList_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatListItem" ADD CONSTRAINT "ChatListItem_listId_fkey" FOREIGN KEY ("listId") REFERENCES "ChatList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatListItem" ADD CONSTRAINT "ChatListItem_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
