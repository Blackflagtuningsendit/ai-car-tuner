create table if not exists accounts (
  id text primary key,
  login text not null unique,
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  account_id text not null references accounts(id),
  expires_at timestamptz not null
);
