-- AlterTable
ALTER TABLE "User" ADD COLUMN "plusUntil" TIMESTAMP(3);
-- Anyone already on Plus gets a month from today
UPDATE "User" SET "plusUntil" = NOW() + INTERVAL '30 days' WHERE "plusActive" = true;
