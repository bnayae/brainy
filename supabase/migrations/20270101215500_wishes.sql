-- The board of wishes, and the screening of notes before anyone words a wish (specs/2027-01-01-2355-wish-board.md).
-- Rules it keeps:
--   * the board shows only words of our own, and only after an owner approved that very line. No note is ever shown
--   * a heart holds the random number of the box and nothing else. When a wish was built the numbers go, and the counts stay
--   * a device finds out by itself that a wish of its own was built: every wish carries short marks of its notes
--   * nobody reaches these tables with the public key. Only the function "wishes" reads the board and keeps hearts

-- ---------- screening. A model says what a note looks like, and nothing is shown or built because of it
alter table brainy_private.notes
  add column screen text check (screen in ('fit', 'doubt', 'bin', 'urgent')),
  add column screened_at timestamptz;
create index notes_screen on brainy_private.notes (screen) where status = 'new';

-- ---------- how many different people, which can't be worked out any more once the notes are gone
alter table brainy_private.note_weeks add column people integer not null default 1 check (people between 1 and notes);

-- ---------- the wishes
create table brainy_private.wishes (
  id bigint generated always as identity primary key,
  title text not null check (length(title) between 2 and 32),
  more text check (length(more) between 2 and 120),
  drawing text check (drawing ~ '^[MmLlHhVvCcSsAaZz0-9 .,-]+$' and length(drawing) between 5 and 400), -- the path of a line drawing, 24 by 24
  kind text not null default 'idea' check (kind in ('idea', 'broken')),
  state text not null default 'noted' check (state in ('noted', 'building', 'next', 'built')),
  place text check (place ~ '^[a-z0-9-]{2,40}$'), -- where in the game it belongs
  approved_at timestamptz, -- an owner said yes to these very words
  built_at timestamptz,
  counted integer, -- how many hearts there were, once the numbers of the devices went
  created_at timestamptz not null default now(),
  check ((state = 'built') = (built_at is not null))
);
create table brainy_private.wish_marks (
  wish_id bigint not null references brainy_private.wishes on delete cascade,
  mark text not null check (mark ~ '^[0-9a-f]{16}$'),
  primary key (wish_id, mark)
);
create table brainy_private.wish_hearts (
  wish_id bigint not null references brainy_private.wishes on delete cascade,
  sender uuid not null,
  created_at timestamptz not null default now(),
  primary key (wish_id, sender)
);
create index wish_hearts_sender on brainy_private.wish_hearts (sender);
create index wish_hearts_created on brainy_private.wish_hearts (created_at);

alter table brainy_private.wishes enable row level security;
alter table brainy_private.wish_marks enable row level security;
alter table brainy_private.wish_hearts enable row level security;
revoke all on brainy_private.wishes, brainy_private.wish_marks, brainy_private.wish_hearts
  from public, anon, authenticated;

-- ---------- new words are words that nobody approved yet
create function brainy_private.wish_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.title, new.more, new.drawing) is distinct from (old.title, old.more, old.drawing)
     and new.approved_at is not distinct from old.approved_at then
    new.approved_at := null;
  end if;
  if new.state = 'built' and old.state <> 'built' then new.built_at := coalesce(new.built_at, now()); end if;
  if new.state <> 'built' then new.built_at := null; end if;
  return new;
end $$;
create trigger wish_changed before update on brainy_private.wishes
  for each row execute function brainy_private.wish_changed();

-- ---------- the notes that a wish came from leave only their marks on it
create function brainy_private.mark_wish(wish bigint, groups bigint[]) returns integer
language sql volatile security definer set search_path = '' as $$
  with made as (
    insert into brainy_private.wish_marks (wish_id, mark)
    select mark_wish.wish, left(encode(sha256(convert_to(n.id::text, 'UTF8')), 'hex'), 16)
    from brainy_private.notes n
    where n.group_id = any (groups)
    on conflict do nothing returning 1
  ) select count(*)::integer from made $$;

-- ---------- a heart. 'kept', 'later' when there were too many today, 'no' when there is no such wish
create function brainy_private.heart(wish bigint, sender uuid, wants boolean) returns text
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not exists (select 1 from brainy_private.wishes w
                 where w.id = heart.wish and w.approved_at is not null and w.state <> 'built')
  then return 'no'; end if;
  if not heart.wants then
    delete from brainy_private.wish_hearts h where h.wish_id = heart.wish and h.sender = heart.sender;
    return 'kept';
  end if;
  -- Whoever was blocked isn't told.
  if exists (select 1 from brainy_private.notes_blocked b where b.sender = heart.sender) then return 'kept'; end if;
  perform pg_advisory_xact_lock(hashtext('brainy_private.heart'));
  if (select count(*) from brainy_private.wish_hearts h where h.created_at > now() - interval '1 day') >= 5000
  then return 'later'; end if;
  insert into brainy_private.wish_hearts (wish_id, sender) values (heart.wish, heart.sender) on conflict do nothing;
  return 'kept';
