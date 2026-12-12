-- Applied once, when the pgdata volume is created. To reapply: docker compose down -v
create table runs (
  id text primary key,
  mode text not null,
  started_at timestamptz not null default now(),
  events jsonb not null
);
