CREATE TABLE IF NOT EXISTS public.branch_invite_codes (
  branch_id uuid PRIMARY KEY REFERENCES public.branches(id) ON DELETE CASCADE,
  code text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- منع تكرار نفس الرمز بين فرعين (دون حساسية لحالة الأحرف)
CREATE UNIQUE INDEX IF NOT EXISTS branch_invite_codes_code_upper_idx
  ON public.branch_invite_codes (upper(trim(code)));

ALTER TABLE public.branch_invite_codes ENABLE ROW LEVEL SECURITY;

-- حجب القراءة والكتابة المباشرة من المتصفح (الوصول عبر دوال الخادم فقط)
REVOKE ALL ON TABLE public.branch_invite_codes FROM anon, authenticated;

-- نقل الرمز القديم (إن وُجد) إلى الفرع الرئيسي
INSERT INTO public.branch_invite_codes (branch_id, code)
SELECT b.id, upper(trim(s.code))
FROM public.branches b
JOIN public.staff_invitation_settings s ON s.id = 1
WHERE b.is_main = true
  AND s.code IS NOT NULL
  AND trim(s.code) <> ''
ON CONFLICT (branch_id) DO NOTHING;
