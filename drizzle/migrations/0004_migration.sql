ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS access_token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(24),'hex');
DROP POLICY IF EXISTS "settings public read" ON public.cafe_settings;
CREATE POLICY "settings public read" ON public.cafe_settings FOR SELECT TO anon, authenticated USING (id = 1);
DROP POLICY IF EXISTS "gal public read" ON public.gallery;
CREATE POLICY "gal public read" ON public.gallery FOR SELECT TO anon, authenticated USING (image_url <> '');