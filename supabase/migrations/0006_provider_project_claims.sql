-- A connected provider project belongs to one workspace. Additional accounts must be
-- invited into that workspace instead of connecting the same project a second time.
create unique index if not exists provider_connections_provider_project_unique
  on public.provider_connections (provider, project_id)
  where status = 'connected' and project_id is not null;
