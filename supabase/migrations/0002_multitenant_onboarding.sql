-- Multi-company workspaces, public onboarding, connector pairing, and real action delivery.

alter table public.organizations
  add column if not exists industry text not null default 'Other',
  add column if not exists timezone text not null default 'UTC',
  add column if not exists default_mode text not null default 'monitor'
    check (default_mode in ('monitor', 'protect')),
  add column if not exists onboarding_completed boolean not null default false;

alter table public.organization_members
  add column if not exists email text not null default '',
  add column if not exists display_name text not null default '',
  add column if not exists job_role text not null default 'Other',
  add column if not exists access_level text not null default 'member'
    check (access_level in ('owner', 'admin', 'member'));

update public.organization_members
set access_level = 'owner',
    email = case when email = '' then 'maya@acme-demo.test' else email end,
    display_name = case when display_name = '' then 'Maya' else display_name end,
    job_role = case when job_role = 'Other' then 'IT Administrator' else job_role end
where org_id = '00000000-0000-4000-8000-000000000001'
  and role = 'admin';

alter table public.connectors
  add column if not exists mode text not null default 'monitor'
    check (mode in ('monitor', 'protect')),
  add column if not exists watch_preferences jsonb not null default
    '{"login_failed":true,"login_succeeded":true,"file_download":true,"firewall_event":true,"link_clicked":true,"log_note":true}'::jsonb,
  add column if not exists token_hash text,
  add column if not exists pairing_code_hash text,
  add column if not exists pairing_expires_at timestamptz,
  add column if not exists paired_at timestamptz;

update public.connectors
set paired_at = coalesce(paired_at, now()),
    last_seen_at = coalesce(last_seen_at, now())
where id = '00000000-0000-4000-8000-000000000101';

alter table public.security_events
  add column if not exists connector_id uuid references public.connectors(id) on delete set null;

alter table public.proposed_actions
  add column if not exists connector_id uuid references public.connectors(id) on delete set null,
  add column if not exists delivery_status text not null default 'simulated'
    check (delivery_status in ('simulated', 'queued', 'delivered', 'failed', 'not_applicable')),
  add column if not exists delivered_at timestamptz,
  add column if not exists delivery_error text;

create unique index if not exists connectors_token_hash_idx
  on public.connectors (token_hash)
  where token_hash is not null;

create index if not exists connectors_pairing_code_hash_idx
  on public.connectors (pairing_code_hash)
  where pairing_code_hash is not null;

create index if not exists security_events_connector_idx
  on public.security_events (connector_id, occurred_at desc);

update public.organizations
set industry = 'E-commerce / Retail',
    onboarding_completed = true,
    default_mode = 'monitor'
where id = '00000000-0000-4000-8000-000000000001';

-- Public sign-up creates the auth user and organization through the server using the
-- service-role key, so authenticated members only need read policies for the dashboard.
drop policy if exists "members can read organization members" on public.organization_members;
create policy "members can read organization members"
  on public.organization_members for select to authenticated
  using (public.is_org_member(org_id));
