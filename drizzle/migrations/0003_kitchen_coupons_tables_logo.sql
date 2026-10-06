ALTER TABLE public.cafe_settings ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS table_number text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS subtotal numeric;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS discount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS promo_code text;

CREATE TABLE public.promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  kind text NOT NULL DEFAULT 'percent',
  value numeric NOT NULL,
  expires_at timestamptz,
  max_uses integer,
  uses integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT promo_kind CHECK (kind IN ('percent','fixed')),
  CONSTRAINT promo_value CHECK (value > 0 AND (kind <> 'percent' OR value <= 90))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promo_codes TO authenticated;
GRANT ALL ON public.promo_codes TO service_role;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "promo staff all" ON public.promo_codes FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(),'discounts')) WITH CHECK (public.has_permission(auth.uid(),'discounts'));

DROP POLICY IF EXISTS "orders staff read" ON public.orders;
CREATE POLICY "orders staff read" ON public.orders FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(),'orders') OR public.has_permission(auth.uid(),'payments') OR public.has_permission(auth.uid(),'kitchen'));
DROP POLICY IF EXISTS "orders staff write" ON public.orders;
CREATE POLICY "orders staff write" ON public.orders FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(),'orders') OR public.has_permission(auth.uid(),'payments') OR public.has_permission(auth.uid(),'kitchen'))
  WITH CHECK (public.has_permission(auth.uid(),'orders') OR public.has_permission(auth.uid(),'payments') OR public.has_permission(auth.uid(),'kitchen'));
DROP POLICY IF EXISTS "items staff read" ON public.order_items;
CREATE POLICY "items staff read" ON public.order_items FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(),'orders') OR public.has_permission(auth.uid(),'payments') OR public.has_permission(auth.uid(),'kitchen'));

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN others THEN NULL; END $$;