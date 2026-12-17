-- One-off, after live-dates-dec12-13.sql: recalculate every player's Plus end date from the approval
-- dates of their approved Plus payments, the same way the app does (lib/payments.ts plusEndsAt):
-- Rs 70 buys 3 days, anything else 30 days, counted from approval or from the end of time still left.
-- Sets Payment.coversUntil for each approved payment and User.plusUntil to the last one.
--
-- Runs as a preview (ROLLBACK). Change the last line to COMMIT to apply.

BEGIN;

CREATE TEMP TABLE before ON COMMIT DROP AS
SELECT "id", "name", "plusUntil" FROM "User" WHERE "role" = 'PLAYER';

DO $$
DECLARE
  u RECORD;
  p RECORD;
  ends TIMESTAMP;
BEGIN
  FOR u IN SELECT "id" FROM "User" WHERE "role" = 'PLAYER' AND EXISTS (
    SELECT 1 FROM "Payment" x WHERE x."userId" = "User"."id" AND x."gameId" IS NULL AND x."status" = 'paid' AND x."decidedAt" IS NOT NULL)
  LOOP
    ends := NULL;
    FOR p IN SELECT "id", "amount", "decidedAt" FROM "Payment"
             WHERE "userId" = u."id" AND "gameId" IS NULL AND "status" = 'paid' AND "decidedAt" IS NOT NULL
             ORDER BY "decidedAt", "id"
    LOOP
      ends := GREATEST(COALESCE(ends, p."decidedAt"), p."decidedAt")
              + CASE WHEN p."amount" = 70 THEN INTERVAL '3 days' ELSE INTERVAL '30 days' END;
      UPDATE "Payment" SET "coversUntil" = ends WHERE "id" = p."id";
    END LOOP;
    UPDATE "User" SET "plusUntil" = ends WHERE "id" = u."id";
  END LOOP;
END $$;

-- Preview, Karachi time, with whether Plus is running right now
SELECT b."name",
       to_char(b."plusUntil" + INTERVAL '5 hours', 'DD Mon HH12:MI AM') AS was,
       to_char(u."plusUntil" + INTERVAL '5 hours', 'DD Mon HH12:MI AM') AS becomes,
       CASE WHEN u."plusUntil" > (now() AT TIME ZONE 'UTC') THEN 'still on Plus' ELSE 'ended: can subscribe again' END AS now
FROM before b JOIN "User" u ON u."id" = b."id"
WHERE b."plusUntil" IS DISTINCT FROM u."plusUntil" OR u."plusUntil" IS NOT NULL
ORDER BY u."plusUntil" DESC NULLS LAST, b."name";

SELECT count(*) FILTER (WHERE u."plusUntil" > (now() AT TIME ZONE 'UTC')) AS still_on_plus,
       count(*) FILTER (WHERE u."plusUntil" <= (now() AT TIME ZONE 'UTC')) AS ended,
       count(*) FILTER (WHERE b."plusUntil" > (now() AT TIME ZONE 'UTC') AND u."plusUntil" <= (now() AT TIME ZONE 'UTC')) AS ending_because_of_this
FROM before b JOIN "User" u ON u."id" = b."id" WHERE u."plusUntil" IS NOT NULL;

ROLLBACK;
