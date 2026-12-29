-- 1. 扩展 drill_tasks 表：记录学生互动改写提交、AI 判分反馈与完成时间
alter table public.drill_tasks
  add column if not exists user_submission text,
  add column if not exists ai_feedback jsonb,
  add column if not exists completed_at timestamptz;

-- 2. 扩展 ai_usage_logs.route 约束，支持交互式微训练判分计量
alter table public.ai_usage_logs
  drop constraint if exists ai_usage_logs_route_check;
alter table public.ai_usage_logs
  add constraint ai_usage_logs_route_check
  check (route in ('api', 'regenerate', 'server_action', 'drill_eval'));

-- 3. 新增游客免注册试用防刷日志表（完全锁定直接表访问，仅通过 SECURITY DEFINER 窄 RPC 写入）
create table if not exists public.guest_trial_logs (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists guest_trial_logs_ip_created_idx
  on public.guest_trial_logs(ip_hash, created_at desc);

alter table public.guest_trial_logs enable row level security;
alter table public.guest_trial_logs force row level security;

revoke all on table public.guest_trial_logs from public, anon, authenticated;

create or replace function public.consume_guest_trial_quota(
  p_ip_hash text,
  p_max_per_day integer default 3
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_limit integer := greatest(1, coalesce(p_max_per_day, 3));
begin
  if p_ip_hash is null or length(trim(p_ip_hash)) < 16 then
    return false;
  end if;

  select count(*)
  into v_count
  from public.guest_trial_logs
  where ip_hash = p_ip_hash
    and created_at >= now() - interval '24 hours';

  if v_count >= v_limit then
    return false;
  end if;

  insert into public.guest_trial_logs (ip_hash)
  values (p_ip_hash);

  return true;
end;
$$;

revoke all on function public.consume_guest_trial_quota(text, integer) from public;
grant execute on function public.consume_guest_trial_quota(text, integer) to anon, authenticated;
