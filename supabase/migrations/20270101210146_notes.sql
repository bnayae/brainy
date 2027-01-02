-- The box for suggestions and complaints (specs/2027-01-01-2251-notes-box.md).
-- Rules it keeps:
--   * nobody reaches these tables with the public key: there are no grants and no policies. Only the function "notes"
--     (supabase/functions/notes) adds a note, through add_note
--   * a picture is gone after 30 days, and the whole note, its mail included, after 90
--   * what is left are groups: a name of our own and how many a week, never anybody's words or mail
-- It went live before the foundation, so it stands by itself.

create schema if not exists brainy_private;
revoke all on schema brainy_private from public, anon;
create extension if not exists pg_cron;

-- ---------- what the notes speak of, in our own words. This stays.
create table brainy_private.note_groups (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('broken', 'unclear', 'idea', 'liked')), -- faults and wishes are never one group
  place text not null check (length(place) <= 60),
  name text not null check (length(name) between 2 and 80),
  created_at timestamptz not null default now(),
  unique (kind, place, name)
);
create table brainy_private.note_weeks (
  group_id bigint not null references brainy_private.note_groups on delete cascade,
  week date not null check (extract(isodow from week) = 1),
  notes integer not null check (notes > 0),
  primary key (group_id, week)
);

-- ---------- the notes. This goes.
create table brainy_private.notes (
  id uuid primary key, -- made where it was written, so that a note sent twice is one note
  source text not null check (source in ('app', 'expert')),
  kind text not null check (kind ~ '^[a-z]{2,20}$'),
  about jsonb not null default '{}' check (jsonb_typeof(about) = 'object' and length(about::text) <= 2000),
  words text check (length(words) between 1 and 2000),
  email text check (length(email) <= 254 and email like '_%@_%._%'),
  build text check (length(build) <= 120),
  sender uuid not null, -- drawn at random for the box alone, only to stop whoever floods it
  status text not null default 'new' check (status in ('new', 'read', 'done')),
  group_id bigint references brainy_private.note_groups on delete set null,
  created_at timestamptz not null default now(),
  delete_after timestamptz not null default now() + interval '90 days',
  check (source <> 'app' or kind in ('broken', 'unclear', 'idea', 'liked'))
);
create index notes_sender on brainy_private.notes (sender, created_at);
create index notes_created on brainy_private.notes (created_at);
create index notes_delete on brainy_private.notes (delete_after);
create index notes_group on brainy_private.notes (group_id);
create table brainy_private.note_pictures (
  note_id uuid primary key references brainy_private.notes on delete cascade,
  type text not null check (type in ('image/webp', 'image/jpeg')),
  body bytea not null check (octet_length(body) between 100 and 90000),
  delete_after timestamptz not null default now() + interval '30 days'
);
create index note_pictures_delete on brainy_private.note_pictures (delete_after);
create table brainy_private.notes_blocked (
  sender uuid primary key,
  created_at timestamptz not null default now()
);

alter table brainy_private.note_groups enable row level security;
alter table brainy_private.note_weeks enable row level security;
alter table brainy_private.notes enable row level security;
alter table brainy_private.note_pictures enable row level security;
alter table brainy_private.notes_blocked enable row level security;
revoke all on brainy_private.note_groups, brainy_private.note_weeks, brainy_private.notes,
  brainy_private.note_pictures, brainy_private.notes_blocked from public, anon, authenticated;

-- ---------- a new note. 'kept', or 'later' when there were too many today and it should wait where it was written
create function brainy_private.add_note(
  id uuid, source text, kind text, about jsonb, words text, email text, build text, sender uuid,
  picture_type text default null, picture bytea default null
) returns text
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  today constant timestamptz := now() - interval '1 day';
  room boolean;
begin
  -- One at a time, so that many at once can't pass the limits together.
  perform pg_advisory_xact_lock(hashtext('brainy_private.add_note'));
  if exists (select 1 from brainy_private.notes n where n.id = add_note.id) then return 'kept'; end if;
  -- Whoever was blocked isn't told.
  if exists (select 1 from brainy_private.notes_blocked b where b.sender = add_note.sender) then return 'kept'; end if;
  if add_note.source = 'app' and
     (select count(*) from brainy_private.notes n where n.sender = add_note.sender and n.created_at > today) >= 5
  then return 'later'; end if;
  if (select count(*) from brainy_private.notes n where n.source = add_note.source and n.created_at > today)
     >= (case add_note.source when 'app' then 300 else 1000 end)
  then return 'later'; end if;
  insert into brainy_private.notes (id, source, kind, about, words, email, build, sender)
  values (add_note.id, add_note.source, add_note.kind, coalesce(add_note.about, '{}'), nullif(trim(add_note.words), ''),
          nullif(trim(add_note.email), ''), add_note.build, add_note.sender);
  -- The free database is small. When the pictures fill their part of it, a note is kept without one.
  room := (select count(*) from brainy_private.note_pictures) < 3000;
  if add_note.picture is not null and room then
    insert into brainy_private.note_pictures (note_id, type, body)
    values (add_note.id, add_note.picture_type, add_note.picture);
  end if;
  return 'kept';
end $$;

-- ---------- reading: these notes speak of the same thing. Counts each note once, in the week it was written
create function brainy_private.group_notes(ids uuid[], kind text, place text, name text) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  found_group bigint;
begin
  insert into brainy_private.note_groups (kind, place, name)
  values (group_notes.kind, group_notes.place, group_notes.name)
  on conflict (kind, place, name) do update set name = excluded.name
  returning id into found_group;
  with these as (
    update brainy_private.notes n
    set group_id = found_group, status = case n.status when 'new' then 'read' else n.status end
    where n.id = any (ids) and n.group_id is null
    returning date_trunc('week', n.created_at at time zone 'UTC')::date as week
  )
  insert into brainy_private.note_weeks as w (group_id, week, notes)
  select found_group, week, count(*) from these group by week
  on conflict (group_id, week) do update set notes = w.notes + excluded.notes;
  return found_group;
end $$;

-- ---------- someone floods: nothing more is kept from them, and what there is goes
create function brainy_private.block_sender(who uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  gone integer;
begin
  insert into brainy_private.notes_blocked (sender) values (who) on conflict do nothing;
  delete from brainy_private.notes n where n.sender = who;
  get diagnostics gone = row_count;
  return gone;
end $$;

-- ---------- what is over its time goes, every hour
create function brainy_private.forget_notes() returns void
language sql volatile security definer set search_path = '' as $$
  delete from brainy_private.note_pictures where delete_after <= now();
  delete from brainy_private.notes where delete_after <= now();
$$;
select cron.schedule('brainy: forget notes', '17 * * * *', 'select brainy_private.forget_notes()');

revoke execute on function
  brainy_private.add_note(uuid, text, text, jsonb, text, text, text, uuid, text, bytea),
  brainy_private.group_notes(uuid[], text, text, text),
  brainy_private.block_sender(uuid), brainy_private.forget_notes()
  from public, anon, authenticated;
