-- Prompt Vault schema
-- Supabase SQL Editor에서 전체 내용을 실행하세요.

create extension if not exists pgcrypto;

create table if not exists public.prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title varchar(100) not null check (char_length(trim(title)) >= 2),
  content text not null check (char_length(trim(content)) > 0),
  description varchar(180) not null default '',
  ai_tool text not null check (ai_tool in ('ChatGPT', 'Claude', 'Gemini', 'Midjourney', 'Cursor', '기타')),
  category text not null check (category in ('업무', '개발', '글쓰기', '이미지 생성', '분석', '학습', '기타')),
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  usage_count integer not null default 0 check (usage_count >= 0),
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint prompts_tags_limit check (cardinality(tags) <= 10)
);

create index if not exists prompts_user_updated_idx on public.prompts(user_id, updated_at desc);
create index if not exists prompts_user_category_idx on public.prompts(user_id, category);
create index if not exists prompts_user_favorite_idx on public.prompts(user_id, is_favorite) where is_favorite = true;

create table if not exists public.prompt_versions (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  version_no integer not null check (version_no > 0),
  title varchar(100) not null,
  content text not null,
  description varchar(180) not null default '',
  ai_tool text not null,
  category text not null,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique(prompt_id, version_no)
);

create index if not exists prompt_versions_prompt_version_idx on public.prompt_versions(prompt_id, version_no desc);

-- 수정 전 스냅샷을 자동 보관한다. 즐겨찾기/사용 횟수 변경은 버전으로 남기지 않는다.
create or replace function public.archive_prompt_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  next_version integer;
begin
  if (old.title, old.content, old.description, old.ai_tool, old.category, old.tags)
     is distinct from
     (new.title, new.content, new.description, new.ai_tool, new.category, new.tags) then
    select coalesce(max(version_no), 0) + 1 into next_version
      from public.prompt_versions where prompt_id = old.id;
    insert into public.prompt_versions (
      prompt_id, version_no, title, content, description, ai_tool, category, tags
    ) values (
      old.id, next_version, old.title, old.content, old.description, old.ai_tool, old.category, old.tags
    );
  end if;
  return new;
end;
$$;

drop trigger if exists prompts_archive_version on public.prompts;
create trigger prompts_archive_version
after update on public.prompts
for each row execute function public.archive_prompt_version();

create or replace function public.set_prompt_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists prompts_set_updated_at on public.prompts;
create trigger prompts_set_updated_at
before update on public.prompts
for each row execute function public.set_prompt_updated_at();

-- 클라이언트가 임의의 사용 횟수를 전달하지 않도록 서버에서 원자적으로 증가시킨다.
create or replace function public.increment_prompt_usage(target_prompt_id uuid)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_count integer;
begin
  update public.prompts
     set usage_count = usage_count + 1,
         last_used_at = now()
   where id = target_prompt_id
     and user_id = auth.uid()
  returning usage_count into new_count;
  return new_count;
end;
$$;

alter table public.prompts enable row level security;
alter table public.prompt_versions enable row level security;

drop policy if exists "Users can view their prompts" on public.prompts;
create policy "Users can view their prompts" on public.prompts
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create their prompts" on public.prompts;
create policy "Users can create their prompts" on public.prompts
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their prompts" on public.prompts;
create policy "Users can update their prompts" on public.prompts
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete their prompts" on public.prompts;
create policy "Users can delete their prompts" on public.prompts
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can view versions of their prompts" on public.prompt_versions;
create policy "Users can view versions of their prompts" on public.prompt_versions
  for select to authenticated using (
    exists (select 1 from public.prompts p where p.id = prompt_id and p.user_id = auth.uid())
  );

-- 버전 행은 트리거로만 생성되므로 authenticated 사용자에게 직접 insert/update/delete 권한을 주지 않는다.
grant select, insert, update, delete on public.prompts to authenticated;
grant select on public.prompt_versions to authenticated;
grant execute on function public.increment_prompt_usage(uuid) to authenticated;
