-- Preserve existing timestamps and calendar dates; change only the three demo identities.
UPDATE "users" SET "timezone" = 'America/New_York'
WHERE "id" IN ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003');
