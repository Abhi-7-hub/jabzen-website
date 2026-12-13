-- REVIEW ONLY. Outside the migration runner until approved.
begin;
alter table public.user_preferences add column android_dna jsonb
  check (android_dna is null or (jsonb_typeof(android_dna)='object' and pg_column_size(android_dna)<4096));
create table public.sync_tombstones(
  owner_id uuid not null references public.profiles(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  kind text not null check (kind in ('MEMORY','TASK','REMINDER','GOAL','RELATIONSHIP')),
  id uuid not null,
  sync_revision bigint not null,
  updated_at timestamptz not null default clock_timestamp(),
  primary key(owner_id,workspace_id,id)
);
alter table public.sync_tombstones enable row level security;
revoke all on public.sync_tombstones from public, anon, authenticated;
grant select on public.sync_tombstones to authenticated;
create policy read_own_deletions on public.sync_tombstones for select to authenticated
 using (owner_id=(select auth.uid()) and exists(select 1 from public.workspace_memberships m
 where m.workspace_id=sync_tombstones.workspace_id and m.user_id=(select auth.uid())));

-- Only triggers write deletion receipts. No content is retained.
create function public.track_android_revision() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; kind text; row_data jsonb;
begin
  if tg_op='INSERT' then row_data:=to_jsonb(new); else row_data:=to_jsonb(old); end if;
  actor:=coalesce(row_data->>'owner_id',row_data->>'created_by')::uuid;
  if tg_op='DELETE' then
    kind:=case tg_table_name when 'memory_records' then 'MEMORY'
      when 'relationships' then 'RELATIONSHIP' when 'goals' then 'GOAL'
      when 'tasks' then case when old.sync_fields->>'type'='REMINDER' then 'REMINDER' else 'TASK' end end;
    insert into public.sync_tombstones(owner_id,workspace_id,kind,id,sync_revision)
      select actor,old.workspace_id,kind,old.id,old.sync_revision+1
      where exists(select 1 from public.profiles where id=actor)
        and exists(select 1 from public.workspaces where id=old.workspace_id);
    return old;
  end if;
  if tg_op='INSERT' then
    if exists(select 1 from public.sync_tombstones t where t.owner_id=actor
       and t.workspace_id=new.workspace_id and t.id=new.id) then
      raise unique_violation using message='Deleted record';
    end if;
    new.sync_revision:=1;
  else
    if new.id<>old.id or new.workspace_id<>old.workspace_id or
       coalesce(to_jsonb(new)->>'owner_id',to_jsonb(new)->>'created_by')::uuid<>actor then
      raise insufficient_privilege;
    end if;
    if tg_table_name='memory_records' and
       (to_jsonb(new)-array['last_retrieved_at','retrieval_count','updated_at','sync_revision','search_vector'])
       =(row_data-array['last_retrieved_at','retrieval_count','updated_at','sync_revision','search_vector']) then
       new.sync_revision:=old.sync_revision; new.updated_at:=old.updated_at; return new;
    end if;
    new.sync_revision:=old.sync_revision+1;
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;
revoke all on function public.track_android_revision() from public,anon,authenticated;
do $$
declare tbl text;
begin
  foreach tbl in array array['memory_records','tasks','goals','relationships'] loop
    execute format('alter table public.%I add column sync_revision bigint not null default 1,
      add column sync_fields jsonb not null default ''{}'' check(jsonb_typeof(sync_fields)=''object'' and pg_column_size(sync_fields)<32768)',tbl);
    execute format('create trigger android_revision before insert or update or delete on public.%I
      for each row execute function public.track_android_revision()',tbl);
    execute format('create index on public.%I(workspace_id,updated_at,id)',tbl);
  end loop;
end $$;
notify pgrst,'reload schema';
commit;
