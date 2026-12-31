-- 1) منع ارتباط نفس المدير بفرعين في نفس الوقت على مستوى قاعدة البيانات
CREATE UNIQUE INDEX IF NOT EXISTS branches_unique_manager_idx
  ON public.branches (manager_user_id)
  WHERE manager_user_id IS NOT NULL;

-- 2) إصلاح عدّاد خيارات المنتجات عند نسخ المنيو من الفرع الرئيسي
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
  step_opts int := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'نسخ المنيو متاح للمالك فقط' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO main_id FROM public.branches WHERE is_main = true LIMIT 1;
  IF main_id IS NULL OR main_id = _target_branch_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'فرع غير صالح للنسخ');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.branches WHERE id = _target_branch_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'الفرع المستهدف غير موجود');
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

      GET DIAGNOSTICS step_opts = ROW_COUNT;
      copied_opts := copied_opts + step_opts;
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

REVOKE ALL ON FUNCTION public.copy_menu_from_main_branch(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.copy_menu_from_main_branch(uuid) TO authenticated;

-- 3) تعيين أو إزالة أو نقل مدير الفرع داخل معاملة SQL واحدة
CREATE OR REPLACE FUNCTION public.assign_branch_manager_atomic(
  _branch_id uuid,
  _manager_user_id uuid,
  _actor_id uuid DEFAULT NULL,
  _actor_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_branch public.branches%ROWTYPE;
  v_old_manager_id uuid;
  v_prev_branch_id uuid;
  v_staff_active boolean;
  v_staff_role text;
  v_actor uuid := COALESCE(auth.uid(), _actor_id);
  v_actor_email text := COALESCE(auth.jwt()->>'email', _actor_email);
  v_manager_perms text[] := ARRAY[
    'orders', 'kitchen', 'payments', 'staff', 'products',
    'discounts', 'banks', 'content', 'settings', 'logs'
  ];
  v_perm text;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'تعيين أو إزالة مدير الفرع متاح للمالك فقط' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_branch
  FROM public.branches
  WHERE id = _branch_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'الفرع غير موجود');
  END IF;

  v_old_manager_id := v_branch.manager_user_id;

  IF _manager_user_id IS NOT NULL THEN
    SELECT is_active, role, branch_id
      INTO v_staff_active, v_staff_role, v_prev_branch_id
    FROM public.staff
    WHERE user_id = _manager_user_id
    FOR UPDATE;

    IF NOT FOUND OR v_staff_active IS DISTINCT FROM true THEN
      RETURN jsonb_build_object('ok', false, 'error', 'الموظف غير موجود أو غير مفعّل');
    END IF;

    -- فك ارتباط هذا الموظف من أي فرع آخر كان يديره سابقاً لمنع إدارة فرعين معاً
    UPDATE public.branches
    SET manager_user_id = NULL, updated_at = now()
    WHERE manager_user_id = _manager_user_id
      AND id <> _branch_id;

    -- تحديث بيانات الموظف إلى الفرع الجديد ودور مدير الفرع
    UPDATE public.staff
    SET branch_id = _branch_id,
        role = 'branch_manager'
    WHERE user_id = _manager_user_id;

    -- ضبط صلاحيات مدير الفرع (دون المساس بجدول user_roles)
    DELETE FROM public.staff_permissions WHERE user_id = _manager_user_id;
    FOREACH v_perm IN ARRAY v_manager_perms LOOP
      INSERT INTO public.staff_permissions (user_id, permission)
      VALUES (_manager_user_id, v_perm);
    END LOOP;
  END IF;

  -- تحديث مدير الفرع الحالي
  UPDATE public.branches
  SET manager_user_id = _manager_user_id,
      updated_at = now()
  WHERE id = _branch_id;

  -- عند إزالة المدير القديم أو استبداله: خفض دوره وإلغاء صلاحية إدارة الموظفين
  -- فقط إذا لم يعد مديراً لأي فرع آخر، ودون المساس بأي دور في user_roles
  IF v_old_manager_id IS NOT NULL
     AND v_old_manager_id IS DISTINCT FROM _manager_user_id
     AND NOT EXISTS (
       SELECT 1 FROM public.branches
       WHERE manager_user_id = v_old_manager_id
         AND id <> _branch_id
     )
  THEN
    UPDATE public.staff
    SET role = CASE WHEN role = 'branch_manager' THEN 'order_manager' ELSE role END
    WHERE user_id = v_old_manager_id;

    DELETE FROM public.staff_permissions
    WHERE user_id = v_old_manager_id
      AND permission = 'staff';
  END IF;

  INSERT INTO public.activity_log (
    actor_id, actor_email, action, entity, entity_id, branch_id, details
  )
  VALUES (
    v_actor,
    v_actor_email,
    CASE WHEN _manager_user_id IS NULL THEN 'إزالة مدير فرع' ELSE 'تعيين/نقل مدير فرع' END,
    'branches',
    _branch_id::text,
    _branch_id,
    jsonb_build_object(
      'branch', v_branch.name,
      'previous_manager_user_id', v_old_manager_id,
      'manager_user_id', _manager_user_id,
      'previous_staff_branch_id', v_prev_branch_id
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'previous_manager_user_id', v_old_manager_id,
    'manager_user_id', _manager_user_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.assign_branch_manager_atomic(uuid, uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_branch_manager_atomic(uuid, uuid, uuid, text) TO authenticated;

-- 4) حذف الفرع بالكامل داخل معاملة SQL واحدة (أي فشل يلغي كل الحذف تلقائياً)
CREATE OR REPLACE FUNCTION public.delete_branch_atomic(
  _branch_id uuid,
  _actor_id uuid DEFAULT NULL,
  _actor_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_branch public.branches%ROWTYPE;
  v_orders_count bigint := 0;
  v_staff_count bigint := 0;
  v_actor uuid := COALESCE(auth.uid(), _actor_id);
  v_actor_email text := COALESCE(auth.jwt()->>'email', _actor_email);
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_owner(auth.uid()) THEN
    RAISE EXCEPTION 'حذف الفروع متاح للمالك فقط' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_branch
  FROM public.branches
  WHERE id = _branch_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'الفرع غير موجود');
  END IF;

  IF v_branch.is_main THEN
    RETURN jsonb_build_object('ok', false, 'error', 'لا يمكن حذف الفرع الرئيسي');
  END IF;

  SELECT count(*) INTO v_orders_count FROM public.orders WHERE branch_id = _branch_id;
  SELECT count(*) INTO v_staff_count FROM public.staff WHERE branch_id = _branch_id;

  IF v_orders_count > 0 OR v_staff_count > 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error', format(
        'لا يمكن حذف هذا الفرع لوجود %s طلب و %s موظف مرتبطين به. أوقف الفرع أو انقل الموظفين أولاً.',
        v_orders_count, v_staff_count
      )
    );
  END IF;

  DELETE FROM public.product_options
  WHERE branch_id = _branch_id
     OR product_id IN (SELECT id FROM public.products WHERE branch_id = _branch_id);

  DELETE FROM public.products WHERE branch_id = _branch_id;
  DELETE FROM public.categories WHERE branch_id = _branch_id;
  DELETE FROM public.bank_accounts WHERE branch_id = _branch_id;
  DELETE FROM public.promo_codes WHERE branch_id = _branch_id;
  DELETE FROM public.cafe_tables WHERE branch_id = _branch_id;
  DELETE FROM public.gallery WHERE branch_id = _branch_id;
  DELETE FROM public.reviews WHERE branch_id = _branch_id;
  DELETE FROM public.branch_invite_codes WHERE branch_id = _branch_id;
  DELETE FROM public.branch_settings WHERE branch_id = _branch_id;

  UPDATE public.activity_log SET branch_id = NULL WHERE branch_id = _branch_id;

  DELETE FROM public.branches WHERE id = _branch_id;

  INSERT INTO public.activity_log (
    actor_id, actor_email, action, entity, entity_id, branch_id, details
  )
  VALUES (
    v_actor,
    v_actor_email,
    'حذف فرع',
    'branches',
    _branch_id::text,
    NULL,
    jsonb_build_object('name', v_branch.name, 'code', v_branch.code)
  );

  RETURN jsonb_build_object('ok', true, 'name', v_branch.name, 'code', v_branch.code);
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_branch_atomic(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_branch_atomic(uuid, uuid, text) TO authenticated;
