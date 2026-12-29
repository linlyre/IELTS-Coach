-- 1. 放宽 user_profiles 与 writing_reports 分数/水平约束，覆盖 4.5-8.5 考生
alter table public.user_profiles
  drop constraint if exists user_profiles_target_band_check;
alter table public.user_profiles
  add constraint user_profiles_target_band_check
  check (target_band in (5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5));

alter table public.user_profiles
  drop constraint if exists user_profiles_current_level_check;
alter table public.user_profiles
  add constraint user_profiles_current_level_check
  check (current_level in ('4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '不确定'));

alter table public.writing_reports
  drop constraint if exists writing_reports_target_band_check;
alter table public.writing_reports
  add constraint writing_reports_target_band_check
  check (target_band in (5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5));

-- 2. 扩展 essays 表：为复写对比预留 parent_essay_id，并支持幂等键防重复提交
alter table public.essays
  add column if not exists parent_essay_id uuid references public.essays(id) on delete set null,
  add column if not exists idempotency_key text;

create index if not exists essays_parent_essay_id_idx
  on public.essays(parent_essay_id)
  where parent_essay_id is not null;

create unique index if not exists essays_user_idempotency_key_idx
  on public.essays(user_id, idempotency_key)
  where user_id is not null and idempotency_key is not null;

-- 3. 新增 ai_usage_logs 表：用于跨实例分布式限流与单次批改成本计量
create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  report_id uuid references public.writing_reports(id) on delete set null,
  route text not null check (route in ('api', 'regenerate', 'server_action')),
  provider text not null default 'gemini',
  model text not null,
  status text not null check (status in ('started', 'completed', 'failed')),
  prompt_tokens integer check (prompt_tokens >= 0),
  completion_tokens integer check (completion_tokens >= 0),
  total_tokens integer check (total_tokens >= 0),
  latency_ms integer check (latency_ms >= 0),
  estimated_cost_usd numeric(10, 6) check (estimated_cost_usd >= 0),
  error_reason text,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_logs_user_created_idx
  on public.ai_usage_logs(user_id, created_at desc);

create index if not exists ai_usage_logs_report_id_idx
  on public.ai_usage_logs(report_id)
  where report_id is not null;

alter table public.ai_usage_logs enable row level security;
alter table public.ai_usage_logs force row level security;

grant select, insert, update on public.ai_usage_logs to authenticated;

drop policy if exists "Users can read own AI usage logs" on public.ai_usage_logs;
create policy "Users can read own AI usage logs"
  on public.ai_usage_logs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own AI usage logs" on public.ai_usage_logs;
create policy "Users can insert own AI usage logs"
  on public.ai_usage_logs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own AI usage logs" on public.ai_usage_logs;
create policy "Users can update own AI usage logs"
  on public.ai_usage_logs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 4. 新增原子事务 RPC：单事务保存完成报告并重建子表，同时保留用户已有反思笔记
create or replace function public.save_completed_writing_report(
  p_report_id uuid,
  p_ai_json jsonb,
  p_coach_summary text,
  p_diagnostic_band numeric,
  p_target_band numeric,
  p_word_count integer,
  p_biggest_gap text,
  p_priority_fix text,
  p_next_practice_suggestion text,
  p_criteria jsonb,
  p_weakness_tags jsonb,
  p_preview_items jsonb,
  p_reflection_questions jsonb,
  p_drill_tasks jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_essay_id uuid;
  v_reflection_completed boolean := false;
begin
  v_user_id := (select auth.uid());

  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.writing_reports
  set
    ai_json = p_ai_json,
    biggest_gap = p_biggest_gap,
    coach_summary = p_coach_summary,
    criteria = p_criteria,
    diagnostic_band = p_diagnostic_band,
    error_message = null,
    generated_at = now(),
    next_practice_suggestion = p_next_practice_suggestion,
    priority_fix = p_priority_fix,
    status = 'completed',
    target_band = p_target_band,
    word_count = p_word_count
  where id = p_report_id
    and user_id = v_user_id
  returning essay_id into v_essay_id;

  if v_essay_id is null then
    raise exception 'Writing report not found or access denied';
  end if;

  delete from public.weakness_tags
  where report_id = p_report_id
    and user_id = v_user_id;

  delete from public.improvement_preview_items
  where report_id = p_report_id
    and user_id = v_user_id;

  delete from public.drill_tasks
  where report_id = p_report_id
    and user_id = v_user_id;

  if jsonb_typeof(coalesce(p_weakness_tags, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(p_weakness_tags, '[]'::jsonb)) > 0 then
    insert into public.weakness_tags (
      report_id,
      user_id,
      is_demo,
      category,
      tag,
      severity,
      explanation,
      evidence
    )
    select
      p_report_id,
      v_user_id,
      false,
      item->>'category',
      item->>'tag',
      coalesce(nullif(item->>'severity', ''), 'medium')::public.weakness_severity,
      item->>'explanation',
      item->>'evidence'
    from jsonb_array_elements(p_weakness_tags) as item;
  end if;

  if jsonb_typeof(coalesce(p_preview_items, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(p_preview_items, '[]'::jsonb)) > 0 then
    insert into public.improvement_preview_items (
      report_id,
      user_id,
      is_demo,
      item_type,
      sort_order,
      original_text,
      ai_response,
      issue,
      category,
      explanation,
      why_it_works,
      practice_tip,
      evaluation,
      evidence,
      next_step
    )
    select
      p_report_id,
      v_user_id,
      false,
      (item->>'item_type')::public.preview_item_type,
      coalesce((item->>'sort_order')::integer, 0),
      item->>'original_text',
      item->>'ai_response',
      item->>'issue',
      item->>'category',
      item->>'explanation',
      item->>'why_it_works',
      item->>'practice_tip',
      item->>'evaluation',
      item->>'evidence',
      item->>'next_step'
    from jsonb_array_elements(p_preview_items) as item;
  end if;

  insert into public.reflection_notes (
    report_id,
    user_id,
    is_demo,
    questions
  ) values (
    p_report_id,
    v_user_id,
    false,
    coalesce(p_reflection_questions, '[]'::jsonb)
  )
  on conflict (report_id) do update
  set
    questions = excluded.questions,
    updated_at = now()
  returning completed into v_reflection_completed;

  if jsonb_typeof(coalesce(p_drill_tasks, '[]'::jsonb)) = 'array'
     and jsonb_array_length(coalesce(p_drill_tasks, '[]'::jsonb)) > 0 then
    insert into public.drill_tasks (
      report_id,
      user_id,
      is_demo,
      title,
      description,
      focus_area,
      estimated_minutes,
      status
    )
    select
      p_report_id,
      v_user_id,
      false,
      item->>'title',
      item->>'description',
      item->>'focus_area',
      greatest(1, coalesce((item->>'estimated_minutes')::integer, 10)),
      'pending'::public.drill_status
    from jsonb_array_elements(p_drill_tasks) as item;
  end if;

  update public.essays
  set status = case
    when coalesce(v_reflection_completed, false) then 'in_progress'::public.essay_status
    else 'pending_reflection'::public.essay_status
  end
  where id = v_essay_id
    and user_id = v_user_id;
end;
$$;

revoke all on function public.save_completed_writing_report(
  uuid, jsonb, text, numeric, numeric, integer, text, text, text, jsonb, jsonb, jsonb, jsonb, jsonb
) from public, anon;

grant execute on function public.save_completed_writing_report(
  uuid, jsonb, text, numeric, numeric, integer, text, text, text, jsonb, jsonb, jsonb, jsonb, jsonb
) to authenticated;
