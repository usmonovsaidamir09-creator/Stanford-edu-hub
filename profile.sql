-- Profil tahrirlash uchun (Supabase SQL Editor'da bir marta Run qiling)
alter table hub_profiles add column if not exists display_name text;
alter table hub_profiles add column if not exists avatar text;

create or replace function hub_set_profile(p_name text, p_avatar text)
returns void language sql security definer set search_path=public as $$
  update hub_profiles set
    display_name = left(nullif(trim(p_name),''),40),
    avatar = case
      when p_avatar = '' then null
      when p_avatar like 'data:image/jpeg;base64,%' and length(p_avatar) < 80000 then p_avatar
      else avatar end
  where id = auth.uid()
$$;
revoke execute on function hub_set_profile(text,text) from public, anon;
grant execute on function hub_set_profile(text,text) to authenticated;
