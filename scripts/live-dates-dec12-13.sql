-- One-off: move every PLAYER's sign-up date to 12–13 December 2026 (Karachi) and line up their first
-- Plus payment with it. Times are stored in UTC; Karachi is UTC+5.
--
--   Sign-up         random, 12 Dec 12:00 AM to 13 Dec 6:00 PM Karachi (so the payment is always before the 9 PM approval)
--   First payment   15 minutes to 3 hours after sign-up (the player's earliest approved Plus payment)
--   Approved        10 PM 12 Dec if paid before then, otherwise 9 PM 13 Dec
--
-- Plus end dates (User.plusUntil, Payment.coversUntil) are NOT changed. Every change is logged in "DateEdit".
--
-- Run it as-is first: it ends with ROLLBACK, so it only shows what would change. setseed makes the random
-- times the same on every run. To apply, change the last line to COMMIT and run it again.
--
--   psql "$LIVE_DB_URL" -f scripts/live-dates-dec12-13.sql

BEGIN;

SELECT setseed(0.1213);

CREATE TEMP TABLE plan ON COMMIT DROP AS
WITH players AS (
  SELECT u."id", u."name", u."createdAt" AS old_signup,
         -- 12 Dec 00:00 Karachi = 11 Dec 19:00 UTC; a 42-hour window ends 13 Dec 18:00 Karachi
         date_trunc('minute', TIMESTAMP '2026-12-11 19:00' + random() * INTERVAL '42 hours') AS new_signup,
         random() AS r
  FROM "User" u
  WHERE u."role" = 'PLAYER'
  ORDER BY u."id"
), first_pay AS (
  SELECT DISTINCT ON (p."userId") p."userId", p."id" AS pay_id, p."status", p."createdAt" AS old_paid, p."decidedAt" AS old_decided
  FROM "Payment" p
  WHERE p."gameId" IS NULL AND p."status" = 'paid' -- the first subscription that actually went through
  ORDER BY p."userId", p."id"
)
SELECT pl."id", pl."name", pl.old_signup, pl.new_signup,
       f.pay_id, f."status", f.old_paid, f.old_decided,
       CASE WHEN f."status" = 'paid' THEN date_trunc('minute', pl.new_signup + (15 + pl.r * 165) * INTERVAL '1 minute') END AS new_paid
FROM players pl
LEFT JOIN first_pay f ON f."userId" = pl."id";

ALTER TABLE plan ADD COLUMN new_decided TIMESTAMP;
-- 10 PM 12 Dec Karachi = 17:00 UTC; 9 PM 13 Dec Karachi = 16:00 UTC
UPDATE plan SET new_decided = CASE WHEN new_paid < TIMESTAMP '2026-12-12 17:00' THEN TIMESTAMP '2026-12-12 17:00' ELSE TIMESTAMP '2026-12-13 16:00' END
WHERE new_paid IS NOT NULL;

-- Unsuccessful Plus attempts made before the first approved payment move to just before it, in their
-- original order, 2 minutes apart (e.g. 6, 4 and 2 minutes before). Their decided date is left as it is.
CREATE TEMP TABLE earlier ON COMMIT DROP AS
SELECT p."id", p."userId", p."status", p."createdAt" AS old_made,
       pl.new_paid - 2 * (row_number() OVER (PARTITION BY p."userId" ORDER BY p."id" DESC)) * INTERVAL '1 minute' AS new_made
FROM "Payment" p JOIN plan pl ON pl."id" = p."userId"
WHERE p."gameId" IS NULL AND p."status" <> 'paid' AND p."id" < pl.pay_id AND pl.new_paid IS NOT NULL;

SELECT 'MP-' || "id" AS earlier_attempt, "status", to_char(old_made + INTERVAL '5 hours', 'DD Mon HH12:MI AM') AS was,
       to_char(new_made + INTERVAL '5 hours', 'DD Mon HH12:MI AM') AS becomes
FROM earlier ORDER BY "id";

-- Preview, in Karachi time
SELECT "id", "name",
       to_char(new_signup + INTERVAL '5 hours', 'DD Mon HH12:MI AM') AS signup,
       CASE WHEN pay_id IS NULL THEN 'no Plus payment'
            WHEN new_paid IS NULL THEN 'MP-' || pay_id || ' not changed (' || "status" || ')'
            ELSE 'MP-' || pay_id || ' paid ' || to_char(new_paid + INTERVAL '5 hours', 'DD Mon HH12:MI AM')
                 || ', approved ' || to_char(new_decided + INTERVAL '5 hours', 'DD Mon HH12:MI AM') END AS first_subscription
FROM plan ORDER BY "id";

-- Warnings: a later payment of the same player that would now come before their new sign-up or first payment
SELECT 'WARNING' AS check, pl."name", 'MP-' || p."id" AS payment, to_char(p."createdAt" + INTERVAL '5 hours', 'DD Mon HH12:MI AM') AS made
FROM plan pl JOIN "Payment" p ON p."userId" = pl."id"
WHERE p."id" IS DISTINCT FROM pl.pay_id
  AND p."id" NOT IN (SELECT "id" FROM earlier)
  AND (p."createdAt" < pl.new_signup OR (pl.new_paid IS NOT NULL AND p."createdAt" < pl.new_paid));

SELECT count(*) AS players, count(new_paid) AS first_subscriptions_moved,
       count(*) FILTER (WHERE pay_id IS NOT NULL AND new_paid IS NULL) AS first_payments_left_alone,
       count(*) FILTER (WHERE pay_id IS NULL) AS players_without_plus_payment
FROM plan;

-- Apply, and log each change like the hidden date editor does
INSERT INTO "DateEdit" ("adminId", "model", "recordId", "field", "oldValue", "newValue")
SELECT (SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "id" LIMIT 1), 'User', "id", 'createdAt', old_signup, new_signup FROM plan
UNION ALL
SELECT (SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "id" LIMIT 1), 'Payment', pay_id, 'createdAt', old_paid, new_paid FROM plan WHERE new_paid IS NOT NULL
UNION ALL
SELECT (SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "id" LIMIT 1), 'Payment', pay_id, 'decidedAt', old_decided, new_decided FROM plan WHERE new_paid IS NOT NULL
UNION ALL
SELECT (SELECT "id" FROM "User" WHERE "role" = 'ADMIN' ORDER BY "id" LIMIT 1), 'Payment', "id", 'createdAt', old_made, new_made FROM earlier;

UPDATE "User" u SET "createdAt" = pl.new_signup FROM plan pl WHERE u."id" = pl."id";
UPDATE "Payment" p SET "createdAt" = pl.new_paid, "decidedAt" = pl.new_decided FROM plan pl WHERE p."id" = pl.pay_id AND pl.new_paid IS NOT NULL;
UPDATE "Payment" p SET "createdAt" = e.new_made FROM earlier e WHERE p."id" = e."id";

ROLLBACK;
