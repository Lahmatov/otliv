-- «Отлив»: начальная схема. Профили семьи, облачная коллекция находок, счётчики ИИ-квоты, приватное хранилище фото.
-- Подробности — docs/BACKEND.md.

-- ───────────────────────────── profiles ─────────────────────────────
-- Один аккаунт = одна семья (взрослый). Согласие родителя фиксируется при создании профиля.
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  child_nickname    text check (child_nickname is null or char_length(child_nickname) <= 24),
  parent_consent_at timestamptz not null,
  consent_version   text not null check (char_length(consent_version) between 1 and 32),
  locale            text check (locale in ('ru', 'en', 'pt')),
  created_at        timestamptz not null default now()
);

-- ───────────────────────────── catches ─────────────────────────────
-- Находки. id генерирует клиент (офлайн-первый: карточка создаётся до синхронизации).
-- Координаты намеренно грубые (2 знака ≈ 1 км) — точное место ребёнка не храним.
-- Удаление на клиенте — мягкое (deleted = true), чтобы оно доехало до других устройств при синхронизации.
create table public.catches (
  id            text primary key check (char_length(id) between 1 and 64),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  species_key   text not null check (char_length(species_key) between 1 and 200),
  species       jsonb not null check (jsonb_typeof(species) = 'object' and pg_column_size(species) <= 65536),
  place         text check (place in ('beach', 'nature', 'city', 'zoo')),
  caught_at     timestamptz not null,
  beach_name    text check (beach_name is null or char_length(beach_name) <= 120),
  lat           numeric(5, 2) check (lat is null or lat between -90 and 90),
  lon           numeric(6, 2) check (lon is null or lon between -180 and 180),
  nickname      text check (nickname is null or char_length(nickname) <= 24),
  identified_by text check (identified_by in ('claude', 'manual')),
  confidence    real check (confidence is null or confidence between 0 and 1),
  photo_path    text check (photo_path is null or char_length(photo_path) <= 300),
  sticker_path  text check (sticker_path is null or char_length(sticker_path) <= 300),
  model_path    text check (model_path is null or char_length(model_path) <= 300),
  size_cm       jsonb check (size_cm is null or pg_column_size(size_cm) <= 4096),
  updated_at    timestamptz not null default now(),
  deleted       boolean not null default false
);

-- Инкрементальная синхронизация: «мои записи, изменённые после T».
create index catches_user_updated_idx on public.catches (user_id, updated_at);

-- updated_at при UPDATE всегда ставит сервер (now()), даже если клиент прислал своё значение:
-- единые серверные часы → курсор синхронизации «updated_at > последний виденный» не теряет изменения
-- из-за расхождения часов устройств. При INSERT берётся присланное значение или now() по умолчанию.
create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger catches_set_updated_at
  before update on public.catches
  for each row execute function public.set_updated_at();

-- ───────────────────────────── ai_usage ─────────────────────────────
-- Дневные счётчики запросов к Claude через сервер. Пишет только consume_ai_quota (security definer) / service role.
create table public.ai_usage (
  user_id        uuid not null references auth.users (id) on delete cascade,
  day            date not null,
  identify_count int not null default 0,
  ask_count      int not null default 0,
  primary key (user_id, day)
);

-- ───────────────────────────── RLS ─────────────────────────────
alter table public.profiles enable row level security;
alter table public.catches  enable row level security;
alter table public.ai_usage enable row level security;

create policy "profiles: select own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles: insert own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: delete own" on public.profiles for delete to authenticated using (id = (select auth.uid()));

create policy "catches: select own" on public.catches for select to authenticated using (user_id = (select auth.uid()));
create policy "catches: insert own" on public.catches for insert to authenticated with check (user_id = (select auth.uid()));
create policy "catches: update own" on public.catches for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "catches: delete own" on public.catches for delete to authenticated using (user_id = (select auth.uid()));

-- ai_usage: клиент может только читать свои счётчики; записи — без политик (и без грантов) → запрещены.
create policy "ai_usage: select own" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.profiles, public.catches, public.ai_usage from anon;
revoke insert, update, delete, truncate on public.ai_usage from authenticated;

-- ───────────────────────────── квота ИИ ─────────────────────────────
-- Атомарно увеличивает сегодняшний (UTC) счётчик текущего пользователя.
-- Возвращает false, если лимит уже исчерпан (счётчик тогда не растёт) или пользователь не вошёл.
create function public.consume_ai_quota(kind text, daily_limit int) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  is_id boolean;
begin
  if uid is null or daily_limit is null or daily_limit < 1 then
    return false;
  end if;
  if kind = 'identify' then
    is_id := true;
  elsif kind = 'ask' then
    is_id := false;
  else
    raise exception 'consume_ai_quota: unknown kind %', kind using errcode = '22023';
  end if;

  insert into public.ai_usage as u (user_id, day, identify_count, ask_count)
  values (uid, today, case when is_id then 1 else 0 end, case when is_id then 0 else 1 end)
  on conflict (user_id, day) do update
    set identify_count = u.identify_count + case when is_id then 1 else 0 end,
        ask_count      = u.ask_count      + case when is_id then 0 else 1 end
    where case when is_id then u.identify_count else u.ask_count end < daily_limit;

  -- FOUND = false, если ON CONFLICT … WHERE не пропустил обновление (лимит исчерпан).
  return found;
end;
$$;

revoke all on function public.consume_ai_quota(text, int) from public, anon;
grant execute on function public.consume_ai_quota(text, int) to authenticated, service_role;

-- ───────────────────────────── Storage ─────────────────────────────
-- Приватный бакет: фото, стикеры и 3D-модели находок. Пути: `${uid}/${catchId}.jpg`, `${uid}/${catchId}_sticker.png`,
-- `${uid}/${catchId}.usdz` | `.ply`. Первый сегмент пути обязан совпадать с auth.uid().
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catches', 'catches', false, 10485760,
  array['image/jpeg', 'image/png', 'model/vnd.usdz+zip', 'application/octet-stream']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "catches bucket: read own" on storage.objects for select to authenticated
  using (bucket_id = 'catches' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "catches bucket: insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'catches' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "catches bucket: update own" on storage.objects for update to authenticated
  using (bucket_id = 'catches' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'catches' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "catches bucket: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'catches' and (storage.foldername(name))[1] = (select auth.uid())::text);
