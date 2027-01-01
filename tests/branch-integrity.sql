-- All fixtures live in a subtransaction which deliberately rolls back.
DO $$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
 m uuid:=gen_random_uuid(); m2 uuid:=gen_random_uuid(); employee uuid:=gen_random_uuid();
 actor uuid; ord uuid:=gen_random_uuid(); receipt uuid:=gen_random_uuid(); j jsonb; denied boolean; n integer;
BEGIN
 SELECT user_id INTO actor FROM public.user_roles WHERE role='admin' LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Owner required for integrity tests'; END IF;
 BEGIN
 INSERT INTO public.branches(id,name,code,orders_enabled) VALUES(a,'QA A',a::text,true),(b,'QA B',b::text,true),(c,'QA C',c::text,true);
 INSERT INTO public.staff(user_id,email,display_name,role,branch_id,is_active) VALUES(m,'qa-a@example.invalid','QA A','order_manager',a,true),(m2,'qa-b@example.invalid','QA B','order_manager',b,true),(employee,'qa-e@example.invalid','QA E','order_manager',a,true);
 INSERT INTO public.staff_permissions(user_id,permission) VALUES(employee,'orders'),(employee,'kitchen'),(employee,'banks');
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
 j:=public.assign_branch_manager_atomic(a,m,actor,NULL); IF (j->>'ok')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'Assignment failed: %',j; END IF;
 j:=public.assign_branch_manager_atomic(b,m,actor,NULL); IF (j->>'ok')::boolean IS DISTINCT FROM true OR (SELECT manager_user_id FROM public.branches WHERE id=a) IS NOT NULL OR (SELECT branch_id FROM public.staff WHERE user_id=m)<>b THEN RAISE EXCEPTION 'Manager transfer failed'; END IF;
 j:=public.assign_branch_manager_atomic(b,m2,actor,NULL); IF (SELECT role FROM public.staff WHERE user_id=m)='branch_manager' OR EXISTS(SELECT 1 FROM public.staff_permissions WHERE user_id=m AND permission='staff') THEN RAISE EXCEPTION 'Replaced manager kept management'; END IF;
 PERFORM public.assign_branch_manager_atomic(b,NULL,actor,NULL); IF (SELECT role FROM public.staff WHERE user_id=m2)='branch_manager' THEN RAISE EXCEPTION 'Removed manager retained role'; END IF;
 j:=public.copy_menu_from_main_branch(c); SELECT count(*) INTO n FROM public.product_options WHERE branch_id=c; IF (j->>'ok')::boolean IS DISTINCT FROM true OR (j->>'options')::integer<>n THEN RAISE EXCEPTION 'Menu options count wrong: % versus %',j,n; END IF;
 j:=public.delete_branch_atomic(c,actor,NULL); IF (j->>'ok')::boolean IS DISTINCT FROM true OR EXISTS(SELECT 1 FROM public.branches WHERE id=c) THEN RAISE EXCEPTION 'Atomic empty-branch deletion failed'; END IF;
 j:=public.delete_branch_atomic(b,actor,NULL); IF (j->>'ok')::boolean IS TRUE THEN RAISE EXCEPTION 'Deleted branch with staff'; END IF;
 PERFORM set_config('request.jwt.claims','{}',true);
 INSERT INTO public.orders(id,order_number,customer_name,phone,order_type,total,subtotal,discount,status,payment_status,branch_id)
 SELECT gen_random_uuid(),'QA-'||a::text||'-'||g,'QA','0000000000','takeaway',10,12,2,'completed','confirmed',a FROM generate_series(1,1105) g;
 INSERT INTO public.orders(id,order_number,customer_name,phone,order_type,total,status,payment_status,branch_id) VALUES(ord,'QA-'||ord,'QA','0000000000','takeaway',20,'awaiting_verification','pending_review',a);
 INSERT INTO public.payment_receipts(id,order_id,payer_name,phone,amount,payment_method,file_path,file_type,status) VALUES(receipt,ord,'QA','0000000000',20,'QA','qa/'||receipt,'image/png','pending_review');
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',employee,'role','authenticated')::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 j:=public.admin_branch_report(a,'1970-01-01'); IF (j->>'completedCount')::integer<>1105 OR (j->>'netSales')::numeric<>11050 THEN RAISE EXCEPTION 'Aggregate truncated or wrong: %',j; END IF;
 denied:=false; BEGIN PERFORM public.admin_branch_report(b,'1970-01-01'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Cross-branch report allowed'; END IF;
 denied:=false; BEGIN PERFORM public.admin_branch_report(NULL,'1970-01-01'); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Employee can read legacy orders'; END IF;
 IF EXISTS(SELECT 1 FROM public.staff WHERE user_id=m2) THEN RAISE EXCEPTION 'Employee sees other staff'; END IF;
 denied:=false; BEGIN UPDATE public.orders SET payment_status='confirmed' WHERE id=ord; EXCEPTION WHEN insufficient_privilege THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Orders employee changed payment'; END IF;
 denied:=false; BEGIN PERFORM public.review_receipt_atomic(receipt,true,''); EXCEPTION WHEN OTHERS THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'Orders employee reviewed receipt'; END IF;
 INSERT INTO public.bank_accounts(bank_name,branch_id,is_active) VALUES('QA unauthorized',a,false); -- must be rejected
 RAISE EXCEPTION 'Employee inserted bank account';
 EXCEPTION WHEN insufficient_privilege THEN
   -- The intentionally denied bank insertion rolls back every fixture above.
   NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.branches WHERE id IN(a,b,c)) THEN RAISE EXCEPTION 'Test fixtures not rolled back'; END IF;
 RAISE NOTICE 'Branch isolation, aggregate >1000 rows, manager lifecycle, menu copy, deletion and payment-denial checks passed; all fixtures rolled back';
END $$;
