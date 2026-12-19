-- Profil tahrirlash uchun (Supabase SQL Editor'da bir marta Run qiling)
alter table hub_profiles add column if not exists display_name text;
alter table hub_profiles add column if not exists avatar text;

create or replace function public.hub_set_profile(p_name text, p_avatar text)
returns void language sql security definer set search_path=pg_catalog, public as $$
  update public.hub_profiles set
    display_name = left(nullif(trim(p_name),''),40),
    avatar = case
      when p_avatar = '' then null
      when p_avatar like 'data:image/jpeg;base64,%' and length(p_avatar) < 80000 then p_avatar
      else avatar end
  where id = auth.uid()
$$;
revoke execute on function public.hub_set_profile(text,text) from public, anon;
grant execute on function public.hub_set_profile(text,text) to authenticated;

-- Keep the browser's Admin tab and the database's admin permission in sync.
create or replace function public.hub_is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'usmonovsaidamir09@gmail.com'
$$;
revoke all on function public.hub_is_admin() from public, anon;
grant execute on function public.hub_is_admin() to authenticated;

-- Create/update only the signed-in user's own visit row; this runs as the table owner.
create or replace function public.hub_ping()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := nullif(auth.jwt() ->> 'email', '');
begin
  if v_uid is null then raise exception 'Avval Google orqali kiring'; end if;
  insert into public.hub_profiles as hp(id, email, last_seen, visits)
  values (v_uid, v_email, now(), 1)
  on conflict (id) do update set
    email = excluded.email,
    last_seen = excluded.last_seen,
    visits = coalesce(hp.visits, 0) + 1;
end
$$;
revoke all on function public.hub_ping() from public, anon;
grant execute on function public.hub_ping() to authenticated;

-- Replace any older broad profile policies with owner/admin-only access.
alter table public.hub_profiles enable row level security;
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'hub_profiles'
  loop
    execute format('drop policy if exists %I on public.hub_profiles', p.policyname);
  end loop;
end
$$;
create policy hub_profiles_read_owner_admin
  on public.hub_profiles for select to authenticated
  using (id = auth.uid() or public.hub_is_admin());
create policy hub_profiles_admin_update
  on public.hub_profiles for update to authenticated
  using (public.hub_is_admin())
  with check (public.hub_is_admin());

revoke all on table public.hub_profiles from public, anon, authenticated;
grant select, update on table public.hub_profiles to authenticated;

notify pgrst, 'reload schema';
