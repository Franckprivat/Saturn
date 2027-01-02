-- Clé d'envoi tirée par l'appli : un nouvel essai après un délai dépassé
-- renvoie le message déjà créé au lieu d'en créer un second.
-- Colonne facultative : les messages existants (NULL) ne sont pas concernés.

-- AlterTable
ALTER TABLE "Message" ADD COLUMN     "clientId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Message_senderId_clientId_key" ON "Message"("senderId", "clientId");
