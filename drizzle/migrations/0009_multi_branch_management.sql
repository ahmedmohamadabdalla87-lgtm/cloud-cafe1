-- 1) إنشاء جدول الفروع
CREATE TABLE IF NOT EXISTS public.branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  opening_hours text NOT NULL DEFAULT '',
  manager_user_id uuid NULL,
  is_main boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ضمان وجود فرع رئيسي واحد فقط
CREATE UNIQUE INDEX IF NOT EXISTS branches_single_main_idx
  ON public.branches (is_main) WHERE is_main = true;

-- 2) إدراج الفرع الرئيسي من بيانات الكافيه الحالية (إن لم يوجد)
INSERT INTO public.branches (name, code, address, phone, whatsapp, opening_hours, is_main, is_active)
SELECT
  COALESCE(NULLIF(TRIM(name_ar), ''), NULLIF(TRIM(name), ''), 'الفرع الرئيسي'),
  'MAIN',
  COALESCE(address, ''),
  COALESCE(phone, ''),
  COALESCE(whatsapp, ''),
  COALESCE(opening_hours, ''),
  true,
  true
FROM public.cafe_settings
WHERE id = 1
  AND NOT EXISTS (SELECT 1 FROM public.branches WHERE is_main = true);

-- 3) ربط الموظفين والطلبات بالفروع (دون المساس بالطلبات القديمة)
ALTER TABLE public.staff
  ADD COLUMN IF NOT EXISTS branch_id uuid NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS job_title text NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS branch_id uuid NULL REFERENCES public.branches(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS staff_branch_id_idx ON public.staff (branch_id);
CREATE INDEX IF NOT EXISTS orders_branch_id_idx ON public.orders (branch_id);

-- ربط الموظفين الحاليين بالفرع الرئيسي فقط
UPDATE public.staff
SET branch_id = (SELECT id FROM public.branches WHERE is_main = true LIMIT 1)
WHERE branch_id IS NULL;

-- الطلبات القديمة تبقى branch_id = NULL (تظهر للمالك فقط)

-- 4) دوال التحقق من الصلاحيات والفروع
CREATE OR REPLACE FUNCTION public.is_owner(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.has_role(_uid, 'admin'::public.app_role)
$$;

CREATE OR REPLACE FUNCTION public.current_user_branch_id(_uid uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT s.branch_id
  FROM public.staff s
  WHERE s.user_id = _uid AND s.is_active = true
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_branch_manager(_uid uuid, _branch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff s
    WHERE s.user_id = _uid
      AND s.is_active = true
      AND s.role = 'branch_manager'
      AND s.branch_id = _branch_id
  )
$$;

CREATE OR REPLACE FUNCTION public.can_access_branch(_uid uuid, _branch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.is_owner(_uid)
    OR (
      _branch_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.staff s
        WHERE s.user_id = _uid
          AND s.is_active = true
          AND s.branch_id = _branch_id
      )
    )
$$;

-- 5) تحديث updated_at ومنع مدير الفرع من تعديل الحقول المحمية
CREATE OR REPLACE FUNCTION public.guard_branch_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL AND NOT public.is_owner(auth.uid()) THEN
    IF NEW.code IS DISTINCT FROM OLD.code
      OR NEW.is_main IS DISTINCT FROM OLD.is_main
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.manager_user_id IS DISTINCT FROM OLD.manager_user_id
    THEN
      RAISE EXCEPTION 'غير مصرح بتعديل الحقول الإدارية للفرع' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_branch_update ON public.branches;
CREATE TRIGGER trg_guard_branch_update
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.guard_branch_update();

-- منع الموظف غير المالك من تغيير فرعه أو دوره أو حالته بنفسه
CREATE OR REPLACE FUNCTION public.guard_staff_self_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_owner(auth.uid()) THEN
    IF NEW.user_id = auth.uid() THEN
      IF NEW.branch_id IS DISTINCT FROM OLD.branch_id
        OR NEW.role IS DISTINCT FROM OLD.role
        OR NEW.is_active IS DISTINCT FROM OLD.is_active
      THEN
        RAISE EXCEPTION 'لا يمكنك تعديل فرعك أو صلاحياتك بنفسك' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_staff_self_mutation ON public.staff;
CREATE TRIGGER trg_guard_staff_self_mutation
  BEFORE UPDATE ON public.staff
  FOR EACH ROW EXECUTE FUNCTION public.guard_staff_self_mutation();

-- 6) تفعيل RLS وصلاحيات جدول الفروع
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.branches TO authenticated;

DROP POLICY IF EXISTS "branches read" ON public.branches;
CREATE POLICY "branches read" ON public.branches
  FOR SELECT TO authenticated
  USING (public.can_access_branch(auth.uid(), id));

