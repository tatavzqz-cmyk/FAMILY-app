-- Caseritos: revisa cada 5 minutos si hay recordatorios para mandar.
-- Pegalo en Supabase > SQL Editor y tocá "Run" (después de crear la función "recordatorios").
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule(
  'caseritos-recordatorios',
  '*/5 * * * *',
  $$ select net.http_post(
       url := 'https://kstsvevrotxovdkhezoh.supabase.co/functions/v1/recordatorios',
       headers := '{"Content-Type":"application/json"}'::jsonb,
       body := '{}'::jsonb
     ) $$
);
