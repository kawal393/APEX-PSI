CREATE TABLE public.inbound_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resend_email_id text NOT NULL UNIQUE,
  message_id text,
  from_address text NOT NULL,
  to_address text NOT NULL,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  received_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'received',
  class text,
  reply_message_id text,
  forwarded_to_operator boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inbound_emails_from_received_idx ON public.inbound_emails (from_address, received_at DESC);
CREATE INDEX inbound_emails_received_idx ON public.inbound_emails (received_at DESC, id);
GRANT SELECT ON public.inbound_emails TO authenticated;
GRANT ALL ON public.inbound_emails TO service_role;
ALTER TABLE public.inbound_emails ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read inbound emails" ON public.inbound_emails FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

CREATE TABLE public.email_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient text NOT NULL,
  subject text NOT NULL,
  flow text NOT NULL,
  resend_message_id text,
  status text NOT NULL,
  error text,
  attempt integer NOT NULL DEFAULT 1,
  drip_id uuid REFERENCES public.drip_queue(id) ON DELETE SET NULL,
  inbound_id uuid REFERENCES public.inbound_emails(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX email_sends_created_idx ON public.email_sends (created_at DESC, id);
CREATE INDEX email_sends_drip_idx ON public.email_sends (drip_id);
CREATE INDEX email_sends_inbound_idx ON public.email_sends (inbound_id);
CREATE INDEX email_sends_recipient_flow_idx ON public.email_sends (recipient, flow, created_at DESC);
GRANT SELECT ON public.email_sends TO authenticated;
GRANT ALL ON public.email_sends TO service_role;
ALTER TABLE public.email_sends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read email sends" ON public.email_sends FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));