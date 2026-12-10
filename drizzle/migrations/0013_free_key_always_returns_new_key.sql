CREATE OR REPLACE FUNCTION public.provision_free_managed_key(p_user_id uuid, p_tier text, p_key_hash text, p_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_limit integer; v_id uuid; v_used integer; v_replaced integer;
BEGIN
  IF p_tier NOT IN ('pro','ultra') THEN RAISE EXCEPTION 'Invalid managed tier'; END IF;
  IF p_user_id IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invalid key request'; END IF;
  v_limit := CASE p_tier WHEN 'pro' THEN 2000 ELSE 20000 END;
  PERFORM pg_advisory_xact_lock(hashtext('notary_key:' || p_user_id::text));
  SELECT coalesce(max(daily_used),0) INTO v_used FROM public.notary_api_keys
    WHERE user_id=p_user_id AND (last_reset AT TIME ZONE 'UTC')::date=(now() AT TIME ZONE 'UTC')::date;
  UPDATE public.notary_api_keys SET revoked=true
    WHERE user_id=p_user_id AND revoked=false AND daily_limit <> -1;
  GET DIAGNOSTICS v_replaced = ROW_COUNT;
  INSERT INTO public.notary_api_keys(user_id,api_key_hash,name,tier,daily_limit,daily_used,last_reset)
    VALUES(p_user_id,p_key_hash,left(p_name,80),p_tier,v_limit,v_used,now()) RETURNING id INTO v_id;
  RETURN jsonb_build_object('existing',false,'key_id',v_id,'replaced',v_replaced);
END $$;
REVOKE ALL ON FUNCTION public.provision_free_managed_key(uuid,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_free_managed_key(uuid,text,text,text) TO service_role;