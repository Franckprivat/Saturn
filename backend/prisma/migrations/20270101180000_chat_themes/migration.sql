-- AlterTable
ALTER TABLE "user" ADD COLUMN     "chatBubble" TEXT;

-- AlterTable
ALTER TABLE "ConversationSetting" ADD COLUMN     "themeBubble" TEXT,
ADD COLUMN     "themeWallpaper" TEXT;
