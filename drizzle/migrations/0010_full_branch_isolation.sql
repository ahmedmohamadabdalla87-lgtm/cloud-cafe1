-- 1) إضافة حالة استقبال الطلبات لكل فرع داخل branches
ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS orders_enabled boolean NOT NULL DEFAULT true;

UPDATE public.branches b
SET orders_enabled = COALESCE((SELECT orders_enabled FROM public.cafe_settings WHERE id = 1), true)
WHERE b.is_main = true;

-- 2) جدول إعدادات مستقل لكل فرع (مع إبقاء cafe_settings محفوظاً)
CREATE TABLE IF NOT EXISTS public.branch_settings (
  branch_id uuid PRIMARY KEY REFERENCES public.branches(id) ON DELETE CASCADE,
  hero_title text NOT NULL DEFAULT 'لحظتك تبدأ هنا',
  hero_description text NOT NULL DEFAULT '',
  about_text text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  plus_code text NOT NULL DEFAULT '',
  maps_url text NOT NULL DEFAULT '',
  instagram text NOT NULL DEFAULT '',
  facebook text NOT NULL DEFAULT '',
  tiktok text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'ج.س',
  logo_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.branch_settings (
  branch_id, hero_title, hero_description, about_text, description,
  plus_code, maps_url, instagram, facebook, tiktok, currency, logo_url
)
SELECT
  b.id, cs.hero_title, cs.hero_description, cs.about_text, cs.description,
  cs.plus_code, cs.maps_url, cs.instagram, cs.facebook, cs.tiktok, cs.currency, cs.logo_url
FROM public.branches b
CROSS JOIN public.cafe_settings cs
WHERE b.is_main = true AND cs.id = 1
ON CONFLICT (branch_id) DO NOTHING;

-- 3) إضافة branch_id لكل الجداول الأخرى
ALTER TABLE public.categories      ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.products        ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.product_options ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.bank_accounts   ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.promo_codes     ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.cafe_tables     ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.gallery         ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.reviews         ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE RESTRICT;
ALTER TABLE public.activity_log    ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL;

-- 4) ربط جميع البيانات الحالية بالفرع الرئيسي دون حذف أي بيانات
DO $$
DECLARE
  main_id uuid;
BEGIN
  SELECT id INTO main_id FROM public.branches WHERE is_main = true LIMIT 1;
  IF main_id IS NULL THEN
    RAISE EXCEPTION 'الفرع الرئيسي غير موجود';
  END IF;

  UPDATE public.categories      SET branch_id = main_id WHERE branch_id IS NULL;
  UPDATE public.products        SET branch_id = main_id WHERE branch_id IS NULL;
  UPDATE public.product_options SET branch_id = main_id WHERE branch_id IS NULL;
  UPDATE public.bank_accounts   SET branch_id = main_id WHERE branch_id IS NULL;
  UPDATE public.promo_codes     SET branch_id = main_id WHERE branch_id IS NULL;
  UPDATE public.cafe_tables     SET branch_id = main_id WHERE branch_id IS NULL;
  UPDATE public.gallery         SET branch_id = main_id WHERE branch_id IS NULL;
  UPDATE public.reviews         SET branch_id = main_id WHERE branch_id IS NULL;
END $$;

-- 5) جعل branch_id إلزامياً للجداول التشغيلية (مع بقاء orders و activity_log قابلين للـ NULL)
ALTER TABLE public.categories      ALTER COLUMN branch_id SET NOT NULL;
ALTER TABLE public.products        ALTER COLUMN branch_id SET NOT NULL;
ALTER TABLE public.product_options ALTER COLUMN branch_id SET NOT NULL;
ALTER TABLE public.bank_accounts   ALTER COLUMN branch_id SET NOT NULL;
ALTER TABLE public.promo_codes     ALTER COLUMN branch_id SET NOT NULL;
ALTER TABLE public.cafe_tables     ALTER COLUMN branch_id SET NOT NULL;
ALTER TABLE public.gallery         ALTER COLUMN branch_id SET NOT NULL;
ALTER TABLE public.reviews         ALTER COLUMN branch_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS categories_branch_idx      ON public.categories (branch_id);
CREATE INDEX IF NOT EXISTS products_branch_idx        ON public.products (branch_id);
CREATE INDEX IF NOT EXISTS product_options_branch_idx ON public.product_options (branch_id);
CREATE INDEX IF NOT EXISTS bank_accounts_branch_idx   ON public.bank_accounts (branch_id);
CREATE INDEX IF NOT EXISTS promo_codes_branch_idx     ON public.promo_codes (branch_id);
CREATE INDEX IF NOT EXISTS cafe_tables_branch_idx     ON public.cafe_tables (branch_id);
CREATE INDEX IF NOT EXISTS gallery_branch_idx         ON public.gallery (branch_id);
CREATE INDEX IF NOT EXISTS reviews_branch_idx         ON public.reviews (branch_id);
CREATE INDEX IF NOT EXISTS activity_log_branch_idx    ON public.activity_log (branch_id);

