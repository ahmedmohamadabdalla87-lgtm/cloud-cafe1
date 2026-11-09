ALTER TABLE public.cafe_settings ADD COLUMN orders_enabled boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.guard_order_availability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  accepting boolean;
BEGIN
  SELECT orders_enabled INTO accepting FROM public.cafe_settings WHERE id = 1 FOR SHARE;
  IF accepting IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'استقبال الطلبات متوقف حالياً، يرجى المحاولة لاحقاً' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_order_availability() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER orders_require_open_cafe BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_order_availability();