-- Provider OAuth connections. Tokens are encrypted by the server before storage.
-- No browser policies are created: only the service role can read this table.

create table if not exists public.provider_connections (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  connector_id uuid not null unique references public.connectors(id) on delete cascade,
  provider text not null check (
    provider in ('supabase', 'firebase', 'vercel', 'cloudflare', 'netlify')
  ),
  status text not null default 'pending' check (
    status in ('pending', 'connected', 'error')
  ),
  external_account_id text,
  external_account_name text,
  project_id text,
  project_name text,
  access_token_ciphertext text,
  refresh_token_ciphertext text,
  token_expires_at timestamptz,
  scopes text[] not null default '{}',
  connected_at timestamptz,
  last_polled_at timestamptz,
  last_event_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists provider_connections_org_idx
  on public.provider_connections (org_id, status);

alter table public.provider_connections enable row level security;
