-- =============================================================
-- Bigasan database setup
-- Paste this whole file into Supabase → SQL Editor → Run.
-- Safe to run again: it only creates things that are missing.
-- =============================================================

-- ---------- 1. User profiles (one row per login) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._-]{3,20}$'),
  name text not null,
  role text not null check (role in ('owner', 'developer')),
  active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz
);

-- ---------- 2. Audit trail (append-only) ----------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null,
  kind text not null check (kind in (
    'signin', 'signin_failed', 'signout', 'user_created', 'password_changed',
    'password_reset', 'user_disabled', 'user_enabled')),
  detail text not null default '',
  device text not null default ''
);
create index if not exists audit_log_at_idx on public.audit_log (at desc);

-- ---------- 3. Shop records (rice, customers, sales) ----------
-- Kept as one JSON document for now, exactly like the app saves it today.
create table if not exists public.store_data (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

-- ---------- Helper checks (used by the security rules) ----------
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_developer()
returns boolean language sql stable as $$ select coalesce(public.my_role() = 'developer', false) $$;

create or replace function public.is_owner()
returns boolean language sql stable as $$ select coalesce(public.my_role() = 'owner', false) $$;

-- ---------- 4. Row Level Security: who can read/write what ----------
alter table public.profiles enable row level security;
alter table public.audit_log enable row level security;
alter table public.store_data enable row level security;

-- Profiles: you can read your own; developers can read everyone. Changes go through the
-- admin-users Edge Function or the functions below, never direct writes.
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_developer());

-- Audit trail: only developers can read. Nobody can update or delete (no policies for that).
drop policy if exists "developers read audit" on public.audit_log;
create policy "developers read audit" on public.audit_log for select to authenticated
  using (public.is_developer());

-- Shop records: owners only. Developers can't see sales, utang or stock.
drop policy if exists "owners read store" on public.store_data;
create policy "owners read store" on public.store_data for select to authenticated
  using (public.is_owner());
drop policy if exists "owners insert store" on public.store_data;
create policy "owners insert store" on public.store_data for insert to authenticated
  with check (public.is_owner());
drop policy if exists "owners update store" on public.store_data;
create policy "owners update store" on public.store_data for update to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- ---------- 5. Functions the app calls ----------

-- First-time setup check: does an account with this role exist yet? (callable before sign-in)
create or replace function public.has_role(p_role text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where role = p_role)
$$;

-- Record a failed sign-in (callable before sign-in)
create or replace function public.log_failed_signin(p_username text, p_reason text, p_device text)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_log (actor, kind, detail, device)
  values (left(coalesce(nullif(lower(trim(p_username)), ''), '(blank)'), 40), 'signin_failed', left(p_reason, 200), left(p_device, 80))
$$;

-- Record your own sign-in / sign-out / password change. The "actor" is always the signed-in
-- user, so nobody can write events in someone else's name.
create or replace function public.log_my_event(p_kind text, p_detail text, p_device text)
returns void language plpgsql security definer set search_path = public as $$
declare v_username text;
begin
  if p_kind not in ('signin', 'signout', 'password_changed') then
    raise exception 'not allowed';
  end if;
  select username into v_username from public.profiles where id = auth.uid();
  if v_username is null then raise exception 'not signed in'; end if;
  if p_kind = 'signin' then
    update public.profiles set last_sign_in_at = now() where id = auth.uid();
  elsif p_kind = 'password_changed' then
    update public.profiles set must_change_password = false where id = auth.uid();
  end if;
  insert into public.audit_log (actor, kind, detail, device)
  values (v_username, p_kind, left(p_detail, 200), left(p_device, 80));
end $$;

-- Only the functions above may be called from the app; tables are protected by the rules.
revoke all on function public.log_failed_signin(text, text, text) from public;
grant execute on function public.has_role(text) to anon, authenticated;
grant execute on function public.log_failed_signin(text, text, text) to anon, authenticated;
grant execute on function public.log_my_event(text, text, text) to authenticated;
