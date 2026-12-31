-- L'ancien code permanent de chaque communauté (Community.inviteToken) était
-- renvoyé à tous les membres et n'expirait jamais : il contournait la durée,
-- le quota et la désactivation des liens d'invitation.
-- On le convertit en lien d'invitation ordinaire (même jeton, donc les codes
-- déjà partagés continuent de marcher), que les admins voient dans
-- Gestion > Liens et peuvent désactiver ou régénérer. Puis on supprime la colonne.
INSERT INTO "CommunityInviteLink" ("id", "communityId", "creatorId", "token", "label", "uses", "createdAt")
SELECT gen_random_uuid()::text, c."id", c."ownerId", c."inviteToken", 'Code d''origine', 0, CURRENT_TIMESTAMP
FROM "Community" c
JOIN "user" u ON u."id" = c."ownerId"
WHERE c."inviteToken" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "CommunityInviteLink" l WHERE l."token" = c."inviteToken");

-- DropIndex
DROP INDEX IF EXISTS "Community_inviteToken_key";

-- AlterTable
ALTER TABLE "Community" DROP COLUMN "inviteToken";
