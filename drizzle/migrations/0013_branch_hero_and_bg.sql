ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS theme_bg text,
  ADD COLUMN IF NOT EXISTS hero_image_url text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'branches_theme_bg_hex_chk'
  ) THEN
    ALTER TABLE public.branches
      ADD CONSTRAINT branches_theme_bg_hex_chk
      CHECK (theme_bg IS NULL OR theme_bg ~* '^#[0-9a-f]{6}$');
  END IF;
END $$;
