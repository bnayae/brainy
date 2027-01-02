-- brainy foundation: players, results, rooms, admins.
-- Rules this schema keeps (AGENTS.md, "Children and privacy"):
--   * no name, mail, age or free text of a player in the tables the app reads
--   * every table has row level security, and a player reaches only their own rows
--   * rooms change only through the functions below
-- The database is shared with another project. brainy lives in its own two schemas and changes nothing outside them,
-- except new policies on realtime.messages and storage.objects that only narrow what brainy players can do.

create schema brainy;          -- what the app reaches
create schema if not exists brainy_private; -- what only the database reaches. The notes may have made it already
revoke all on schema brainy, brainy_private from public;
grant usage on schema brainy, brainy_private to authenticated;

-- When brainy moved in. Accounts that are older belong to the other project too.
create table brainy_private.install (since timestamptz not null default now());
alter table brainy_private.install enable row level security;
insert into brainy_private.install default values;

-- ---------- admins (rows are added by hand, never by the app)
create table brainy_private.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table brainy_private.admins enable row level security;

create function brainy_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from brainy_private.admins where user_id = (select auth.uid()));
$$;

-- ---------- profiles
create function brainy_private.random_nickname() returns text
language sql volatile set search_path = '' as $$
  select (array['נמר','ינשוף','דולפין','פנדה','שועל','קיפוד','תוכי','צב','ארנב','פינגווין','לוויתן','סנאי',
                'קנגורו','זברה','דוב','פיל','גמל','ברווז','צפרדע','יונה'])[1 + floor(random() * 20)::int]
         || ' ' || (10 + floor(random() * 990)::int)::text;
$$;

create table brainy.profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null default brainy_private.random_nickname(),
  created_at timestamptz not null default now()
);
alter table brainy.profiles enable row level security;
revoke all on brainy.profiles from anon, authenticated;
grant select on brainy.profiles to authenticated;
create policy "own profile, or admin" on brainy.profiles for select to authenticated
  using (id = (select auth.uid()) or (select brainy_private.is_admin()));

-- A player appears here the first time they do something, so sign-ups of the other project stay as they were.
create function brainy_private.me() returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into brainy.profiles (id) values (me) on conflict (id) do nothing;
  return me;
end $$;

create function brainy.my_nickname() returns text
language sql volatile security definer set search_path = '' as $$
  select brainy_private.me();
  select nickname from brainy.profiles where id = (select auth.uid());
$$;

create function brainy.new_nickname() returns text
language sql volatile security definer set search_path = '' as $$
  select brainy_private.me();
  update brainy.profiles set nickname = brainy_private.random_nickname()
  where id = (select auth.uid()) returning nickname;
$$;

create function brainy.delete_my_account() returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from brainy.profiles where id = auth.uid(); -- results and rooms go with it (on delete cascade)
  delete from brainy_private.admins where user_id = auth.uid();
  -- An account from before brainy belongs to the other project as well, so only its brainy part is deleted.
  delete from auth.users u where u.id = auth.uid() and u.created_at >= (select since from brainy_private.install);
end $$;

-- ---------- results
create domain brainy_private.slug as text check (value ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(value) <= 48);

create table brainy.results (
  id bigint generated always as identity primary key,
  player_id uuid not null default auth.uid() references brainy.profiles on delete cascade,
  game_id brainy_private.slug not null,
  pack_id brainy_private.slug not null,
  score smallint not null check (score between 0 and 100),
  duration_ms integer not null check (duration_ms between 0 and 86400000),
  created_at timestamptz not null default now()
);
create index results_player on brainy.results (player_id, game_id, created_at desc);
alter table brainy.results enable row level security;
revoke all on brainy.results from anon, authenticated;
grant select on brainy.results to authenticated;
grant insert (game_id, pack_id, score, duration_ms) on brainy.results to authenticated;
create policy "own results, or admin" on brainy.results for select to authenticated
  using (player_id = (select auth.uid()) or (select brainy_private.is_admin()));
create function brainy_private.before_result() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform brainy_private.me();
  return new;
end $$;
create trigger before_result before insert on brainy.results
  for each row execute function brainy_private.before_result();
create policy "add own results" on brainy.results for insert to authenticated
  with check (player_id = (select auth.uid()));

