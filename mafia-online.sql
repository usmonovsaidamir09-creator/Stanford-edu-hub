-- Online Mafia rooms. Hidden roles/actions are accessible only through RPCs.
create table if not exists public.hub_mafia_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid not null references auth.users(id) on delete cascade,
  phase text not null default 'lobby' check (phase in ('lobby','night','day','ended_city','ended_mafia')),
  round_no integer not null default 0 check (round_no >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hub_mafia_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.hub_mafia_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  role text check (role is null or role in ('Mafia','Fuqaro')),
  alive boolean not null default true,
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create table if not exists public.hub_mafia_actions (
  room_id uuid not null references public.hub_mafia_rooms(id) on delete cascade,
  round_no integer not null,
  phase text not null check (phase in ('night','day')),
  actor_id uuid not null references public.hub_mafia_players(id) on delete cascade,
  target_id uuid not null references public.hub_mafia_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, round_no, phase, actor_id)
);

alter table public.hub_mafia_rooms enable row level security;
alter table public.hub_mafia_players enable row level security;
alter table public.hub_mafia_actions enable row level security;
revoke all on public.hub_mafia_rooms, public.hub_mafia_players, public.hub_mafia_actions from public, anon, authenticated;

create or replace function public.hub_mafia_create_room(p_name text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_code text;
  v_room uuid;
  v_name text := left(trim(coalesce(p_name, '')), 24);
begin
  if auth.uid() is null then raise exception 'Avval Google orqali kiring'; end if;
  if v_name = '' then raise exception 'Ismingizni kiriting'; end if;
  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.hub_mafia_rooms where code = v_code);
  end loop;
  insert into public.hub_mafia_rooms(code, host_id) values (v_code, auth.uid()) returning id into v_room;
  insert into public.hub_mafia_players(room_id, user_id, display_name)
  values (v_room, auth.uid(), v_name);
  return jsonb_build_object('code', v_code);
end
$$;

create or replace function public.hub_mafia_join_room(p_code text, p_name text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_room public.hub_mafia_rooms%rowtype;
  v_name text := left(trim(coalesce(p_name, '')), 24);
begin
  if auth.uid() is null then raise exception 'Avval Google orqali kiring'; end if;
  if v_name = '' then raise exception 'Ismingizni kiriting'; end if;
  select * into v_room from public.hub_mafia_rooms where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found then raise exception 'Xona kodi topilmadi'; end if;
  if exists (select 1 from public.hub_mafia_players where room_id = v_room.id and user_id = auth.uid()) then
    return jsonb_build_object('code', v_room.code);
  end if;
  if v_room.phase <> 'lobby' then raise exception 'O‘yin boshlangan'; end if;
  insert into public.hub_mafia_players(room_id, user_id, display_name)
  values (v_room.id, auth.uid(), v_name);
  update public.hub_mafia_rooms set updated_at = now() where id = v_room.id;
  return jsonb_build_object('code', v_room.code);
end
$$;

create or replace function public.hub_mafia_start(p_code text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_room public.hub_mafia_rooms%rowtype;
  v_players integer;
  v_mafia integer;
begin
  if auth.uid() is null then raise exception 'Avval Google orqali kiring'; end if;
  select * into v_room from public.hub_mafia_rooms where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found then raise exception 'Xona kodi topilmadi'; end if;
  if v_room.host_id <> auth.uid() then raise exception 'O‘yinni faqat xona egasi boshlaydi'; end if;
  if v_room.phase <> 'lobby' then raise exception 'O‘yin allaqachon boshlangan'; end if;
  select count(*) into v_players from public.hub_mafia_players where room_id = v_room.id;
  if v_players < 4 then raise exception 'Kamida 4 o‘yinchi kerak'; end if;
  v_mafia := greatest(1, v_players / 4);
  with shuffled as (
    select id, row_number() over (order by random()) as n
    from public.hub_mafia_players where room_id = v_room.id
  )
  update public.hub_mafia_players p
  set role = case when s.n <= v_mafia then 'Mafia' else 'Fuqaro' end, alive = true
  from shuffled s where p.id = s.id;
  update public.hub_mafia_rooms set phase = 'night', round_no = 1, updated_at = now() where id = v_room.id;
  return jsonb_build_object('ok', true);
end
$$;

create or replace function public.hub_mafia_state(p_code text)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  v_room public.hub_mafia_rooms%rowtype;
  v_me public.hub_mafia_players%rowtype;
  v_players jsonb;
  v_mafia_ids jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'Avval Google orqali kiring'; end if;
  select * into v_room from public.hub_mafia_rooms where code = upper(trim(coalesce(p_code, '')));
  if not found then raise exception 'Xona kodi topilmadi'; end if;
  select * into v_me from public.hub_mafia_players where room_id = v_room.id and user_id = auth.uid();
  if not found then raise exception 'Siz bu xonada yo‘qsiz'; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'name', p.display_name,
    'alive', p.alive,
    'role', case when v_room.phase in ('ended_city','ended_mafia') then p.role else null end
  ) order by p.joined_at), '[]'::jsonb)
  into v_players from public.hub_mafia_players p where p.room_id = v_room.id;

  if v_me.role = 'Mafia' then
    select coalesce(jsonb_agg(p.id), '[]'::jsonb) into v_mafia_ids
    from public.hub_mafia_players p where p.room_id = v_room.id and p.role = 'Mafia' and p.alive;
  end if;

  return jsonb_build_object(
    'code', v_room.code,
    'phase', v_room.phase,
    'round', v_room.round_no,
    'is_host', v_room.host_id = auth.uid(),
    'you_id', v_me.id,
    'you_alive', v_me.alive,
    'your_role', v_me.role,
    'you_voted', exists (
      select 1 from public.hub_mafia_actions a
      where a.room_id = v_room.id and a.round_no = v_room.round_no
        and a.phase = v_room.phase and a.actor_id = v_me.id
    ),
    'mafia_ids', v_mafia_ids,
    'players', v_players
  );
