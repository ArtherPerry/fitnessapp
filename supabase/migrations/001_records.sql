-- FirstRep sync storage.
-- One table holds every synced row as JSON. Each row belongs to its owner only (row-level security).
-- The app keeps its real tables on the phone (IndexedDB); this is the backup and the bridge between devices.

create table if not exists public.records (
  user_id    uuid not null references auth.users on delete cascade,
  tbl        text not null check (tbl in ('programs','days','items','sessions','setLogs','checkins','daily','customExercises','settings')),
  id         text not null,
  data       jsonb not null,
  updated_at bigint not null,          -- client time in ms; newest write wins
  deleted    boolean not null default false,
  server_ts  timestamptz not null default now(),  -- pull cursor
  primary key (user_id, tbl, id)
);

create index if not exists records_pull on public.records (user_id, server_ts);

-- Bump server_ts on every write so other devices pick the change up.
create or replace function public.records_touch() returns trigger language plpgsql as $$
begin
  new.server_ts := clock_timestamp();
  return new;
end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before insert or update on public.records
for each row execute function public.records_touch();

alter table public.records enable row level security;

drop policy if exists "own rows" on public.records;
create policy "own rows" on public.records
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Tiny function the keep-alive job calls so the free project is not paused for inactivity.
create or replace function public.ping() returns text language sql security definer as $$ select 'ok' $$;
grant execute on function public.ping() to anon;
