begin;
create extension if not exists pgtap with schema extensions;
set search_path = brainy_private, extensions;
select plan(39);

create function pg_temp.id(n int) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.wish(t text) returns bigint language sql as $$ select id from brainy_private.wishes where title = t $$;
create function pg_temp.seen(t text) returns jsonb language sql as $$
  select w from jsonb_array_elements(brainy_private.wish_board()) w where w ->> 'title' = t $$;
create function pg_temp.hearts(t text, many int, since interval default '0') returns void language sql as $$
  insert into brainy_private.wish_hearts (wish_id, sender, created_at)
  select pg_temp.wish(t), gen_random_uuid(), now() - since from generate_series(1, many) $$;

-- nobody reaches it with the public key
set local role anon;
select throws_ok('select * from brainy_private.wishes', '42501', null, 'a visitor reads no wishes from the table');
select throws_ok('select * from brainy_private.wish_hearts', '42501', null, 'and no hearts');
select throws_ok('select brainy_private.wish_board()', '42501', null, 'and not the board without the function of the server');
select throws_ok($$select brainy_private.heart(1, '00000000-0000-4000-8000-000000000001', true)$$, '42501', null, 'and gives no heart');
set local role authenticated;
select throws_ok('select * from brainy_private.wish_marks', '42501', null, 'nor does a player who signed in');
select throws_ok('select brainy_private.screen_note(null, null)', '42501', null, 'who screens nothing either');
reset role;

-- what the board shows
insert into wishes (title, approved_at) select 'wish ' || n, now() from generate_series(1, 7) n;
insert into wishes (title, more) values ('jump', 'over benches');
select is(wish_board(), '[]', 'seven approved wishes are no board yet');
update wishes set approved_at = now() where title = 'jump';
select is(jsonb_array_length(wish_board()), 8, 'eight are');
select is(pg_temp.seen('jump') - 'id', '{"title": "jump", "more": "over benches", "kind": "idea", "state": "noted"}', 'a wish is our words and its state');
update wishes set title = 'jump high' where title = 'jump';
select is((select approved_at from wishes where title = 'jump high'), null, 'new words wait for an owner again');
select is(wish_board(), '[]', 'and are not shown');
update wishes set approved_at = now() where title = 'jump high';
select throws_ok($$insert into wishes (title, drawing) values ('bad', 'M0 0"><script>')$$, '23514', null, 'a drawing is only a line');

-- hearts
select is(heart(pg_temp.wish('jump high'), pg_temp.id(1), true), 'kept', 'a heart is kept');
select is(heart(pg_temp.wish('jump high'), pg_temp.id(1), true), 'kept', 'twice is fine');
select is((select count(*)::int from wish_hearts), 1, 'and it is one heart');
select is(heart(pg_temp.wish('jump high'), pg_temp.id(1), false), 'kept', 'it can be taken back');
select is((select count(*)::int from wish_hearts), 0, 'and then it is gone');
select is(heart(987654, pg_temp.id(1), true), 'no', 'no heart for what there is not');
insert into wishes (title) values ('hidden');
select is(heart(pg_temp.wish('hidden'), pg_temp.id(1), true), 'no', 'nor for what nobody approved');
select block_sender(pg_temp.id(9));
select is(heart(pg_temp.wish('jump high'), pg_temp.id(9), true), 'kept', 'whoever is blocked is not told');
select is((select count(*)::int from wish_hearts), 0, 'and nothing of it is kept');

-- numbers only when they say something
select pg_temp.hearts('wish 3', 9);
select is(pg_temp.seen('wish 3') ? 'hearts', false, 'nine hearts are not told');
select pg_temp.hearts('wish 3', 1);
select is(pg_temp.seen('wish 3') ->> 'hearts', '10', 'ten are');
select is(wish_board() -> 0 ->> 'title', 'wish 3', 'and now it leads');
select pg_temp.hearts('wish 4', 40, '60 days');
select is(wish_board() -> 0 ->> 'title', 'wish 3', 'old hearts do not keep a wish at the head');
select pg_temp.hearts('wish 3', 25);
select is(pg_temp.seen('wish 3') ? 'weeks', false, 'one week is no graph');
select pg_temp.hearts('wish 3', 4, '7 days');
select pg_temp.hearts('wish 3', 2, '14 days');
select is(pg_temp.seen('wish 3') -> 'weeks', '[0, 0, 0, 2, 4, 35]', 'three weeks are, the newest last');

-- a device finds its own
select add_note(pg_temp.id(n), 'app', 'idea', '{}', 'let me jump', null, null, pg_temp.id(100 + n % 2)) from generate_series(1, 3) n;
select group_notes(array[pg_temp.id(1), pg_temp.id(2)], 'idea', 'all', 'jumping');
select group_notes(array[pg_temp.id(3)], 'idea', 'all', 'jumping');
select is((select notes || ' by ' || people from note_weeks), '3 by 2', 'three notes of two people');
select is(mark_wish(pg_temp.wish('jump high'), array(select id from note_groups)), 3, 'its notes leave their marks');
select ok(pg_temp.seen('jump high') -> 'marks' ? left(encode(sha256(convert_to(pg_temp.id(2)::text, 'UTF8')), 'hex'), 16),
  'and a device that knows the number of its note finds it');

-- built
update wishes set state = 'built' where title in ('jump high', 'wish 3');
select is((select approved_at is not null and built_at is not null from wishes where title = 'wish 3'), true, 'built, and still approved');
select is(heart(pg_temp.wish('wish 3'), pg_temp.id(1), true), 'no', 'there is nothing more to ask for');
update wishes set built_at = now() - interval '31 days' where title = 'wish 3';
select forget_notes();
select is((select count(*)::int from wish_hearts where wish_id = pg_temp.wish('wish 3')), 0, 'later the numbers of the devices go');
select is(pg_temp.seen('wish 3') ->> 'hearts', '41', 'and the count stays');

-- the bin
select is(screen_note(pg_temp.id(1), 'bin'), true, 'a note goes to the bin');
select is((select date_trunc('day', delete_after - now()) from notes where id = pg_temp.id(1)), interval '14 days', 'for two weeks');
select screen_note(pg_temp.id(1), 'fit');
select is((select delete_after - created_at from notes where id = pg_temp.id(1)), interval '90 days', 'and can be taken out of it');
select throws_ok($$select screen_note(pg_temp.id(1), 'publish')$$, '23514', null, 'nothing else can be said of it');
select is((select relrowsecurity from pg_class where oid = 'brainy_private.wishes'::regclass), true, 'its rows are closed');

select * from finish();
rollback;
