-- Agents (registered API consumers)
create table if not exists agents (
  id          uuid primary key default gen_random_uuid(),
  email       text unique not null,
  name        text not null,
  kyc_status  text not null default 'pending' check (kyc_status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now()
);

-- API keys (hashed — raw key is never stored)
create table if not exists api_keys (
  id          uuid primary key default gen_random_uuid(),
  agent_id    uuid not null references agents(id) on delete cascade,
  key_hash    text unique not null,
  key_prefix  text not null,           -- e.g. "ak_test_a1b2" for display
  env         text not null check (env in ('test', 'live')),
  scopes      text[] not null default '{}',
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);

-- Payments ledger
create table if not exists payments (
  id              uuid primary key default gen_random_uuid(),
  agent_id        uuid not null references agents(id),
  destination     text not null,
  amount          text not null,
  asset           text not null default 'USDC',
  network         text not null default 'testnet',
  idempotency_key text not null,
  memo            text,
  status          text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  tx_hash         text,
  ledger          bigint,
  error           text,
  created_at      timestamptz not null default now(),
  settled_at      timestamptz,

  unique (agent_id, idempotency_key)
);

-- Mobile money transfers
create table if not exists mobile_money_transfers (
  id                  uuid primary key default gen_random_uuid(),
  agent_id            uuid not null references agents(id),
  recipient_phone     text not null,
  amount              text not null,
  currency            text not null,
  idempotency_key     text not null,
  provider            text not null default 'mtn' check (provider in ('mtn', 'airtel')),
  mtn_transaction_id  text,
  note                text,
  status              text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  error               text,
  created_at          timestamptz not null default now(),
  settled_at          timestamptz,

  unique (agent_id, idempotency_key)
);

-- Cross-border transfers
create table if not exists transfers (
  id                uuid primary key default gen_random_uuid(),
  agent_id          uuid not null references agents(id),
  corridor          text not null,
  rail              text not null check (rail in ('usdc', 'momo')),
  amount_usd        text not null,
  source_amount     text not null,
  dest_amount       text not null,
  source_currency   text not null,
  dest_currency     text not null,
  recipient_address text not null,
  fx_rate           numeric not null,
  idempotency_key   text not null,
  note              text,
  status            text not null default 'pending' check (status in ('pending', 'success', 'failed')),
  error             text,
  created_at        timestamptz not null default now(),
  settled_at        timestamptz,

  unique (agent_id, idempotency_key)
);

-- KYC submissions
create table if not exists kyc_submissions (
  id                      uuid primary key default gen_random_uuid(),
  agent_id                uuid unique not null references agents(id) on delete cascade,
  business_name           text not null,
  registration_number     text not null,
  owner_name              text not null,
  owner_id_type           text not null check (owner_id_type in ('national_id', 'passport', 'driving_license')),
  owner_id_number         text not null,
  owner_id_document_url   text not null,
  country                 text not null,
  status                  text not null default 'under_review' check (status in ('under_review', 'approved', 'rejected')),
  rejection_reason        text,
  submitted_at            timestamptz not null default now(),
  reviewed_at             timestamptz
);

-- Indexes
create index if not exists api_keys_hash_idx on api_keys(key_hash);
create index if not exists payments_agent_idx on payments(agent_id);
create index if not exists payments_idempotency_idx on payments(agent_id, idempotency_key);
create index if not exists momo_agent_idx on mobile_money_transfers(agent_id);
create index if not exists transfers_agent_idx on transfers(agent_id);

-- Enable Supabase Realtime on transaction tables (run after creating tables)
alter publication supabase_realtime add table payments;
alter publication supabase_realtime add table mobile_money_transfers;
alter publication supabase_realtime add table transfers;
