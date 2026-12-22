-- Multi-Profissional & Multi-Marca (Ana + Rayane na mesma sala) & Trava Exclusiva de Admin do Sistema (Neri)
-- 1. Ajusta Rayane Kamila Morais de 'owner' para 'professional' em clinic_members
update public.clinic_members
set role = 'professional'
where user_id = 'f0677a31-802c-4133-b9c7-25bb692a8e83'
  and role = 'owner';

-- 2. Permite que 'owner' e 'professional' ativos com sessão MFA válida operem o atendimento clínico compartilhado
create or replace function public.app_workspace_require_actor(p_clinic uuid, p_actor uuid, p_session uuid)
returns void
language plpgsql
set search_path to 'pg_catalog', 'public'
as $function$
begin
  if not exists(
    select 1
    from public.clinic_members
    where clinic_id = p_clinic
      and user_id = p_actor
      and role in ('owner', 'professional')
      and status = 'active'
  ) or not public.clinic_validate_auth_session(p_actor, p_session) then
    raise exception 'workspace_access_denied' using errcode = '42501';
  end if;
end;
$function$;

-- 3. Trava exclusiva de Administrador Estrutural do Sistema (Rodney Neri: c069aff2-9b81-408d-8dfe-3411f9c9419b)
create or replace function public.app_workspace_require_system_admin(p_clinic uuid, p_actor uuid, p_session uuid)
returns void
language plpgsql
set search_path to 'pg_catalog', 'public'
as $function$
begin
  perform public.app_workspace_require_actor(p_clinic, p_actor, p_session);
  if p_actor <> 'c069aff2-9b81-408d-8dfe-3411f9c9419b'::uuid then
    raise exception 'system_admin_required' using errcode = '42501';
  end if;
end;
$function$;

-- 4. Atualiza vínculo de perfil clínico aceitando integrantes 'owner' ou 'professional', exigindo Admin Neri para alterar
create or replace function public.app_workspace_configure_clinical_profile(
  p_clinic uuid,
  p_actor uuid,
  p_session uuid,
  p_operation uuid,
  p_professional text,
  p_member uuid,
  p_expected_version integer,
  p_status text,
  p_reason text
)
returns jsonb
language plpgsql
set search_path to ''
as $function$
declare
  old public.app_workspace_clinical_profiles;
  prior public.app_workspace_clinical_profiles;
  fresh public.app_workspace_clinical_profiles;
  person jsonb;
  fp text;
begin
  perform public.app_workspace_require_system_admin(p_clinic, p_actor, p_session);
  if p_operation is null or nullif(p_professional, '') is null or p_member is null or p_expected_version is null or p_expected_version < 0 or p_status is null or p_status not in ('active', 'revoked') or length(btrim(coalesce(p_reason, ''))) not between 3 and 500 or p_reason ~ '[[:cntrl:]]' then
    raise exception 'clinical_configuration_invalid' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('app-workspace:' || p_clinic::text, 0));
  fp := md5(jsonb_build_array(p_professional, p_member, p_expected_version, p_status, btrim(p_reason))::text);
  select * into prior from public.app_workspace_clinical_profiles where clinic_id = p_clinic and id = p_operation;
  if found then
    if prior.fingerprint <> fp then raise exception 'operation_reused' using errcode = '23505'; end if;
    return (to_jsonb(prior) - 'fingerprint') || jsonb_build_object('replayed', true);
  end if;
  select * into old from public.app_workspace_clinical_profiles where clinic_id = p_clinic and professional_id = p_professional order by version desc limit 1;
  if coalesce(old.version, 0) <> p_expected_version then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;
  select x into person from public.app_workspaces w cross join lateral jsonb_array_elements(w.state #> '{clinic,professionals}') x where w.clinic_id = p_clinic and x ->> 'id' = p_professional;
  if person is null then raise exception 'clinical_professional_missing' using errcode = '22023'; end if;
  if p_status = 'active' and (
    (person ->> 'active')::boolean is not true
    or person ->> 'role' = 'secretaria'
    or (person ->> 'canAttend')::boolean is false
    or not exists(
      select 1 from public.clinic_members
      where clinic_id = p_clinic and user_id = p_member and status = 'active' and role in ('owner', 'professional')
    )
  ) then
    raise exception 'clinical_professional_unavailable' using errcode = '22023';
  end if;
  if p_status = 'revoked' and (old.id is null or old.user_id <> p_member) then
    raise exception 'clinical_configuration_invalid' using errcode = '22023';
  end if;
  insert into public.app_workspace_clinical_profiles(id, clinic_id, professional_id, user_id, professional_name, professional_snapshot, version, status, reason, fingerprint, configured_by)
  values(p_operation, p_clinic, p_professional, p_member, person ->> 'name', person, coalesce(old.version, 0) + 1, p_status, btrim(p_reason), fp, p_actor)
  returning * into fresh;
  return (to_jsonb(fresh) - 'fingerprint') || jsonb_build_object('replayed', false);
end;
$function$;
