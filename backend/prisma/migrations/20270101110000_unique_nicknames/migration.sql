-- Le pseudo sert désormais aussi d'identifiant de connexion (avec l'e-mail) :
-- il doit être unique, sans tenir compte de la casse, et ne pas contenir « @ ».
-- Migration de données seulement : l'unicité est ensuite vérifiée par
-- l'application (inscription, modification du profil).

-- Un « @ » ferait prendre le pseudo pour une adresse e-mail
UPDATE "user" SET "nickname" = replace("nickname", '@', '_') WHERE "nickname" LIKE '%@%';

-- Pseudo manquant : partie de l'e-mail avant « @ »
UPDATE "user" SET "nickname" = split_part("email", '@', 1)
WHERE "nickname" IS NULL OR btrim("nickname") = '';

-- Doublons : le plus ancien compte garde le pseudo, les suivants reçoivent un numéro
-- (« jean », « jean2 », « jean3 »…)
WITH ranked AS (
  SELECT "id", row_number() OVER (PARTITION BY lower(btrim("nickname")) ORDER BY "createdAt", "id") AS rn
  FROM "user"
)
UPDATE "user" u
SET "nickname" = btrim(u."nickname") || ranked.rn::text
FROM ranked
WHERE u."id" = ranked."id" AND ranked.rn > 1;
