-- Applied once, when the pgdata volume is created. To reapply: docker compose down -v
create table reservations (
  id text primary key,
  slot text not null,
  party_size int not null,
  price_per_person int not null,
  created_at timestamptz not null default now()
);

create table runs (
  id text primary key,
  mode text not null,
  started_at timestamptz not null default now(),
  events jsonb not null
);
