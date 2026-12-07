CREATE OR REPLACE FUNCTION public.guard_apex_api_key()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE v_active integer; v_used integer;
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := auth.uid();
    PERFORM pg_advisory_xact_lock(hashtext('apex_api_key:' || NEW.user_id::text));
    SELECT count(*) INTO v_active FROM public.apex_api_keys WHERE user_id = NEW.user_id AND revoked = false;
    IF v_active >= 1 THEN RAISE EXCEPTION 'only one active key allowed; revoke the existing key first'; END IF;
    SELECT coalesce(sum(daily_used), 0) INTO v_used FROM public.apex_api_keys
      WHERE user_id = NEW.user_id AND last_reset > now() - interval '24 hours';
    NEW.tier := 'free';
    NEW.daily_limit := 1000;
    NEW.daily_used := LEAST(v_used, 1000);
    NEW.last_reset := now();
    NEW.revoked := false;
    NEW.last_used_at := NULL;
    IF NEW.key_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'invalid key hash'; END IF;
    IF length(coalesce(NEW.name, '')) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'invalid key name'; END IF;
    IF NOT (NEW.scopes <@ ARRAY['notarize:write','verify:read','sync:read','sync:write','ledger:read']::text[]) THEN
      NEW.scopes := ARRAY(SELECT s FROM unnest(NEW.scopes) s WHERE s = ANY (ARRAY['notarize:write','verify:read','sync:read','sync:write','ledger:read']));
    END IF;
    RETURN NEW;
  END IF;
  NEW.id := OLD.id; NEW.user_id := OLD.user_id; NEW.key_hash := OLD.key_hash; NEW.prefix := OLD.prefix;
  NEW.scopes := OLD.scopes; NEW.tier := OLD.tier; NEW.daily_limit := OLD.daily_limit;
  NEW.daily_used := OLD.daily_used; NEW.last_reset := OLD.last_reset;
  NEW.last_used_at := OLD.last_used_at; NEW.created_at := OLD.created_at;
  NEW.revoked := OLD.revoked OR NEW.revoked;
  IF length(coalesce(NEW.name, '')) NOT BETWEEN 1 AND 80 THEN NEW.name := OLD.name; END IF;
  RETURN NEW;
END $function$;