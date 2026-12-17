-- Players host games and collect the shares themselves.
ALTER TABLE "Game" ADD COLUMN "hostWallet" TEXT,
ADD COLUMN "hostAccount" TEXT,
ADD COLUMN "hostWhatsapp" TEXT;

ALTER TABLE "Game" ADD CONSTRAINT "Game_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Venues now post slots, not games: an open venue game nobody has joined becomes a posted slot.
UPDATE "Slot" SET "status" = 'posted'
WHERE "id" IN (
  SELECT g."slotId" FROM "Game" g JOIN "User" u ON u."id" = g."creatorId"
  WHERE g."status" = 'open' AND u."role" = 'VENUE'
    AND NOT EXISTS (SELECT 1 FROM "GamePlayer" p WHERE p."gameId" = g."id")
);
UPDATE "Game" g SET "status" = 'cancelled'
FROM "User" u
WHERE u."id" = g."creatorId" AND g."status" = 'open' AND u."role" = 'VENUE'
  AND NOT EXISTS (SELECT 1 FROM "GamePlayer" p WHERE p."gameId" = g."id");

-- Slots after midnight on the 7th day could be created twice (fixed in lib/slots.ts). Keep the oldest
-- of each court + start time; remove copies nothing points to.
DELETE FROM "Slot" s
WHERE EXISTS (SELECT 1 FROM "Slot" o WHERE o."courtId" = s."courtId" AND o."startsAt" = s."startsAt" AND o."id" < s."id")
  AND NOT EXISTS (SELECT 1 FROM "Game" g WHERE g."slotId" = s."id")
  AND NOT EXISTS (SELECT 1 FROM "Booking" b WHERE b."slotId" = s."id");
