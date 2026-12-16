-- Watchr AI schema, Row Level Security, Realtime publication, and demo seed.
-- Run this in the Supabase SQL editor or with `supabase db push`.

create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create table if not exists public.connectors (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  source_type text not null default 'connector',
  status text not null default 'connected' check (status in ('connected', 'paused')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

create table if not exists public.security_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  external_id text,
  connector text not null default 'manual',
  source text not null default 'watchr',
  event_type text not null check (
    event_type in (
      'login_failed',
      'login_succeeded',
      'file_download',
      'firewall_event',
      'link_clicked',
      'log_note'
    )
  ),
  actor text,
  ip text,
  target text,
  url text,
  message text,
  severity text check (severity in ('low', 'medium', 'high')),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists security_events_org_occurred_idx
  on public.security_events (org_id, occurred_at desc);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  dedupe_key text not null,
  title text not null,
  summary text not null,
  risk_level text not null check (risk_level in ('suspicious', 'high')),
  confidence numeric(4, 3) not null check (confidence >= 0 and confidence <= 1),
  status text not null default 'open' check (
    status in ('open', 'needs_review', 'contained', 'resolved')
  ),
  detection_rule text not null,
  evidence jsonb not null default '[]'::jsonb,
  event_ids uuid[] not null default '{}',
  agent_provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, dedupe_key)
);

create index if not exists incidents_org_created_idx
  on public.incidents (org_id, created_at desc);

create table if not exists public.proposed_actions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null references public.incidents(id) on delete cascade,
  action_type text not null check (
    action_type in (
      'block_ip',
      'block_domain',
      'lock_account',
      'delete_logs',
      'shutdown_service',
      'email_customers'
    )
  ),
  target text not null,
  rationale text not null,
  risk_level text not null check (risk_level in ('medium', 'high')),
  reversible boolean not null default true,
  status text not null default 'pending' check (
    status in ('pending', 'auto_executed', 'approved', 'rejected', 'denied', 'failed')
  ),
  requires_approval boolean not null default false,
  guard_reason text not null,
  decided_by text,
  decided_at timestamptz,
  executed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists proposed_actions_org_created_idx
  on public.proposed_actions (org_id, created_at desc);

create index if not exists proposed_actions_incident_idx
  on public.proposed_actions (incident_id);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid references public.incidents(id) on delete set null,
  action_id uuid references public.proposed_actions(id) on delete set null,
  actor text not null,
  event_type text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_org_created_idx
  on public.audit_logs (org_id, created_at desc);

create table if not exists public.trusted_targets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('ip', 'domain', 'account')),
  value text not null,
  label text not null,
  created_at timestamptz not null default now(),
  unique (org_id, kind, value)
);

-- Membership helper. Security definer avoids recursive RLS checks on organization_members.
create or replace function public.is_org_member(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.org_id = target_org_id
      and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_org_member(uuid) from public;
grant execute on function public.is_org_member(uuid) to authenticated;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.connectors enable row level security;
alter table public.security_events enable row level security;
alter table public.incidents enable row level security;
alter table public.proposed_actions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.trusted_targets enable row level security;

drop policy if exists "members can read their organization" on public.organizations;
create policy "members can read their organization"
  on public.organizations for select to authenticated
  using (public.is_org_member(id));

drop policy if exists "users can read their own membership" on public.organization_members;
create policy "users can read their own membership"
  on public.organization_members for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "members can read connectors" on public.connectors;
create policy "members can read connectors"
  on public.connectors for select to authenticated
  using (public.is_org_member(org_id));

drop policy if exists "members can read security events" on public.security_events;
create policy "members can read security events"
  on public.security_events for select to authenticated
  using (public.is_org_member(org_id));

drop policy if exists "members can read incidents" on public.incidents;
create policy "members can read incidents"
  on public.incidents for select to authenticated
  using (public.is_org_member(org_id));

drop policy if exists "members can read proposed actions" on public.proposed_actions;
create policy "members can read proposed actions"
  on public.proposed_actions for select to authenticated
  using (public.is_org_member(org_id));

drop policy if exists "members can read audit logs" on public.audit_logs;
create policy "members can read audit logs"
  on public.audit_logs for select to authenticated
  using (public.is_org_member(org_id));

drop policy if exists "members can read trusted targets" on public.trusted_targets;
create policy "members can read trusted targets"
  on public.trusted_targets for select to authenticated
  using (public.is_org_member(org_id));

-- Realtime: send Postgres changes to subscribed admins. RLS policies above still apply.
alter table public.security_events replica identity full;
alter table public.incidents replica identity full;
alter table public.proposed_actions replica identity full;
alter table public.audit_logs replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.security_events;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.incidents;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.proposed_actions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.audit_logs;
exception when duplicate_object then null;
end $$;

-- Seed the demo organization, connector, and never-block list.
insert into public.organizations (id, name)
values ('00000000-0000-4000-8000-000000000001', 'Acme Demo Shop')
on conflict (id) do update set name = excluded.name;

insert into public.connectors (id, org_id, name, source_type, status, last_seen_at)
values (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000001',
  'demo-replay',
  'demo',
  'connected',
  now()
)
on conflict (org_id, name) do update
set source_type = excluded.source_type, status = excluded.status;

insert into public.trusted_targets (id, org_id, kind, value, label)
values
  (
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000000001',
    'ip',
    '203.0.113.10',
    'Acme HQ office IP'
  ),
  (
    '00000000-0000-4000-8000-000000000202',
    '00000000-0000-4000-8000-000000000001',
    'domain',
    'acme-demo.test',
    'Acme Demo Shop domain'
  ),
  (
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000000001',
    'account',
    'maya@acme-demo.test',
    'IT admin Maya'
  )
on conflict (org_id, kind, value) do update
set label = excluded.label;
