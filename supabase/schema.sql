-- OPCG 會員功能：個人資料 + 已擁有／待買清單
-- 在 Supabase 的 SQL Editor 整段執行一次即可（可重複執行）。

-- 個人資料 --------------------------------------------------------------
create table if not exists public.profiles (
  id                 uuid primary key references auth.users on delete cascade,
  display_name       text check (char_length(display_name) <= 40),
  bio                text check (char_length(bio) <= 300),
  favorite_character text check (char_length(favorite_character) <= 40),
  avatar_url         text check (char_length(avatar_url) <= 500),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles: read own"   on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: read own"   on public.profiles for select using (auth.uid() = id);
create policy "profiles: insert own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles: update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- 新會員註冊時自動建立個人資料（帶入 Google 名稱與頭像）
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (new.id,
          left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 40),
          left(coalesce(new.raw_user_meta_data->>'avatar_url', ''), 500))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 已擁有／待買清單 ------------------------------------------------------
-- card_id = SNKRDUNK 商品編號（與網站 cards.json 的 id 相同）
create table if not exists public.collection (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  card_id    text not null check (card_id ~ '^[0-9]{1,10}$'),
  status     text not null check (status in ('owned', 'wishlist')),
  qty        int  not null default 1 check (qty between 1 and 999),
  grade      text not null default 'PSA10' check (grade in ('PSA10', 'PSA9', 'raw')),
  paid       numeric(10, 2) check (paid is null or paid >= 0),
  note       text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id, status)
);
alter table public.collection enable row level security;

drop policy if exists "collection: read own"   on public.collection;
drop policy if exists "collection: insert own" on public.collection;
drop policy if exists "collection: update own" on public.collection;
drop policy if exists "collection: delete own" on public.collection;
create policy "collection: read own"   on public.collection for select using (auth.uid() = user_id);
create policy "collection: insert own" on public.collection for insert with check (auth.uid() = user_id);
create policy "collection: update own" on public.collection for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "collection: delete own" on public.collection for delete using (auth.uid() = user_id);

-- 每位會員最多 5000 筆，避免濫用
create or replace function public.collection_limit()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.collection where user_id = new.user_id) >= 5000 then
    raise exception '收藏數量已達上限 5000 筆';
  end if;
  return new;
end $$;
drop trigger if exists collection_limit on public.collection;
create trigger collection_limit before insert on public.collection
  for each row execute function public.collection_limit();

-- updated_at 自動更新
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists collection_touch on public.collection;
create trigger collection_touch before update on public.collection for each row execute function public.touch_updated_at();

-- API 權限（只開給登入會員；實際能看到哪些列由上面的 RLS 決定）
revoke all on public.profiles, public.collection from anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.collection to authenticated;

-- 2026-11-30：加入時一併存卡名與圖片，卡片不在網站資料裡時仍能顯示
alter table public.collection add column if not exists card_name text check (char_length(card_name) <= 200);
alter table public.collection add column if not exists card_img  text check (char_length(card_img) <= 500 and card_img ~ '^https://cdn\.snkrdunk\.com/');

-- 2026-11-30：每日收藏市值紀錄（由 GitHub Actions 每天更新價格後用 secret key 寫入）
create table if not exists public.value_history (
  user_id     uuid not null references auth.users on delete cascade,
  date        date not null,
  value       numeric(14, 2) not null default 0,   -- 估計市值（有在架價格的卡）
  cost        numeric(14, 2) not null default 0,   -- 有填買入價的卡的成本
  cost_value  numeric(14, 2) not null default 0,   -- 有填買入價的卡的市值（算損益用）
  cards       int not null default 0,              -- 已擁有張數
  missing     int not null default 0,              -- 沒有在架價格、未計入市值的種數
  primary key (user_id, date)
);
alter table public.value_history enable row level security;
drop policy if exists "value_history: read own" on public.value_history;
create policy "value_history: read own" on public.value_history for select using (auth.uid() = user_id);
revoke all on public.value_history from anon, authenticated;
grant select on public.value_history to authenticated;
grant all on public.value_history to service_role;
grant select on public.collection to service_role;

-- 2026-11-30：想賣價／想收價（輸出圖片用）
alter table public.collection add column if not exists ask_price numeric(12, 2) check (ask_price is null or ask_price >= 0);