-- ---------- rooms: a few players in one game, live
create table brainy.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  game_id brainy_private.slug not null,
  pack_id brainy_private.slug not null,
  host_id uuid not null references brainy.profiles on delete cascade,
  seats smallint not null check (seats between 2 and 8),
  status text not null default 'open' check (status in ('open', 'playing')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '4 hours'
);
create index rooms_host on brainy.rooms (host_id);
create index rooms_expiry on brainy.rooms (expires_at);
create table brainy.room_members (
  room_id uuid not null references brainy.rooms on delete cascade,
  player_id uuid not null references brainy.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, player_id)
);
create index room_members_player on brainy.room_members (player_id);
alter table brainy.rooms enable row level security;
alter table brainy.room_members enable row level security;
revoke all on brainy.rooms, brainy.room_members from anon, authenticated;
grant select on brainy.rooms to authenticated;

create function brainy_private.in_room(topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from brainy.room_members m join brainy.rooms r on r.id = m.room_id
    where m.player_id = (select auth.uid()) and r.expires_at > now() and 'brainy-room:' || r.id::text = topic);
$$;
create policy "rooms I am in, or admin" on brainy.rooms for select to authenticated
  using (brainy_private.in_room('brainy-room:' || id::text) or (select brainy_private.is_admin()));

create function brainy.create_room(game text, pack text, seats int) returns brainy.rooms
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := brainy_private.me();
  made brainy.rooms;
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no I, O, 0 or 1: easy to mix up
begin
  delete from brainy.rooms r where r.expires_at < now() or r.host_id = me; -- old rooms, and one room per host
  for attempt in 1..5 loop
    begin
      insert into brainy.rooms (code, game_id, pack_id, host_id, seats)
      values ((select string_agg(substr(letters, 1 + get_byte(b, i) % 32, 1), '')
               from extensions.gen_random_bytes(6) b, generate_series(0, 5) i),
              game, pack, me, create_room.seats)
      returning * into made;
      exit;
    exception when unique_violation then -- the code is taken; draw another
      if attempt = 5 then raise; end if;
    end;
  end loop;
  insert into brainy.room_members (room_id, player_id) values (made.id, me);
  return made;
end $$;

create function brainy.join_room(room_code text) returns brainy.rooms
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := brainy_private.me();
  found_room brainy.rooms;
begin
  select * into found_room from brainy.rooms r
    where r.code = upper(room_code) and r.expires_at > now() for update;
  if found_room.id is null then raise exception 'no such room' using errcode = 'P0002'; end if;
  if exists (select 1 from brainy.room_members m where m.room_id = found_room.id and m.player_id = me) then
    return found_room;
  end if;
  if found_room.status <> 'open'
     or (select count(*) from brainy.room_members m where m.room_id = found_room.id) >= found_room.seats then
    raise exception 'no such room' using errcode = 'P0002'; -- the same answer, so codes can't be probed
  end if;
  insert into brainy.room_members (room_id, player_id) values (found_room.id, me);
  return found_room;
end $$;

create function brainy.start_room(room uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update brainy.rooms r set status = 'playing'
    where r.id = room and r.host_id = auth.uid() and r.status = 'open';
  if not found then raise exception 'only the host starts an open room' using errcode = '42501'; end if;
end $$;

create function brainy.leave_room(room uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from brainy.room_members m where m.room_id = room and m.player_id = auth.uid();
  delete from brainy.rooms r
    where r.id = room and not exists (select 1 from brainy.room_members m where m.room_id = r.id);
end $$;

create function brainy.room_players(room uuid) returns table (id uuid, nickname text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname from brainy.room_members m join brainy.profiles p on p.id = m.player_id
  where m.room_id = room and brainy_private.in_room('brainy-room:' || room::text);
$$;

-- Live messages and "who is here" only for the members of that room.
create policy "brainy: room members listen" on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and brainy_private.in_room((select realtime.topic())));
create policy "brainy: room members speak" on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and brainy_private.in_room((select realtime.topic())));

-- Players without an account have no business in the shared file storage. This only narrows; it opens nothing.
create policy "brainy: anonymous players store no files" on storage.objects as restrictive for all to authenticated
  using (coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) is false)
  with check (coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) is false);

-- ---------- who may call what (functions are open to everyone by default)
revoke execute on all functions in schema brainy_private from public, anon, authenticated;
grant execute on function brainy_private.is_admin(), brainy_private.in_room(text) to authenticated;
revoke execute on function brainy.my_nickname(), brainy.new_nickname(), brainy.delete_my_account(),
  brainy.create_room(text, text, int), brainy.join_room(text), brainy.start_room(uuid),
  brainy.leave_room(uuid), brainy.room_players(uuid) from public, anon;
grant execute on function brainy.my_nickname(), brainy.new_nickname(), brainy.delete_my_account(),
  brainy.create_room(text, text, int), brainy.join_room(text), brainy.start_room(uuid),
  brainy.leave_room(uuid), brainy.room_players(uuid) to authenticated;
