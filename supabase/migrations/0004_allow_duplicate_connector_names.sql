-- Beginners should be able to retry "Create pairing code" without inventing a new name.
-- Connectors are identified by id and token hash, so names do not need to be unique per company.
alter table public.connectors
  drop constraint if exists connectors_org_id_name_key;
