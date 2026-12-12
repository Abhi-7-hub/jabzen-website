-- Apply after 0008. Both RPCs run as the authenticated caller under existing RLS.
create or replace function public.claim_chat_turn(
  ws uuid, conv uuid, request_key text, prompt text, lang text, title_hint text, retry uuid
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  actor uuid := auth.uid();
  c public.conversations;
  u public.conversation_messages;
  a public.conversation_messages;
  attempt uuid := gen_random_uuid();
  fresh boolean := false;
  replay boolean := false;
begin
  if actor is null or prompt is null or length(prompt) not between 1 and 4000
     or not exists(select 1 from public.workspaces where id=ws) then
    raise insufficient_privilege;
  end if;
  -- Serialize only the short claim, never provider work. Covers concurrent first turns.
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ws::text, 0));
  if retry is not null then
    select * into strict a from public.conversation_messages
      where id=retry and conversation_id=conv and workspace_id=ws and user_id=actor and role='assistant' for update;
    select * into strict u from public.conversation_messages
      where conversation_id=conv and workspace_id=ws and user_id=actor and role='user'
      and created_at < a.created_at order by created_at desc limit 1;
    if u.content <> prompt or (a.client_request_id is not null and
      a.client_request_id is distinct from 'asst-'||u.client_request_id)
      or (a.status='streaming' and coalesce((a.metadata->>'started')::timestamptz,a.created_at)>now()-interval '90 seconds')
      then return '{"conflict":true}'; end if;
    -- Retain the prior answer until a successful replacement commits.
    update public.conversation_messages set status='streaming',
      metadata=metadata || jsonb_build_object('attempt',attempt,'started',clock_timestamp(),
        'prior',case when status='streaming' then coalesce(metadata->>'prior','interrupted') else status end)
      where id=a.id returning * into strict a;
  else
    if request_key is not null then
      select * into u from public.conversation_messages where workspace_id=ws and user_id=actor
        and role='user' and client_request_id=request_key order by created_at limit 1;
    end if;
    if u.id is not null then
      if u.content<>prompt or (conv is not null and conv<>u.conversation_id)
        or coalesce(u.metadata->>'language',lang)<>lang then return '{"conflict":true}'; end if;
      conv:=u.conversation_id;
      select * into strict a from public.conversation_messages where conversation_id=conv and workspace_id=ws
        and user_id=actor and role='assistant' and client_request_id='asst-'||request_key;
      if a.status<>'completed' then return '{"conflict":true}'; end if;
      replay:=true;
    end if;
  end if;
  if conv is null then
    insert into public.conversations(workspace_id,user_id,title,language_mode)
      values(ws,actor,title_hint,lang) returning * into strict c;
    fresh:=true;
  else
    select * into strict c from public.conversations where id=conv and user_id=actor and workspace_id=ws;
  end if;
  if u.id is null then
    insert into public.conversation_messages(conversation_id,workspace_id,user_id,role,content,client_request_id,created_at,metadata)
      values(c.id,ws,actor,'user',prompt,request_key,clock_timestamp(),jsonb_build_object('language',lang)) returning * into strict u;
    insert into public.conversation_messages(conversation_id,workspace_id,user_id,role,content,client_request_id,status,created_at,metadata)
      values(c.id,ws,actor,'assistant','','asst-'||request_key,'streaming',clock_timestamp(),
        jsonb_build_object('attempt',attempt,'started',clock_timestamp())) returning * into strict a;
  end if;
  return jsonb_build_object('conversationId',c.id,'conversationTitle',c.title,'isNewConversation',fresh,
    'userMessageId',u.id,'assistantMessageId',a.id,'attempt',attempt,'replay',replay,'text',a.content,
    'prior',a.metadata->>'prior','priorMetadata',a.metadata-'prior'-'started'-'attempt','before',u.created_at);
end $$;

revoke all on function public.claim_chat_turn(uuid,uuid,text,text,text,text,uuid) from public,anon;
grant execute on function public.claim_chat_turn(uuid,uuid,text,text,text,text,uuid) to authenticated;
create index if not exists idx_chat_request_lookup on public.conversation_messages
  (workspace_id,user_id,client_request_id) where role='user' and client_request_id is not null;