end
$$;

create or replace function public.hub_mafia_action(p_code text, p_target uuid)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_room public.hub_mafia_rooms%rowtype;
  v_actor public.hub_mafia_players%rowtype;
  v_target public.hub_mafia_players%rowtype;
  v_needed integer;
  v_done integer;
  v_best integer;
  v_ties integer;
  v_winner uuid;
  v_mafia integer;
  v_citizens integer;
  v_inserted integer;
begin
  if auth.uid() is null then raise exception 'Avval Google orqali kiring'; end if;
  select * into v_room from public.hub_mafia_rooms where code = upper(trim(coalesce(p_code, ''))) for update;
  if not found then raise exception 'Xona kodi topilmadi'; end if;
  if v_room.phase not in ('night','day') then raise exception 'Hozir ovoz berish bosqichi emas'; end if;
  select * into v_actor from public.hub_mafia_players where room_id = v_room.id and user_id = auth.uid() for update;
  if not found or not v_actor.alive then raise exception 'Tirik o‘yinchi ovoz beradi'; end if;
  select * into v_target from public.hub_mafia_players where room_id = v_room.id and id = p_target;
  if not found or not v_target.alive then raise exception 'Nishon yaroqsiz'; end if;
  if v_target.id = v_actor.id then raise exception 'O‘zingizga ovoz bera olmaysiz'; end if;
  if v_room.phase = 'night' then
    if v_actor.role <> 'Mafia' then raise exception 'Tunda faqat Mafia ovoz beradi'; end if;
    if v_target.role = 'Mafia' then raise exception 'Mafia o‘z jamoasini tanlay olmaydi'; end if;
  end if;

  insert into public.hub_mafia_actions(room_id, round_no, phase, actor_id, target_id)
  values (v_room.id, v_room.round_no, v_room.phase, v_actor.id, v_target.id)
  on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then raise exception 'Ovozingiz avval saqlangan'; end if;

  if v_room.phase = 'night' then
    select count(*) into v_needed from public.hub_mafia_players where room_id = v_room.id and alive and role = 'Mafia';
  else
    select count(*) into v_needed from public.hub_mafia_players where room_id = v_room.id and alive;
  end if;
  select count(*) into v_done from public.hub_mafia_actions
  where room_id = v_room.id and round_no = v_room.round_no and phase = v_room.phase;

  if v_done >= v_needed then
    select target_id, count(*) into v_winner, v_best
    from public.hub_mafia_actions
    where room_id = v_room.id and round_no = v_room.round_no and phase = v_room.phase
    group by target_id order by count(*) desc limit 1;
    select count(*) into v_ties from (
      select count(*) as votes from public.hub_mafia_actions
      where room_id = v_room.id and round_no = v_room.round_no and phase = v_room.phase
      group by target_id having count(*) = v_best
    ) tied;
    if v_ties = 1 then update public.hub_mafia_players set alive = false where id = v_winner; end if;

    select count(*) into v_mafia from public.hub_mafia_players where room_id = v_room.id and alive and role = 'Mafia';
    select count(*) into v_citizens from public.hub_mafia_players where room_id = v_room.id and alive and role = 'Fuqaro';
    if v_mafia = 0 then
      update public.hub_mafia_rooms set phase = 'ended_city', updated_at = now() where id = v_room.id;
    elsif v_mafia >= v_citizens then
      update public.hub_mafia_rooms set phase = 'ended_mafia', updated_at = now() where id = v_room.id;
    elsif v_room.phase = 'night' then
      update public.hub_mafia_rooms set phase = 'day', updated_at = now() where id = v_room.id;
    else
      update public.hub_mafia_rooms set phase = 'night', round_no = round_no + 1, updated_at = now() where id = v_room.id;
    end if;
  end if;
  return public.hub_mafia_state(p_code);
end
$$;

revoke all on function public.hub_mafia_create_room(text) from public, anon;
revoke all on function public.hub_mafia_join_room(text,text) from public, anon;
revoke all on function public.hub_mafia_start(text) from public, anon;
revoke all on function public.hub_mafia_state(text) from public, anon;
revoke all on function public.hub_mafia_action(text,uuid) from public, anon;
grant execute on function public.hub_mafia_create_room(text) to authenticated;
grant execute on function public.hub_mafia_join_room(text,text) to authenticated;
grant execute on function public.hub_mafia_start(text) to authenticated;
grant execute on function public.hub_mafia_state(text) to authenticated;
grant execute on function public.hub_mafia_action(text,uuid) to authenticated;

notify pgrst, 'reload schema';
