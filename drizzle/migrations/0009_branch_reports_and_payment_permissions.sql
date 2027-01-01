CREATE OR REPLACE FUNCTION public.admin_branch_report(_branch_id uuid, _since timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.is_owner(auth.uid()) OR (public.can_access_branch(auth.uid(),_branch_id) AND (public.has_permission(auth.uid(),'orders') OR public.has_permission(auth.uid(),'payments') OR public.has_permission(auth.uid(),'kitchen')))) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE='42501'; END IF;
 WITH scoped AS (SELECT * FROM public.orders WHERE branch_id IS NOT DISTINCT FROM _branch_id), period AS (SELECT * FROM scoped WHERE created_at >= _since), paid AS (SELECT * FROM period WHERE status <> 'cancelled' AND (payment_status='confirmed' OR status='completed')), sellers AS (SELECT i.product_name AS name,sum(i.quantity) AS qty,sum(i.quantity*i.unit_price) AS revenue FROM public.order_items i JOIN paid o ON o.id=i.order_id GROUP BY i.product_name ORDER BY revenue DESC,i.product_name LIMIT 8)
 SELECT jsonb_build_object('totalOrdersCount',(SELECT count(*) FROM period),'completedCount',(SELECT count(*) FROM paid),'cancelledCount',(SELECT count(*) FROM period WHERE status='cancelled'),'grossSales',(SELECT coalesce(sum(coalesce(nullif(subtotal,0),total)),0) FROM paid),'totalDiscounts',(SELECT coalesce(sum(discount),0) FROM paid),'netSales',(SELECT coalesce(sum(total),0) FROM paid),'avgOrderValue',(SELECT coalesce(avg(total),0) FROM paid),'todayRevenue',(SELECT coalesce(sum(total),0) FROM period WHERE payment_status='confirmed'),'active',(SELECT count(*) FROM period WHERE status IN ('payment_confirmed','preparing','ready')),'pending',(SELECT count(*) FROM public.payment_receipts r JOIN scoped o ON o.id=r.order_id WHERE r.status='pending_review'),'counts',(SELECT coalesce(jsonb_object_agg(status,n),'{}'::jsonb) FROM (SELECT status,count(*) n FROM scoped GROUP BY status) c),'latest',(SELECT coalesce(jsonb_agg(l),'[]'::jsonb) FROM (SELECT id,order_number,customer_name,total,status,created_at FROM scoped ORDER BY created_at DESC,id DESC LIMIT 8) l),'bestSellers',(SELECT coalesce(jsonb_agg(sellers),'[]'::jsonb) FROM sellers)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_branch_report(uuid,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_branch_report(uuid,timestamptz) TO authenticated;
CREATE INDEX IF NOT EXISTS orders_branch_created_idx ON public.orders(branch_id,created_at,id);
DROP POLICY IF EXISTS "bank staff write" ON public.bank_accounts;
CREATE POLICY "bank owner write" ON public.bank_accounts FOR ALL TO authenticated USING(public.is_owner(auth.uid())) WITH CHECK(public.is_owner(auth.uid()));
CREATE POLICY "bank staff read" ON public.bank_accounts FOR SELECT TO authenticated USING(public.has_permission(auth.uid(),'banks') AND public.can_access_branch(auth.uid(),branch_id));
CREATE OR REPLACE FUNCTION public.guard_payment_update() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND (NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('payment_confirmed','awaiting_verification'))) AND NOT (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(),'payments') AND public.can_access_branch(auth.uid(),OLD.branch_id))) THEN RAISE EXCEPTION 'تغيير حالة الدفع متاح لمراجعي المدفوعات فقط' USING ERRCODE='42501'; END IF;
 IF auth.uid() IS NOT NULL AND NEW.branch_id IS DISTINCT FROM OLD.branch_id THEN RAISE EXCEPTION 'لا يمكن تغيير فرع الطلب' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER orders_guard_payment BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_payment_update();
CREATE OR REPLACE FUNCTION public.guard_receipt_review() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL THEN
  IF NOT (public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(),'payments') AND EXISTS(SELECT 1 FROM public.orders o WHERE o.id=OLD.order_id AND public.can_access_branch(auth.uid(),o.branch_id)))) THEN RAISE EXCEPTION 'غير مصرح بمراجعة الإيصال' USING ERRCODE='42501'; END IF;
  IF (to_jsonb(NEW)-ARRAY['status','reviewed_at','rejection_reason']) IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['status','reviewed_at','rejection_reason']) THEN RAISE EXCEPTION 'لا يمكن تغيير بيانات التحويل' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER receipts_guard_review BEFORE UPDATE ON public.payment_receipts FOR EACH ROW EXECUTE FUNCTION public.guard_receipt_review();
CREATE OR REPLACE FUNCTION public.review_receipt_atomic(_receipt_id uuid,_confirmed boolean,_reason text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r public.payment_receipts%ROWTYPE; o public.orders%ROWTYPE;
BEGIN
 SELECT * INTO r FROM public.payment_receipts WHERE id=_receipt_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'الإيصال غير موجود أو غير مصرح'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=r.order_id FOR UPDATE;
 IF NOT FOUND OR auth.uid() IS NULL OR NOT(public.is_owner(auth.uid()) OR (public.has_permission(auth.uid(),'payments') AND public.can_access_branch(auth.uid(),o.branch_id))) THEN RAISE EXCEPTION 'غير مصرح' USING ERRCODE='42501'; END IF;
 IF r.status <> 'pending_review' OR o.status IN ('cancelled','completed') OR o.payment_status='confirmed' THEN RAISE EXCEPTION 'لا يمكن مراجعة هذا الإيصال في الحالة الحالية'; END IF;
 IF NOT _confirmed AND length(trim(_reason))<3 THEN RAISE EXCEPTION 'يرجى كتابة سبب الرفض'; END IF;
 UPDATE public.payment_receipts SET status=CASE WHEN _confirmed THEN 'confirmed'::public.payment_status ELSE 'rejected'::public.payment_status END,reviewed_at=now(),rejection_reason=CASE WHEN _confirmed THEN NULL ELSE left(trim(_reason),300) END WHERE id=r.id;
 UPDATE public.orders SET payment_status=CASE WHEN _confirmed THEN 'confirmed'::public.payment_status ELSE 'rejected'::public.payment_status END,status=CASE WHEN _confirmed THEN 'payment_confirmed'::public.order_status ELSE 'awaiting_payment'::public.order_status END,rejection_reason=CASE WHEN _confirmed THEN NULL ELSE left(trim(_reason),300) END WHERE id=o.id;
END $$;
REVOKE ALL ON FUNCTION public.review_receipt_atomic(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_receipt_atomic(uuid,boolean,text) TO authenticated;