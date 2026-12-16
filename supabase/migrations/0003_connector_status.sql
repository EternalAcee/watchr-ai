-- Allow connectors to start in the "waiting for pairing" state.
do $$
declare
  constraint_row record;
begin
  for constraint_row in
    select conname
    from pg_constraint
    where conrelid = 'public.connectors'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%status%'
  loop
    execute format('alter table public.connectors drop constraint %I', constraint_row.conname);
  end loop;
end $$;

alter table public.connectors
  add constraint connectors_status_check
  check (status in ('waiting', 'connected', 'paused'));