end $$;

-- ---------- the board, as everyone gets it. It opens with eight approved wishes, and until then it is empty.
-- A number is told from ten hearts on. The weeks are told from thirty hearts in three weeks on, the newest last.
create function brainy_private.wish_board() returns jsonb
language sql stable security definer set search_path = '' as $$
  with listed as (
    select w.*, coalesce(w.counted, c.hearts, 0) as hearts, coalesce(c.lately, 0) as lately
    from brainy_private.wishes w
    left join lateral (
      select count(*)::int as hearts, count(*) filter (where h.created_at > now() - interval '28 days')::int as lately
      from brainy_private.wish_hearts h where h.wish_id = w.id
    ) c on w.counted is null
    where w.approved_at is not null and (w.state <> 'built' or w.built_at > now() - interval '180 days')
  ), weeks as (
    select w.id, jsonb_agg(coalesce(h.hearts, 0) order by s.week) as hearts, count(h.hearts) as alive
    from listed w
    cross join lateral generate_series(date_trunc('week', now() at time zone 'UTC') - interval '5 weeks',
      date_trunc('week', now() at time zone 'UTC'), interval '1 week') s(week)
    left join lateral (
      select nullif(count(*), 0)::int as hearts from brainy_private.wish_hearts x
      where x.wish_id = w.id and date_trunc('week', x.created_at at time zone 'UTC') = s.week
    ) h on true
    where w.counted is null
    group by w.id
  )
  select case when (select count(*) from listed) < 8 then '[]'::jsonb else (
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', l.id, 'title', l.title, 'more', l.more, 'drawing', l.drawing, 'kind', l.kind, 'state', l.state,
      'place', l.place,
      'hearts', case when l.hearts >= 10 then l.hearts end,
      'weeks', case when l.hearts >= 30 and k.alive >= 3 then k.hearts end,
      'marks', (select jsonb_agg(m.mark order by m.mark) from brainy_private.wish_marks m where m.wish_id = l.id)
    )) order by
      -- What was built comes last. Few hearts say nothing yet, so those take turns from day to day.
      l.state = 'built', case when l.hearts >= 10 then l.lately else 0 end desc,
      md5(l.id::text || current_date::text))
    from listed l left join weeks k on k.id = l.id
  ) end $$;

-- ---------- reading, as before, and now also how many different people. Whoever was entered by hand counts as one each
create or replace function brainy_private.group_notes(ids uuid[], kind text, place text, name text) returns bigint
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
  update brainy_private.note_weeks w
  set people = greatest(w.people, p.people)
  from (
    select date_trunc('week', n.created_at at time zone 'UTC')::date as week,
           count(distinct case n.sender when '00000000-0000-0000-0000-000000000000' then n.id else n.sender end)::int as people
    from brainy_private.notes n where n.group_id = found_group group by 1
  ) p
  where w.group_id = found_group and w.week = p.week;
  return found_group;
end $$;

-- ---------- what a note looks like. The bin is emptied after 14 days, and until then a note can be taken out of it
create function brainy_private.screen_note(note uuid, looks text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  update brainy_private.notes n
  set screen = looks, screened_at = now(),
      delete_after = case when looks = 'bin' then least(n.created_at + interval '90 days', now() + interval '14 days')
                          else n.created_at + interval '90 days' end
  where n.id = note;
  return found;
end $$;

-- ---------- what is over its time goes, every hour. Thirty days after a wish was built only its counts stay
create or replace function brainy_private.forget_notes() returns void
language sql volatile security definer set search_path = '' as $$
  delete from brainy_private.note_pictures where delete_after <= now();
  delete from brainy_private.notes where delete_after <= now();
  update brainy_private.wishes w
  set counted = (select count(*) from brainy_private.wish_hearts h where h.wish_id = w.id)
  where w.counted is null and w.built_at <= now() - interval '30 days';
  delete from brainy_private.wish_hearts h using brainy_private.wishes w
  where w.id = h.wish_id and w.counted is not null;
$$;

revoke execute on function
  brainy_private.wish_changed(), brainy_private.mark_wish(bigint, bigint[]), brainy_private.heart(bigint, uuid, boolean),
  brainy_private.wish_board(), brainy_private.group_notes(uuid[], text, text, text),
  brainy_private.screen_note(uuid, text), brainy_private.forget_notes()
  from public, anon, authenticated;
