ALTER TABLE public.order_items ADD COLUMN serving_type public.order_type;
UPDATE public.order_items i SET serving_type = o.order_type FROM public.orders o WHERE o.id = i.order_id;
ALTER TABLE public.payment_receipts ADD COLUMN transaction_reference text;
ALTER TABLE public.payment_receipts ADD COLUMN file_sha256 text;
CREATE UNIQUE INDEX receipts_reference_unique ON public.payment_receipts (transaction_reference) WHERE transaction_reference IS NOT NULL;
CREATE UNIQUE INDEX receipts_file_unique ON public.payment_receipts (file_sha256) WHERE file_sha256 IS NOT NULL;
CREATE OR REPLACE FUNCTION public.guard_receipt_identity() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.transaction_reference IS DISTINCT FROM OLD.transaction_reference OR NEW.file_sha256 IS DISTINCT FROM OLD.file_sha256 THEN
      RAISE EXCEPTION 'Receipt identity cannot be changed';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.file_sha256 IS NOT NULL THEN
    PERFORM id FROM public.orders WHERE id = NEW.order_id AND status NOT IN ('completed', 'cancelled') AND payment_status <> 'confirmed' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Order cannot accept receipts'; END IF;
    IF NEW.transaction_reference IS NULL OR NEW.transaction_reference !~ '^[A-Z0-9]{3,80}$' OR NEW.file_sha256 !~ '^[a-f0-9]{64}$' THEN
      RAISE EXCEPTION 'Invalid receipt identity';
    END IF;
    UPDATE public.orders SET status = 'awaiting_verification', payment_status = 'pending_review', rejection_reason = NULL WHERE id = NEW.order_id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER receipts_guard_identity BEFORE INSERT OR UPDATE ON public.payment_receipts FOR EACH ROW EXECUTE FUNCTION public.guard_receipt_identity();
CREATE OR REPLACE FUNCTION public.guard_item_serving_type() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE parent_type public.order_type;
BEGIN
 SELECT order_type INTO parent_type FROM public.orders WHERE id = NEW.order_id;
 NEW.serving_type := CASE WHEN parent_type = 'takeaway' THEN 'takeaway'::public.order_type ELSE COALESCE(NEW.serving_type, parent_type) END;
 IF NEW.serving_type NOT IN ('dine_in', 'takeaway') AND parent_type <> 'delivery' THEN RAISE EXCEPTION 'Invalid serving type'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER items_guard_serving_type BEFORE INSERT OR UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.guard_item_serving_type();