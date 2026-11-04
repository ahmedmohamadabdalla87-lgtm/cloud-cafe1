CREATE TABLE public.cafe_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number text NOT NULL UNIQUE,
  label text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cafe_tables TO authenticated;
GRANT ALL ON public.cafe_tables TO service_role;
ALTER TABLE public.cafe_tables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tables staff all" ON public.cafe_tables FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'settings')) WITH CHECK (public.has_permission(auth.uid(),'settings'));