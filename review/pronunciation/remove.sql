-- Takes away the table of the review page and everything in it. Only after an owner says so.
drop function if exists public.pronunciation_review_save(uuid, text, jsonb, text);
drop schema if exists pronunciation_review cascade;
