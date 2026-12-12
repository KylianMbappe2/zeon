-- Applied once, when the pgdata volume is created. To reapply: docker compose down -v
create table orders (
  id text primary key,
  shop text not null,
  product text not null,
  price int not null,
  created_at timestamptz not null default now()
);

create table runs (
  id text primary key,
  mode text not null,
  started_at timestamptz not null default now(),
  events jsonb not null
);
