ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS theme_primary text,
  ADD COLUMN IF NOT EXISTS theme_deep text,
  ADD COLUMN IF NOT EXISTS theme_accent text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'branches_theme_primary_hex_chk'
  ) THEN
    ALTER TABLE public.branches
      ADD CONSTRAINT branches_theme_primary_hex_chk
      CHECK (theme_primary IS NULL OR theme_primary ~* '^#[0-9a-f]{6}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'branches_theme_deep_hex_chk'
  ) THEN
    ALTER TABLE public.branches
      ADD CONSTRAINT branches_theme_deep_hex_chk
      CHECK (theme_deep IS NULL OR theme_deep ~* '^#[0-9a-f]{6}$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'branches_theme_accent_hex_chk'
  ) THEN
    ALTER TABLE public.branches
      ADD CONSTRAINT branches_theme_accent_hex_chk
      CHECK (theme_accent IS NULL OR theme_accent ~* '^#[0-9a-f]{6}$');
  END IF;
END $$;
