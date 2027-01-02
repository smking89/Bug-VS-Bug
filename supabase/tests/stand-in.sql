-- The few pieces of Supabase that the server's code leans on, for testing on a plain Postgres.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema extensions; create extension pgcrypto schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), is_anonymous boolean default true);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
-- Supabase Vault, where the ticket key is kept on the real server.
create schema vault; create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
insert into vault.decrypted_secrets values ('rk_ticket_key', 'a key that is only for tests');
