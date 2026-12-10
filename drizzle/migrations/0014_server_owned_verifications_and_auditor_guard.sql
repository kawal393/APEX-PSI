DROP POLICY IF EXISTS "Users can insert own verifications" ON public.verification_history;
DROP POLICY IF EXISTS "Users can update own verifications" ON public.verification_history;

CREATE OR REPLACE FUNCTION public.guard_tribunal_auditor_self()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF coalesce(auth.role(), '') IN ('anon', 'authenticated') AND NEW.user_id = auth.uid() THEN
    RAISE EXCEPTION 'administrators cannot appoint themselves as auditors';
  END IF;
  IF coalesce(auth.role(), '') IN ('anon', 'authenticated') THEN
    NEW.appointed_by := auth.uid();
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_tribunal_auditor_self ON public.tribunal_auditors;
CREATE TRIGGER guard_tribunal_auditor_self BEFORE INSERT OR UPDATE ON public.tribunal_auditors
FOR EACH ROW EXECUTE FUNCTION public.guard_tribunal_auditor_self();