-- 6) تحديث دالة إيقاف/تشغيل الطلبات لتعمل لكل فرع بشكل مستقل
CREATE OR REPLACE FUNCTION public.guard_order_availability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  accepting boolean;
BEGIN
  IF NEW.branch_id IS NOT NULL THEN
    SELECT orders_enabled INTO accepting FROM public.branches WHERE id = NEW.branch_id FOR SHARE;
    IF accepting IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'استقبال الطلبات متوقف حالياً لهذا الفرع، يرجى المحاولة لاحقاً' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    SELECT orders_enabled INTO accepting FROM public.cafe_settings WHERE id = 1 FOR SHARE;
    IF accepting IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'استقبال الطلبات متوقف حالياً، يرجى المحاولة لاحقاً' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- 7) تحديث سجل النشاط لتسجيل branch_id تلقائياً
CREATE OR REPLACE FUNCTION public.log_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  d jsonb := '{}'::jsonb;
  a text;
  bid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RETURN COALESCE(NEW, OLD); END IF;
  bid := COALESCE(
    CASE WHEN TG_OP = 'DELETE' THEN (to_jsonb(OLD)->>'branch_id')::uuid ELSE (to_jsonb(NEW)->>'branch_id')::uuid END,
    public.current_user_branch_id(auth.uid())
  );

  IF TG_TABLE_NAME = 'products' THEN
    IF TG_OP = 'INSERT' THEN a := 'إضافة منتج'; d := jsonb_build_object('name', NEW.name, 'price', NEW.price);
    ELSIF TG_OP = 'DELETE' THEN a := 'حذف منتج'; d := jsonb_build_object('name', OLD.name);
    ELSIF NEW.price IS DISTINCT FROM OLD.price THEN a := 'تغيير سعر'; d := jsonb_build_object('name', NEW.name, 'from', OLD.price, 'to', NEW.price);
    ELSE a := 'تعديل منتج'; d := jsonb_build_object('name', NEW.name); END IF;
  ELSIF TG_TABLE_NAME = 'orders' THEN
    IF TG_OP <> 'UPDATE' OR NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
    a := 'تغيير حالة طلب'; d := jsonb_build_object('order', NEW.order_number, 'from', OLD.status, 'to', NEW.status);
  ELSIF TG_TABLE_NAME = 'payment_receipts' THEN
    IF TG_OP <> 'UPDATE' OR NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
    a := CASE WHEN NEW.status = 'confirmed' THEN 'تأكيد إيصال' WHEN NEW.status = 'rejected' THEN 'رفض إيصال' ELSE 'تحديث إيصال' END;
    d := jsonb_build_object('amount', NEW.amount, 'reason', NEW.rejection_reason);
  ELSIF TG_TABLE_NAME = 'bank_accounts' THEN
    a := CASE TG_OP WHEN 'INSERT' THEN 'إضافة حساب بنكي' WHEN 'DELETE' THEN 'حذف حساب بنكي' ELSE 'تعديل حساب بنكي' END;
    d := jsonb_build_object('bank', COALESCE(NEW.bank_name, OLD.bank_name));
  END IF;

  INSERT INTO public.activity_log(actor_id, actor_email, action, entity, entity_id, details, branch_id)
  VALUES (auth.uid(), auth.jwt()->>'email', a, TG_TABLE_NAME, COALESCE(NEW.id, OLD.id)::text, d, bid);
  RETURN COALESCE(NEW, OLD);
END $function$;

