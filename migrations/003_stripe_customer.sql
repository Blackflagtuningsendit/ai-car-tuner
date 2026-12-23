alter table accounts add column if not exists stripe_customer_id text;

create unique index if not exists accounts_stripe_customer_id_idx
  on accounts (stripe_customer_id)
  where stripe_customer_id is not null;
