-- Repair the btc-anchor-poller schedule.
--
-- The original job (migration 20260819074217) posts with no apikey and no
-- Authorization header, so the API gateway rejects every call before the
-- function runs: no pending .ots proof has been polled since the job was
-- created, and December's anchor submissions are still 'pending' weeks
-- after the calendars attested them. The key below is the project's
-- PUBLIC anon key -- the same value already published in vite.config.ts
-- for the browser client. It grants nothing beyond public reads; the
-- poller performs its writes with the service role inside the function,
-- and supabase/config.toml now also sets verify_jwt = false for it, like
-- every other scheduled function in this project.

SELECT cron.unschedule('btc-anchor-poller') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'btc-anchor-poller');

SELECT cron.schedule(
  'btc-anchor-poller',
  '*/10 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://qhtntebpcribjiwrdtdd.supabase.co/functions/v1/btc-anchor-poller',
    headers := '{"Content-Type": "application/json", "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFodG50ZWJwY3JpYmppd3JkdGRkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIyMTUxNTgsImV4cCI6MjA4Nzc5MTE1OH0.XdHR4S7-MtNHa8WUfHxWtCBrofr68k1qIXIOGnsZoXc", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFodG50ZWJwY3JpYmppd3JkdGRkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIyMTUxNTgsImV4cCI6MjA4Nzc5MTE1OH0.XdHR4S7-MtNHa8WUfHxWtCBrofr68k1qIXIOGnsZoXc"}'::jsonb,
    body := '{"source":"cron"}'::jsonb
  );
  $$
);
