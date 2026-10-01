
create type public.app_role as enum ('admin','user');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique(user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));

-- first signed-in user may claim admin when no admin exists
create or replace function public.claim_first_admin()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.user_roles where role = 'admin') then
    return public.has_role(auth.uid(),'admin');
  end if;
  insert into public.user_roles(user_id, role) values (auth.uid(),'admin');
  return true;
end $$;
revoke execute on function public.claim_first_admin() from anon, public;
grant execute on function public.claim_first_admin() to authenticated;

create or replace function public.admin_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role='admin')
$$;
grant execute on function public.admin_exists() to anon, authenticated;

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

-- settings (single row)
create table public.cafe_settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'Cloud Café',
  name_ar text not null default 'كلاود كافيه',
  hero_title text not null default 'لحظتك تبدأ هنا',
  hero_description text not null default 'كلاود كافيه في شارع النيل بأم درمان — مساحة للاستمتاع بالمشروبات والأطعمة في أجواء مريحة.',
  about_text text not null default '',
  description text not null default '',
  phone text not null default '+249 91 262 0934',
  whatsapp text not null default '',
  address text not null default 'شارع النيل، أم درمان، السودان',
  plus_code text not null default 'MGXC+F9P',
  maps_url text not null default 'https://www.google.com/maps/search/?api=1&query=MGXC%2BF9P%2C%20Omdurman%2C%20Sudan',
  rating numeric(2,1) not null default 3.6,
  reviews_count int not null default 14,
  opening_hours text not null default '',
  instagram text not null default '',
  facebook text not null default '',
  tiktok text not null default '',
  currency text not null default 'SDG',
  updated_at timestamptz not null default now()
);
grant select on public.cafe_settings to anon, authenticated;
grant update on public.cafe_settings to authenticated;
grant all on public.cafe_settings to service_role;
alter table public.cafe_settings enable row level security;
create policy "settings public read" on public.cafe_settings for select to anon, authenticated using (true);
create policy "settings admin update" on public.cafe_settings for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger t_settings before update on public.cafe_settings for each row execute function public.touch_updated_at();
insert into public.cafe_settings(id) values (1);

-- categories
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "cat public read" on public.categories for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "cat admin write" on public.categories for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger t_cat before update on public.categories for each row execute function public.touch_updated_at();
insert into public.categories(name, sort_order) values ('القهوة',1),('المشروبات',2),('الأطعمة',3),('الحلويات',4);

-- products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text not null default '',
  price numeric(12,2) not null check (price >= 0),
  image_url text,
  is_active boolean not null default true,
  is_popular boolean not null default false,
  is_available boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant all on public.products to service_role;
alter table public.products enable row level security;
create policy "prod public read" on public.products for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "prod admin write" on public.products for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger t_prod before update on public.products for each row execute function public.touch_updated_at();

-- bank accounts
create table public.bank_accounts (
  id uuid primary key default gen_random_uuid(),
  bank_name text not null,
  account_name text not null default '',
  account_number text not null default '',
  mobile_money text not null default '',
  instructions text not null default '',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.bank_accounts to anon, authenticated;
grant insert, update, delete on public.bank_accounts to authenticated;
grant all on public.bank_accounts to service_role;
alter table public.bank_accounts enable row level security;
create policy "bank public read active" on public.bank_accounts for select to anon, authenticated using (is_active or public.has_role(auth.uid(),'admin'));
create policy "bank admin write" on public.bank_accounts for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger t_bank before update on public.bank_accounts for each row execute function public.touch_updated_at();

-- gallery
create table public.gallery (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  caption text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
grant select on public.gallery to anon, authenticated;
grant insert, update, delete on public.gallery to authenticated;
grant all on public.gallery to service_role;
alter table public.gallery enable row level security;
create policy "gal public read" on public.gallery for select to anon, authenticated using (true);
create policy "gal admin write" on public.gallery for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- reviews
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  rating int not null default 5 check (rating between 1 and 5),
  body text not null default '',
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.reviews to anon, authenticated;
grant insert, update, delete on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "rev public read" on public.reviews for select to anon, authenticated using (is_visible or public.has_role(auth.uid(),'admin'));
create policy "rev admin write" on public.reviews for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- orders
create sequence public.order_number_seq start 1001;
create type public.order_status as enum ('new','awaiting_payment','awaiting_verification','payment_confirmed','preparing','ready','completed','cancelled');
create type public.payment_status as enum ('unpaid','pending_review','confirmed','rejected');
create type public.order_type as enum ('dine_in','takeaway','delivery');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('CLD-' || nextval('public.order_number_seq')::text),
  customer_name text not null,
  phone text not null,
  order_type order_type not null,
  address text,
  delivery_notes text,
  notes text,
  total numeric(12,2) not null default 0,
  status order_status not null default 'awaiting_payment',
  payment_status payment_status not null default 'unpaid',
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update, delete on public.orders to authenticated;
grant all on public.orders to service_role;
alter table public.orders enable row level security;
create policy "orders admin" on public.orders for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger t_orders before update on public.orders for each row execute function public.touch_updated_at();
create index on public.orders(phone);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null,
  quantity int not null check (quantity > 0),
  created_at timestamptz not null default now()
);
grant select on public.order_items to authenticated;
grant all on public.order_items to service_role;
alter table public.order_items enable row level security;
create policy "items admin" on public.order_items for select to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  payer_name text not null,
  phone text not null,
  amount numeric(12,2) not null,
  bank_account_id uuid references public.bank_accounts(id) on delete set null,
  payment_method text not null,
  file_path text not null,
  file_type text not null,
  status payment_status not null default 'pending_review',
  rejection_reason text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, update, delete on public.payment_receipts to authenticated;
grant all on public.payment_receipts to service_role;
alter table public.payment_receipts enable row level security;
create policy "receipts admin" on public.payment_receipts for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