create or replace function public.transition_evolution(
  ws uuid, proposal uuid, operation text, expected jsonb, reason text
) returns public.evolution_proposals language plpgsql security invoker set search_path='' as $$
declare
  actor uuid:=auth.uid();
  p public.evolution_proposals;
  prefs public.user_preferences;
  snapshot jsonb;
  changes jsonb;
  keys text[];
begin
  -- Preferences are user-wide, so serialize across workspaces too.
  perform pg_advisory_xact_lock(hashtextextended(actor::text,1));
  select * into strict p from public.evolution_proposals where id=proposal and workspace_id=ws
    and user_id=actor for update;
  if p.config_patch is distinct from expected or
    not ((operation in ('approve_apply','reject') and p.status in ('proposed','validated'))
      or (operation='rollback' and p.status='active')) or operation is null then
    raise exception 'Stale proposal' using errcode='40001';
  end if;
  if operation='reject' then
    update public.evolution_proposals set status='rejected',validation_notes=reason
      where id=p.id returning * into strict p;
  else
    select array_agg(key) into keys from jsonb_object_keys(expected) as key;
    if keys is null or not keys <@ array['preferred_language','proactive_frequency','communication_formality',
      'response_length','humor_level','friendliness','preferred_style'] then raise exception 'Invalid keys'; end if;
    if operation='approve_apply' then
      insert into public.user_preferences(user_id) values(actor) on conflict(user_id) do nothing;
    end if;
    select * into strict prefs from public.user_preferences where user_id=actor for update;
    select jsonb_object_agg(key,value) into snapshot from jsonb_each(to_jsonb(prefs)) where key=any(keys);
    if operation='approve_apply' then
      if exists(select 1 from public.evolution_proposals where user_id=actor and status='active'
        and config_patch ?| keys) then raise exception 'Overlapping active change' using errcode='40001'; end if;
      changes:=expected;
      update public.evolution_proposals set status='active',previous_snapshot=snapshot,activated_at=clock_timestamp()
        where id=p.id returning * into strict p;
    else
      if snapshot<>expected or p.previous_snapshot-keys <> '{}'::jsonb or not p.previous_snapshot ?& keys
        or exists(select 1 from public.evolution_proposals where user_id=actor and status='active'
          and id<>p.id and config_patch ?| keys and activated_at>=p.activated_at)
        then raise exception 'Preference conflict' using errcode='40001'; end if;
      changes:=p.previous_snapshot;
      update public.evolution_proposals set status='rolled_back',rollback_reason=reason,rolled_back_at=clock_timestamp()
        where id=p.id returning * into strict p;
    end if;
    if exists(select 1 from jsonb_each(changes) where jsonb_typeof(value)<>'string') then raise exception 'Invalid values'; end if;
    prefs:=jsonb_populate_record(prefs,changes);
    if prefs.preferred_language not in ('auto','en','hi','hinglish') or prefs.proactive_frequency not in ('quiet','balanced','proactive')
      or prefs.communication_formality not in ('casual','balanced','formal')
      or prefs.response_length not in ('concise','balanced','detailed')
      or prefs.humor_level not in ('off','subtle','natural')
      or prefs.friendliness not in ('direct','warm','supportive')
      or length(trim(prefs.preferred_style)) not between 2 and 60 then raise exception 'Invalid preference'; end if;
    update public.user_preferences set preferred_language=prefs.preferred_language,
      proactive_frequency=prefs.proactive_frequency,communication_formality=prefs.communication_formality,
      response_length=prefs.response_length,humor_level=prefs.humor_level,friendliness=prefs.friendliness,
      preferred_style=prefs.preferred_style,updated_at=clock_timestamp() where user_id=actor returning * into strict prefs;
  end if;
  insert into public.audit_logs(user_id,workspace_id,action,resource_type,resource_id)
    values(actor,ws,'evolution.'||case p.status when 'active' then 'activated' else p.status end,'evolution_proposal',p.id::text);
  return p;
end $$;
revoke all on function public.transition_evolution(uuid,uuid,text,jsonb,text) from public,anon;
grant execute on function public.transition_evolution(uuid,uuid,text,jsonb,text) to authenticated;
