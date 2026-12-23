create table if not exists forum_threads (
  id text primary key,
  account_id text not null references accounts(id),
  kind text not null check (kind in ('build', 'question')),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists forum_replies (
  id text primary key,
  thread_id text not null references forum_threads(id),
  account_id text not null references accounts(id),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists forum_threads_created_idx on forum_threads (created_at desc);
create index if not exists forum_replies_thread_idx on forum_replies (thread_id, created_at);
