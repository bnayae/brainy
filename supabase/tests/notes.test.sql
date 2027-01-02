begin;
create extension if not exists pgtap with schema extensions;
set search_path = brainy_private, extensions;
select plan(31);

create function pg_temp.id(n int) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.send(n int, who int, k text default 'broken') returns text language sql as $$
  select brainy_private.add_note(pg_temp.id(n), 'app', k, '{"place": "fractions"}', 'words', null, '1.9.0', pg_temp.id(who)) $$;

-- nobody reaches it with the public key
set local role anon;
select throws_ok('select * from brainy_private.notes', '42501', null, 'a visitor reads no notes');
select throws_ok('select * from brainy_private.note_pictures', '42501', null, 'and no pictures');
select throws_ok('select * from brainy_private.note_groups', '42501', null, 'and no groups');
select throws_ok($$select brainy_private.add_note('00000000-0000-4000-8000-000000000001', 'app', 'idea', '{}', 'x', null,
  null, '00000000-0000-4000-8000-000000000001')$$, '42501', null, 'and adds nothing without the function of the server');
select throws_ok('delete from brainy_private.notes', '42501', null, 'and deletes nothing');
set local role authenticated;
select throws_ok('select * from brainy_private.notes', '42501', null, 'nor does a player who signed in');
select throws_ok($$update brainy_private.notes set words = ''$$, '42501', null, 'who changes nothing either');
select throws_ok('select brainy_private.forget_notes()', '42501', null, 'and runs none of its functions');
reset role;

-- a note
select is(add_note(pg_temp.id(1), 'app', 'idea', '{"place": "fractions"}', ' more stars ', ' parent@example.com ', '1.9.0',
  pg_temp.id(101), 'image/webp', decode(repeat('ab', 200), 'hex')), 'kept', 'a note is kept');
select is((select words || '|' || email from notes where id = pg_temp.id(1)), 'more stars|parent@example.com', 'with its words and mail');
select is((select octet_length(body) from note_pictures where note_id = pg_temp.id(1)), 200, 'and its picture');
select is(add_note(pg_temp.id(1), 'app', 'idea', '{}', 'again', null, null, pg_temp.id(101)), 'kept', 'sent twice it is fine');
select is((select count(*)::int from notes), 1, 'and it is one note');
select lives_ok($$select add_note(pg_temp.id(2), 'app', 'liked', '{}', '', '', null, pg_temp.id(101))$$, 'a drawing alone is enough');
select is((select words from notes where id = pg_temp.id(2)), null, 'and empty words are none');
select throws_ok($$select pg_temp.send(3, 101, 'hello')$$, '23514', null, 'a kind that we do not have is refused');
select throws_ok($$select add_note(pg_temp.id(3), 'app', 'idea', '{}', 'x', 'not a mail', null, pg_temp.id(101))$$, '23514',
  null, 'and so is a mail that is none');

-- floods
select is((select string_agg(pg_temp.send(n, 102), ',' order by n) from generate_series(10, 15) n),
  'kept,kept,kept,kept,kept,later', 'five a day from one device, and the sixth waits');
select is((select count(*)::int from (select pg_temp.send(1000 + n, 1000 + n / 5) s from generate_series(0, 399) n) t where s = 'kept'),
  293, 'three hundred a day from everybody');
select is(block_sender(pg_temp.id(102)), 5, 'whoever floods is stopped, and what they sent goes');
select is(pg_temp.send(20, 102), 'kept', 'they are not told');
select is((select count(*)::int from notes where sender = pg_temp.id(102)), 0, 'and nothing of it is kept');

-- time
update note_pictures set delete_after = now() - interval '1 second' where note_id = pg_temp.id(1);
select forget_notes();
select is((select count(*)::int from note_pictures), 0, 'a picture goes when its time is over');
select is((select count(*)::int from notes where id = pg_temp.id(1)), 1, 'and its words still stay');
select is((select (delete_after - created_at)::text from notes where id = pg_temp.id(1)), '90 days', 'for ninety days');

-- what stays
select isnt(group_notes(array[pg_temp.id(1), pg_temp.id(2)], 'idea', 'fractions', 'more decorations'), null, 'notes join a group');
select is((select notes from note_weeks), 2, 'that counts them');
select group_notes(array[pg_temp.id(1)], 'idea', 'fractions', 'more decorations');
select is((select sum(notes)::int from note_weeks), 2, 'each of them once');
select is((select status from notes where id = pg_temp.id(1)), 'read', 'and they are read');
update notes set delete_after = now() - interval '1 second';
select forget_notes();
select is((select count(*)::int from notes), 0, 'when its time is over the whole note goes, and its mail');
select is((select sum(notes)::int from note_weeks), 2, 'and the count stays');

select * from finish();
rollback;
