begin;
create extension if not exists pgtap with schema extensions;
set search_path = brainy, extensions;
select plan(30);

insert into auth.users (id, created_at) values
  ('00000000-0000-0000-0000-00000000000a', now()), ('00000000-0000-0000-0000-00000000000b', now()),
  ('00000000-0000-0000-0000-00000000000c', now()), ('00000000-0000-0000-0000-00000000000d', now()),
  ('00000000-0000-0000-0000-00000000000e', '2020-01-01'); -- an account from before brainy
insert into brainy_private.admins (user_id) values ('00000000-0000-0000-0000-00000000000d');

create function pg_temp.as_player(letter text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || letter, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true);
$$;

select is((select count(*)::int from profiles where id::text like '00000000-0000-0000-0000-%'), 0,
  'signing up alone leaves nothing in brainy');

-- not signed in
set local role anon;
select throws_ok('select * from brainy.profiles', '42501', null, 'a visitor reads no profiles');
select throws_ok('select * from brainy.results', '42501', null, 'a visitor reads no results');
select throws_ok($$select brainy.create_room('quick-quiz', 'times-table', 2)$$, '42501', null, 'a visitor opens no room');
reset role;

-- results
select pg_temp.as_player('a');
select matches(my_nickname(), '^[א-ת]+ [0-9]{2,3}$', 'the nickname is picked by the system');
select is((select count(*)::int from profiles), 1, 'a player sees only their own profile');
select throws_ok($$update profiles set nickname = 'my real name'$$, '42501', null, 'a player can''t type a nickname');
select lives_ok('select new_nickname()', 'a player can draw another nickname');
select lives_ok($$insert into results (game_id, pack_id, score, duration_ms) values ('quick-quiz', 'times-table', 80, 5000)$$,
  'a player saves a result');
select throws_ok($$insert into results (game_id, pack_id, score, duration_ms) values ('quick-quiz', 'times-table', 101, 5000)$$,
  '23514', null, 'a score above 100 is refused');
select throws_ok($$insert into results (player_id, game_id, pack_id, score, duration_ms)
  values ('00000000-0000-0000-0000-00000000000b', 'quick-quiz', 'times-table', 1, 1)$$, '42501', null,
  'a player can''t save a result for someone else');
select throws_ok('select * from brainy_private.admins', '42501', null, 'the admin list is closed');

-- rooms
select lives_ok($$select set_config('test.code', (create_room('quick-quiz', 'times-table', 2)).code, true)$$, 'a room opens');
select matches(current_setting('test.code'), '^[A-HJ-NP-Z2-9]{6}$', 'the room code is six clear letters');
select set_config('test.room', (select id::text from rooms), true);

select pg_temp.as_player('b');
select lives_ok($$insert into results (game_id, pack_id, score, duration_ms) values ('quick-quiz', 'times-table', 50, 9)$$,
  'a first result needs no other step before it');
select is((select count(*)::int from results), 1, 'results of others are hidden');
select is((select count(*)::int from rooms), 0, 'a room is hidden from who is not in it');
select is((select count(*)::int from room_players(current_setting('test.room')::uuid)), 0, 'and so are its players');
select throws_ok($$select join_room('ZZZZZZ')$$, 'P0002', null, 'a wrong code is refused');
select lives_ok($$select join_room(lower(current_setting('test.code')))$$, 'the code lets a player in');
select is((select count(*)::int from room_players(current_setting('test.room')::uuid)), 2, 'now both players are seen');
select throws_ok($$select start_room(current_setting('test.room')::uuid)$$, '42501', null, 'only the host starts');

select pg_temp.as_player('c');
select throws_ok($$select join_room(current_setting('test.code'))$$, 'P0002', null, 'a full room is closed');
select is(brainy_private.in_room('brainy-room:' || current_setting('test.room')), false, 'and its live channel too');

-- admin
select pg_temp.as_player('d');
select cmp_ok((select count(*)::int from results), '>=', 2, 'an admin sees results');

-- leaving and deleting
select pg_temp.as_player('a');
select lives_ok($$select start_room(current_setting('test.room')::uuid)$$, 'the host starts');
select lives_ok('select delete_my_account()', 'a player deletes their account');
reset role;
select is((select count(*)::int from auth.users where id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from profiles where id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from results where player_id = '00000000-0000-0000-0000-00000000000a')
  + (select count(*)::int from rooms where id = current_setting('test.room')::uuid), 0, 'and nothing of theirs is left');

-- an account that also belongs to the other project
select pg_temp.as_player('e');
select lives_ok('select my_nickname(); select delete_my_account()', 'an older account leaves brainy');
reset role;
select is((select count(*)::int from auth.users where id = '00000000-0000-0000-0000-00000000000e')
  - (select count(*)::int from profiles where id = '00000000-0000-0000-0000-00000000000e'), 1,
  'but the account itself stays');

select * from finish();
rollback;
