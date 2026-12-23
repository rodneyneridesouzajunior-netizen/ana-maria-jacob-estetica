begin;

-- 1. Trava estrutural de Administrador do Sistema dentro de app_workspace_commit:
--    Na clínica primária (34a18ef9-28c2-426a-afb3-eaa732ffed58), apenas o Neri
--    (c069aff2-9b81-408d-8dfe-3411f9c9419b) pode alterar state.clinic além de
--    blocks e readAlerts. Em clínicas sintéticas de testes, role = 'owner'
--    preserva acesso de administrador da clínica sintética.
create or replace function public.app_workspace_commit(
  p_clinic uuid,
  p_actor uuid,
  p_session uuid,
  p_operation uuid,
  p_fingerprint text,
  p_expected bigint,
  p_state jsonb,
  p_state_hash text
)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  w public.app_workspaces;
  op public.app_workspace_operations;
  ver public.app_workspace_versions;
  target bigint;
  is_system_admin boolean;
begin
  perform public.app_workspace_require_actor(p_clinic, p_actor, p_session);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('app-workspace:' || p_clinic::text, 0));
  select * into op from public.app_workspace_operations where clinic_id = p_clinic and operation_id = p_operation;
  if found then
    if op.kind <> 'commit' or op.fingerprint <> p_fingerprint then
      raise exception 'operation_reused' using errcode = '23505';
    end if;
    select * into ver from public.app_workspace_versions where clinic_id = p_clinic and revision = op.revision;
    return pg_catalog.jsonb_build_object(
      'replayed', true,
      'revision', ver.revision,
      'state', ver.state,
      'state_hash', ver.state_hash,
      'updated_at', ver.created_at
    );
  end if;

  select * into w from public.app_workspaces where clinic_id = p_clinic for update;
  if coalesce(w.revision, 0) <> p_expected then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;

  if p_clinic = '34a18ef9-28c2-426a-afb3-eaa732ffed58'::uuid then
    is_system_admin := (
      p_actor = 'c069aff2-9b81-408d-8dfe-3411f9c9419b'::uuid
      and exists(
        select 1 from public.clinic_members
        where clinic_id = p_clinic and user_id = p_actor and status = 'active' and role = 'owner'
      )
    );
  else
    is_system_admin := exists(
      select 1 from public.clinic_members
      where clinic_id = p_clinic and user_id = p_actor and status = 'active' and role = 'owner'
    );
  end if;

  if w.clinic_id is not null
     and not is_system_admin
     and (coalesce(w.state -> 'clinic', '{}'::jsonb) - 'blocks' - 'readAlerts')
         is distinct from
         (coalesce(p_state -> 'clinic', '{}'::jsonb) - 'blocks' - 'readAlerts')
  then
    raise exception 'system_admin_required' using errcode = '42501';
  end if;

  target = p_expected + 1;
  if p_expected < 0
     or p_state ->> 'schema' <> '1'
     or (p_state ->> 'revision')::bigint <> target
     or pg_catalog.jsonb_typeof(p_state) <> 'object'
     or pg_catalog.octet_length(p_state::text) > 5000000
     or p_state_hash !~ '^[a-f0-9]{64}$'
  then
    raise exception 'invalid_workspace_state' using errcode = '22023';
  end if;

  insert into public.app_workspaces(clinic_id, revision, state, state_hash, updated_by)
  values(p_clinic, target, p_state, p_state_hash, p_actor)
  on conflict(clinic_id) do update
    set revision = excluded.revision,
        state = excluded.state,
        state_hash = excluded.state_hash,
        updated_by = excluded.updated_by,
        updated_at = pg_catalog.now();

  insert into public.app_workspace_versions(clinic_id, revision, state, state_hash, actor_id, operation_id)
  values(p_clinic, target, p_state, p_state_hash, p_actor, p_operation);

  insert into public.app_workspace_operations(clinic_id, operation_id, actor_id, kind, fingerprint, status, revision)
  values(p_clinic, p_operation, p_actor, 'commit', p_fingerprint, 'committed', target);

  return pg_catalog.jsonb_build_object(
    'replayed', false,
    'revision', target,
    'state', p_state,
    'state_hash', p_state_hash,
    'updated_at', pg_catalog.now()
  );
end;
$$;

revoke all on function public.app_workspace_commit(uuid, uuid, uuid, uuid, text, bigint, jsonb, text)
  from public, anon, authenticated, service_role;
grant execute on function public.app_workspace_commit(uuid, uuid, uuid, uuid, text, bigint, jsonb, text)
  to service_role;

-- 2. Leitura das solicitações do site para contas 'owner' e 'professional' ativas
--    no app conectado (preservando crm_site_booking_list owner-only para o CRM legado).
create or replace function public.crm_site_booking_list_workspace(
  p_clinic_id uuid,
  p_actor_id uuid,
  p_status text default 'pending',
  p_limit integer default 100,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_status text := pg_catalog.lower(pg_catalog.btrim(coalesce(p_status, 'pending')));
  v_total integer;
  v_pending integer;
  v_items jsonb;
begin
  if p_clinic_id is null or p_actor_id is null or not exists(
    select 1
    from public.clinic_members member
    where member.clinic_id = p_clinic_id
      and member.user_id = p_actor_id
      and member.status = 'active'
      and member.role in ('owner', 'professional')
  ) then
    raise exception 'workspace_access_denied' using errcode = '42501';
  end if;

  if v_status not in ('pending', 'accepted', 'archived', 'all')
     or p_limit is null or p_limit not between 1 and 200
     or p_offset is null or p_offset not between 0 and 100000 then
    raise exception 'site_booking_invalid_list' using errcode = '22023';
  end if;

  select pg_catalog.count(*)::integer into v_pending
  from private.crm_site_booking_requests request
  where request.clinic_id = p_clinic_id and request.status = 'pending';

  select pg_catalog.count(*)::integer into v_total
  from private.crm_site_booking_requests request
  where request.clinic_id = p_clinic_id
    and (v_status = 'all' or request.status = v_status);

  select coalesce(pg_catalog.jsonb_agg(item.row_json order by item.created_at, item.id), '[]'::jsonb)
  into v_items
  from (
    select
      request.id,
      request.created_at,
      pg_catalog.jsonb_build_object(
        'id', request.id,
        'nome', request.full_name,
        'telefone', request.phone,
        'primeira_visita', request.visit_kind,
        'interesse', request.interest,
        'data_preferida', request.preferred_date,
        'periodo', request.preferred_period,
        'consentimento_contato', request.contact_consent,
        'consentimento_versao', request.consent_version,
        'status', request.status,
        'lead_id', request.lead_id,
        'decisao', request.decision_kind,
        'versao', request.version,
        'version', request.version,
        'recebido_em', request.created_at,
        'created_at', request.created_at,
        'criado_em', request.created_at,
        'atualizado_em', request.updated_at,
        'tratado_em', request.handled_at
      ) as row_json
    from private.crm_site_booking_requests request
    where request.clinic_id = p_clinic_id
      and (v_status = 'all' or request.status = v_status)
    order by request.created_at, request.id
    limit p_limit offset p_offset
  ) item;

  return pg_catalog.jsonb_build_object(
    'solicitacoes_site', v_items,
    'total', v_total,
    'pendentes', v_pending,
    'limit', p_limit,
    'offset', p_offset,
    'has_more', p_offset + pg_catalog.jsonb_array_length(v_items) < v_total
  );
end;
$function$;

revoke all on function public.crm_site_booking_list_workspace(uuid, uuid, text, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.crm_site_booking_list_workspace(uuid, uuid, text, integer, integer)
  to service_role;

commit;
