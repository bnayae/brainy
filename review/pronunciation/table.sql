-- The table behind the temporary review page of the pronunciation. It is not part of the app and not a migration of it:
-- it lives in a schema of its own, with one function that the page may call, and remove.sql takes all of it away.
create schema pronunciation_review;
revoke all on schema pronunciation_review from public, anon, authenticated;

create table pronunciation_review.answers (
  reviewer uuid not null,           -- made by chance in the reviewer's own browser; it is their key to their own rows
  item text not null check (item ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(item) <= 40),
  name text check (length(name) <= 60),
  body jsonb not null check (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 12000),
  saves integer not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (reviewer, item)
);
create index answers_first on pronunciation_review.answers (first_at);
alter table pronunciation_review.answers enable row level security; -- and no policy: nobody reaches it from outside
revoke all on pronunciation_review.answers from public, anon, authenticated;

-- The only door, and it only takes in. Whoever holds the public key can't read, and can write only under a key that they made.
create function public.pronunciation_review_save(p_reviewer uuid, p_item text, p_body jsonb, p_name text default null) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  mine integer;
begin
  if p_reviewer is null or p_item is null or p_body is null then raise exception 'missing' using errcode = '22023'; end if;
  if octet_length(p_body::text) > 12000 then raise exception 'too long' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(7203471);
  update pronunciation_review.answers set body = p_body, name = left(p_name, 60), saves = saves + 1, last_at = now()
    where reviewer = p_reviewer and item = p_item and saves < 2000;
  if found then return; end if;
  select count(*) into mine from pronunciation_review.answers where reviewer = p_reviewer;
  if mine >= 120 then raise exception 'enough' using errcode = '54000'; end if;
  if mine = 0 and ((select count(distinct reviewer) from pronunciation_review.answers) >= 60
      or (select count(distinct reviewer) from pronunciation_review.answers where first_at > now() - interval '1 hour') >= 15)
    then raise exception 'busy' using errcode = '54000'; end if;
  insert into pronunciation_review.answers (reviewer, item, name, body) values (p_reviewer, p_item, left(p_name, 60), p_body);
end $$;
revoke all on function public.pronunciation_review_save(uuid, text, jsonb, text) from public, authenticated;
grant execute on function public.pronunciation_review_save(uuid, text, jsonb, text) to anon;

-- For us: one line for each item that somebody said something about.
create view pronunciation_review.read with (security_invoker = true) as
select reviewer, name, item, body -> 'verdict' as verdict, body -> 'parts' as parts, body -> 'flags' as flags, body ->> 'note' as note, body -> 'marks' as marks, body ->> 'lang' as lang, last_at
from pronunciation_review.answers
where coalesce(body -> 'verdict', '{}') <> '{}' or coalesce(body -> 'parts', '[]') <> '[]' or coalesce(body -> 'flags', '[]') <> '[]' or coalesce(body -> 'marks', '[]') <> '[]' or coalesce(body ->> 'note', '') <> ''
order by name nulls last, reviewer, item;
revoke all on pronunciation_review.read from public, anon, authenticated;