-- 8) دالة نسخ المنيو (التصنيفات + المنتجات + الخيارات) من الفرع الرئيسي إلى فرع جديد (للمالك فقط)
CREATE OR REPLACE FUNCTION public.copy_menu_from_main_branch(_target_branch_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  main_id uuid;
  cat_row record;
  prod_row record;
  new_cat_id uuid;
  new_prod_id uuid;
  copied_cats int := 0;
  copied_prods int := 0;
  copied_opts int := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'نسخ المنيو متاح للمالك فقط' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO main_id FROM public.branches WHERE is_main = true LIMIT 1;
  IF main_id IS NULL OR main_id = _target_branch_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'فرع غير صالح للنسخ');
  END IF;

  IF EXISTS (SELECT 1 FROM public.categories WHERE branch_id = _target_branch_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'هذا الفرع يحتوي بالفعل على تصنيفات');
  END IF;

  FOR cat_row IN
    SELECT * FROM public.categories WHERE branch_id = main_id ORDER BY sort_order, created_at
  LOOP
    INSERT INTO public.categories (branch_id, name, name_en, image_url, sort_order, is_active)
    VALUES (_target_branch_id, cat_row.name, cat_row.name_en, cat_row.image_url, cat_row.sort_order, cat_row.is_active)
    RETURNING id INTO new_cat_id;
    copied_cats := copied_cats + 1;

    FOR prod_row IN
      SELECT * FROM public.products WHERE branch_id = main_id AND category_id = cat_row.id ORDER BY sort_order, created_at
    LOOP
      INSERT INTO public.products (
        branch_id, category_id, name, description, price, image_url,
        is_active, is_popular, is_available, sort_order
      )
      VALUES (
        _target_branch_id, new_cat_id, prod_row.name, prod_row.description, prod_row.price, prod_row.image_url,
        prod_row.is_active, prod_row.is_popular, prod_row.is_available, prod_row.sort_order
      )
      RETURNING id INTO new_prod_id;
      copied_prods := copied_prods + 1;

      INSERT INTO public.product_options (branch_id, product_id, name, price, sort_order, is_active)
      SELECT _target_branch_id, new_prod_id, name, price, sort_order, is_active
      FROM public.product_options
      WHERE branch_id = main_id AND product_id = prod_row.id
      ORDER BY sort_order, created_at;
      GET DIAGNOSTICS copied_opts = ROW_COUNT;
    END LOOP;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'categories', copied_cats,
    'products', copied_prods,
    'options', copied_opts
  );
END;
$function$;

-- 9) السماح لمدير الفرع بتعديل orders_enabled لفرعه فقط (مع استمرار حماية code/is_main/is_active/manager_user_id)
ALTER TABLE public.branch_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.branch_settings TO authenticated;
GRANT SELECT ON public.branch_settings TO anon;

DROP POLICY IF EXISTS "branch_settings public read" ON public.branch_settings;
CREATE POLICY "branch_settings public read" ON public.branch_settings
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.branches b WHERE b.id = branch_settings.branch_id AND (b.is_active OR public.can_access_branch(auth.uid(), b.id))));

DROP POLICY IF EXISTS "branch_settings staff write" ON public.branch_settings;
CREATE POLICY "branch_settings staff write" ON public.branch_settings
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'settings') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'settings') AND public.can_access_branch(auth.uid(), branch_id)));

-- 10) سياسات العزل الكامل لباقي الجداول
-- categories
DROP POLICY IF EXISTS "cat staff write" ON public.categories;
CREATE POLICY "cat staff write" ON public.categories
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'products') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'products') AND public.can_access_branch(auth.uid(), branch_id)));

-- products
DROP POLICY IF EXISTS "prod staff write" ON public.products;
CREATE POLICY "prod staff write" ON public.products
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'products') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'products') AND public.can_access_branch(auth.uid(), branch_id)));

-- product_options
DROP POLICY IF EXISTS "opt write" ON public.product_options;
CREATE POLICY "opt write" ON public.product_options
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'products') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'products') AND public.can_access_branch(auth.uid(), branch_id)));

-- bank_accounts
DROP POLICY IF EXISTS "bank staff write" ON public.bank_accounts;
CREATE POLICY "bank staff write" ON public.bank_accounts
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'banks') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'banks') AND public.can_access_branch(auth.uid(), branch_id)));

-- promo_codes
DROP POLICY IF EXISTS "promo staff all" ON public.promo_codes;
CREATE POLICY "promo staff all" ON public.promo_codes
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'discounts') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'discounts') AND public.can_access_branch(auth.uid(), branch_id)));

-- cafe_tables
DROP POLICY IF EXISTS "tables staff all" ON public.cafe_tables;
CREATE POLICY "tables staff all" ON public.cafe_tables
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'settings') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'settings') AND public.can_access_branch(auth.uid(), branch_id)));

-- gallery
DROP POLICY IF EXISTS "gal staff write" ON public.gallery;
CREATE POLICY "gal staff write" ON public.gallery
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'content') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'content') AND public.can_access_branch(auth.uid(), branch_id)));

-- reviews
DROP POLICY IF EXISTS "rev staff write" ON public.reviews;
CREATE POLICY "rev staff write" ON public.reviews
  FOR ALL TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'content') AND public.can_access_branch(auth.uid(), branch_id)))
  WITH CHECK (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'content') AND public.can_access_branch(auth.uid(), branch_id)));

-- activity_log
DROP POLICY IF EXISTS "log read" ON public.activity_log;
CREATE POLICY "log read" ON public.activity_log
  FOR SELECT TO authenticated
  USING (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(), 'logs') AND public.can_access_branch(auth.uid(), branch_id)));
