CREATE TABLE public.staff_invitation_settings (id integer PRIMARY KEY DEFAULT 1 CHECK (id=1), code text CHECK (code IS NULL OR length(code) BETWEEN 3 AND 30));
GRANT ALL ON public.staff_invitation_settings TO service_role;
REVOKE ALL ON public.staff_invitation_settings FROM anon, authenticated;
ALTER TABLE public.staff_invitation_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.staff_invitation_settings (id,code) VALUES (1,NULL);
CREATE OR REPLACE FUNCTION public.claim_first_admin() RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT CASE WHEN auth.uid() IS NULL THEN false ELSE public.has_role(auth.uid(),'admin'::public.app_role) END $$;
REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;