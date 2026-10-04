-- Staff
create table public.staff (
  user_id uuid primary key,
  email text not null,
  display_name text not null default '',
  role text not null default 'administrator',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.staff_permissions (
  user_id uuid not null references public.staff(user_id) on delete cascade,
  permission text not null,
  primary key (user_id, permission)
);
grant select on public.staff to authenticated;
grant select on public.staff_permissions to authenticated;
grant all on public.staff to service_role;
grant all on public.staff_permissions to service_role;
alter table public.staff enable row level security;
alter table public.staff_permissions enable row level security;

create or replace function public.has_permission(_uid uuid, _perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_uid,'admin') or exists (
    select 1 from public.staff s join public.staff_permissions p on p.user_id = s.user_id
    where s.user_id = _uid and s.is_active and p.permission = _perm)
$$;
create or replace function public.is_staff(_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(_uid,'admin') or exists (select 1 from public.staff where user_id=_uid and is_active)
$$;

create policy "staff read own or owner" on public.staff for select to authenticated
  using (user_id = auth.uid() or public.has_permission(auth.uid(),'staff'));
create policy "perm read own or owner" on public.staff_permissions for select to authenticated
  using (user_id = auth.uid() or public.has_permission(auth.uid(),'staff'));

-- Product options
create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  price numeric not null check (price >= 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.product_options to anon, authenticated;
grant insert, update, delete on public.product_options to authenticated;
grant all on public.product_options to service_role;
alter table public.product_options enable row level security;
create policy "opt public read" on public.product_options for select to anon, authenticated
  using (is_active or public.has_permission(auth.uid(),'products'));
create policy "opt write" on public.product_options for all to authenticated
  using (public.has_permission(auth.uid(),'products')) with check (public.has_permission(auth.uid(),'products'));

alter table public.order_items add column if not exists option_id uuid references public.product_options(id) on delete set null;
alter table public.order_items add column if not exists option_name text;

-- Activity log
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_email text,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select, insert on public.activity_log to authenticated;
grant all on public.activity_log to service_role;
alter table public.activity_log enable row level security;
create policy "log read" on public.activity_log for select to authenticated using (public.has_permission(auth.uid(),'logs'));
create policy "log insert" on public.activity_log for insert to authenticated with check (public.is_staff(auth.uid()) and actor_id = auth.uid());

create or replace function public.log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb := '{}'::jsonb; a text;
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  if tg_table_name = 'products' then
    if tg_op = 'INSERT' then a := 'إضافة منتج'; d := jsonb_build_object('name', new.name, 'price', new.price);
    elsif tg_op = 'DELETE' then a := 'حذف منتج'; d := jsonb_build_object('name', old.name);
    elsif new.price is distinct from old.price then a := 'تغيير سعر'; d := jsonb_build_object('name', new.name, 'from', old.price, 'to', new.price);
    else a := 'تعديل منتج'; d := jsonb_build_object('name', new.name); end if;
  elsif tg_table_name = 'orders' then
    if tg_op <> 'UPDATE' or new.status is not distinct from old.status then return new; end if;
    a := 'تغيير حالة طلب'; d := jsonb_build_object('order', new.order_number, 'from', old.status, 'to', new.status);
  elsif tg_table_name = 'payment_receipts' then
    if tg_op <> 'UPDATE' or new.status is not distinct from old.status then return new; end if;
    a := case when new.status = 'confirmed' then 'تأكيد إيصال' when new.status='rejected' then 'رفض إيصال' else 'تحديث إيصال' end;
    d := jsonb_build_object('amount', new.amount, 'reason', new.rejection_reason);
  elsif tg_table_name = 'bank_accounts' then
    a := case tg_op when 'INSERT' then 'إضافة حساب بنكي' when 'DELETE' then 'حذف حساب بنكي' else 'تعديل حساب بنكي' end;
    d := jsonb_build_object('bank', coalesce(new.bank_name, old.bank_name));
  end if;
  insert into public.activity_log(actor_id, actor_email, action, entity, entity_id, details)
  values (auth.uid(), auth.jwt()->>'email', a, tg_table_name, coalesce(new.id, old.id)::text, d);
  return coalesce(new, old);
end $$;
create trigger log_products after insert or update or delete on public.products for each row execute function public.log_change();
create trigger log_orders after update on public.orders for each row execute function public.log_change();
create trigger log_receipts after update on public.payment_receipts for each row execute function public.log_change();
create trigger log_banks after insert or update or delete on public.bank_accounts for each row execute function public.log_change();

-- Permission-based policies
drop policy if exists "prod admin write" on public.products;
create policy "prod staff write" on public.products for all to authenticated using (public.has_permission(auth.uid(),'products')) with check (public.has_permission(auth.uid(),'products'));
drop policy if exists "cat admin write" on public.categories;
create policy "cat staff write" on public.categories for all to authenticated using (public.has_permission(auth.uid(),'products')) with check (public.has_permission(auth.uid(),'products'));
drop policy if exists "orders admin" on public.orders;
create policy "orders staff read" on public.orders for select to authenticated using (public.has_permission(auth.uid(),'orders') or public.has_permission(auth.uid(),'payments'));
create policy "orders staff write" on public.orders for update to authenticated using (public.has_permission(auth.uid(),'orders') or public.has_permission(auth.uid(),'payments')) with check (public.has_permission(auth.uid(),'orders') or public.has_permission(auth.uid(),'payments'));
create policy "orders owner delete" on public.orders for delete to authenticated using (public.has_role(auth.uid(),'admin'));
drop policy if exists "items admin" on public.order_items;
create policy "items staff read" on public.order_items for select to authenticated using (public.has_permission(auth.uid(),'orders') or public.has_permission(auth.uid(),'payments'));
drop policy if exists "receipts admin" on public.payment_receipts;
create policy "receipts staff read" on public.payment_receipts for select to authenticated using (public.has_permission(auth.uid(),'payments') or public.has_permission(auth.uid(),'orders'));
create policy "receipts staff write" on public.payment_receipts for update to authenticated using (public.has_permission(auth.uid(),'payments')) with check (public.has_permission(auth.uid(),'payments'));
drop policy if exists "bank admin write" on public.bank_accounts;
create policy "bank staff write" on public.bank_accounts for all to authenticated using (public.has_permission(auth.uid(),'banks')) with check (public.has_permission(auth.uid(),'banks'));
drop policy if exists "gal admin write" on public.gallery;
create policy "gal staff write" on public.gallery for all to authenticated using (public.has_permission(auth.uid(),'content')) with check (public.has_permission(auth.uid(),'content'));
drop policy if exists "rev admin write" on public.reviews;
create policy "rev staff write" on public.reviews for all to authenticated using (public.has_permission(auth.uid(),'content')) with check (public.has_permission(auth.uid(),'content'));
drop policy if exists "settings admin update" on public.cafe_settings;
create policy "settings staff update" on public.cafe_settings for update to authenticated using (public.has_permission(auth.uid(),'settings')) with check (public.has_permission(auth.uid(),'settings'));

drop policy if exists "media admin all" on storage.objects;
create policy "media staff all" on storage.objects for all to authenticated
  using (bucket_id='media' and (public.has_permission(auth.uid(),'products') or public.has_permission(auth.uid(),'content') or public.has_permission(auth.uid(),'settings')))
  with check (bucket_id='media' and (public.has_permission(auth.uid(),'products') or public.has_permission(auth.uid(),'content') or public.has_permission(auth.uid(),'settings')));
drop policy if exists "receipts admin read" on storage.objects;
create policy "receipts staff read" on storage.objects for select to authenticated
  using (bucket_id='receipts' and (public.has_permission(auth.uid(),'payments') or public.has_permission(auth.uid(),'orders')));
