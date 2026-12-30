-- إضافة حقول التقييم وعدد التقييمات وواتساب لكل فرع
ALTER TABLE public.branch_settings
  ADD COLUMN IF NOT EXISTS rating numeric(2,1),
  ADD COLUMN IF NOT EXISTS reviews_count integer,
  ADD COLUMN IF NOT EXISTS whatsapp text NOT NULL DEFAULT '';

-- التأكد من وجود سجل إعدادات لكل فرع حالي
INSERT INTO public.branch_settings (branch_id)
SELECT b.id FROM public.branches b
ON CONFLICT (branch_id) DO NOTHING;

-- نسخ القيم الحالية من إعدادات الكافيه العامة إلى الفرع الرئيسي فقط (إذا لم تكن معبأة بعد)
UPDATE public.branch_settings bs
SET
  rating = COALESCE(bs.rating, cs.rating),
  reviews_count = COALESCE(bs.reviews_count, cs.reviews_count),
  whatsapp = CASE WHEN bs.whatsapp = '' THEN COALESCE(cs.whatsapp, '') ELSE bs.whatsapp END
FROM public.branches b
CROSS JOIN public.cafe_settings cs
WHERE bs.branch_id = b.id
  AND b.is_main = true
  AND cs.id = 1;