DROP POLICY IF EXISTS "branches owner insert" ON public.branches;
CREATE POLICY "branches owner insert" ON public.branches
  FOR INSERT TO authenticated
  WITH CHECK (public.is_owner(auth.uid()));

DROP POLICY IF EXISTS "branches update" ON public.branches;
CREATE POLICY "branches update" ON public.branches
  FOR UPDATE TO authenticated
  USING (public.is_owner(auth.uid()) OR public.is_branch_manager(auth.uid(), id))
  WITH CHECK (public.is_owner(auth.uid()) OR public.is_branch_manager(auth.uid(), id));

-- 7) تحديث سياسات RLS لعزل الطلبات والأصناف والإيصالات والموظفين حسب الفرع
DROP POLICY IF EXISTS "orders staff read" ON public.orders;
CREATE POLICY "orders staff read" ON public.orders
  FOR SELECT TO authenticated
  USING (
    public.is_owner(auth.uid())
    OR (
      (public.has_permission(auth.uid(), 'orders') OR public.has_permission(auth.uid(), 'payments') OR public.has_permission(auth.uid(), 'kitchen'))
      AND public.can_access_branch(auth.uid(), branch_id)
    )
  );

DROP POLICY IF EXISTS "orders staff write" ON public.orders;
CREATE POLICY "orders staff write" ON public.orders
  FOR UPDATE TO authenticated
  USING (
    public.is_owner(auth.uid())
    OR (
      (public.has_permission(auth.uid(), 'orders') OR public.has_permission(auth.uid(), 'payments') OR public.has_permission(auth.uid(), 'kitchen'))
      AND public.can_access_branch(auth.uid(), branch_id)
    )
  )
  WITH CHECK (
    public.is_owner(auth.uid())
    OR (
      (public.has_permission(auth.uid(), 'orders') OR public.has_permission(auth.uid(), 'payments') OR public.has_permission(auth.uid(), 'kitchen'))
      AND public.can_access_branch(auth.uid(), branch_id)
    )
  );

DROP POLICY IF EXISTS "items staff read" ON public.order_items;
CREATE POLICY "items staff read" ON public.order_items
  FOR SELECT TO authenticated
  USING (
    public.is_owner(auth.uid())
    OR (
      (public.has_permission(auth.uid(), 'orders') OR public.has_permission(auth.uid(), 'payments') OR public.has_permission(auth.uid(), 'kitchen'))
      AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = order_items.order_id
          AND public.can_access_branch(auth.uid(), o.branch_id)
      )
    )
  );

DROP POLICY IF EXISTS "receipts staff read" ON public.payment_receipts;
CREATE POLICY "receipts staff read" ON public.payment_receipts
  FOR SELECT TO authenticated
  USING (
    public.is_owner(auth.uid())
    OR (
      (public.has_permission(auth.uid(), 'payments') OR public.has_permission(auth.uid(), 'orders'))
      AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = payment_receipts.order_id
          AND public.can_access_branch(auth.uid(), o.branch_id)
      )
    )
  );

DROP POLICY IF EXISTS "receipts staff write" ON public.payment_receipts;
CREATE POLICY "receipts staff write" ON public.payment_receipts
  FOR UPDATE TO authenticated
  USING (
    public.is_owner(auth.uid())
    OR (
      public.has_permission(auth.uid(), 'payments')
      AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = payment_receipts.order_id
          AND public.can_access_branch(auth.uid(), o.branch_id)
      )
    )
  )
  WITH CHECK (
    public.is_owner(auth.uid())
    OR (
      public.has_permission(auth.uid(), 'payments')
      AND EXISTS (
        SELECT 1 FROM public.orders o
        WHERE o.id = payment_receipts.order_id
          AND public.can_access_branch(auth.uid(), o.branch_id)
      )
    )
  );

DROP POLICY IF EXISTS "staff read own or owner" ON public.staff;
CREATE POLICY "staff read own or owner" ON public.staff
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_owner(auth.uid())
    OR (public.has_permission(auth.uid(), 'staff') AND public.can_access_branch(auth.uid(), branch_id))
  );

DROP POLICY IF EXISTS "perm read own or owner" ON public.staff_permissions;
CREATE POLICY "perm read own or owner" ON public.staff_permissions
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_owner(auth.uid())
    OR (
      public.has_permission(auth.uid(), 'staff')
      AND EXISTS (
        SELECT 1 FROM public.staff s
        WHERE s.user_id = staff_permissions.user_id
          AND public.can_access_branch(auth.uid(), s.branch_id)
      )
    )
  );
