create extension if not exists pgcrypto;

create table if not exists public.gift_pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  template_id text not null check (
    template_id in (
      'birthday', 'love', 'friendship', 'letter',
      'story', 'graduation', 'surprise', 'festival'
    )
  ),
  template_version integer not null default 1 check (template_version > 0),
  title text not null check (char_length(title) between 1 and 48),
  slug text unique,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'unpublished', 'deleted')),
  visibility text not null default 'link'
    check (visibility in ('link', 'password', 'scheduled')),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  scheduled_at timestamptz,
  deleted_at timestamptz,
  check ((status = 'deleted') = (deleted_at is not null))
);

create index if not exists gift_pages_owner_updated_idx
  on public.gift_pages (owner_id, updated_at desc)
  where deleted_at is null;
create index if not exists gift_pages_active_slug_idx
  on public.gift_pages (slug)
  where slug is not null and deleted_at is null;

create table if not exists public.gift_page_contents (
  id uuid primary key default gen_random_uuid(),
  gift_page_id uuid not null unique
    references public.gift_pages (id) on delete cascade,
  content_json jsonb not null
    check (jsonb_typeof(content_json) = 'object')
    check (content_json ?& array['recipient', 'sender', 'title', 'message'])
    check (jsonb_typeof(content_json->'photoIds') = 'array')
    check (jsonb_array_length(content_json->'photoIds') <= 30),
  schema_version integer not null default 1 check (schema_version > 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.published_pages (
  id uuid primary key default gen_random_uuid(),
  gift_page_id uuid not null
    references public.gift_pages (id) on delete cascade,
  slug text not null unique,
  snapshot_json jsonb not null
    check (jsonb_typeof(snapshot_json) = 'object'),
  published_version integer not null check (published_version > 0),
  published_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists published_pages_active_slug_idx
  on public.published_pages (slug)
  where revoked_at is null;
create index if not exists published_pages_gift_active_idx
  on public.published_pages (gift_page_id, published_at desc)
  where revoked_at is null;
create index if not exists published_pages_active_snapshot_gin_idx
  on public.published_pages using gin (snapshot_json jsonb_path_ops)
  where revoked_at is null;

create table if not exists public.gift_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  gift_page_id uuid not null
    references public.gift_pages (id) on delete cascade,
  original_name text not null check (char_length(original_name) <= 180),
  storage_key text not null unique,
  mime_type text not null check (mime_type = 'image/webp'),
  file_size integer not null check (file_size between 1 and 10485760),
  width integer not null check (width between 1 and 2400),
  height integer not null check (height between 1 and 2400),
  created_at timestamptz not null default now()
);
create index if not exists gift_assets_owner_gift_idx
  on public.gift_assets (owner_id, gift_page_id);

create or replace function public.validate_gift_asset_owner_and_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  gift_owner uuid;
  existing_assets integer;
begin
  select owner_id into gift_owner
    from public.gift_pages
    where id = new.gift_page_id and deleted_at is null
    for update;
  if not found or gift_owner <> new.owner_id then
    raise exception 'asset owner does not own this gift' using errcode = '42501';
  end if;

  select count(*) into existing_assets
    from public.gift_assets
    where gift_page_id = new.gift_page_id;
  if existing_assets >= 10 then
    raise exception 'photo limit reached' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists gift_assets_owner_and_limit on public.gift_assets;
create trigger gift_assets_owner_and_limit
  before insert on public.gift_assets
  for each row execute function public.validate_gift_asset_owner_and_limit();

create table if not exists public.page_access (
  id uuid primary key default gen_random_uuid(),
  gift_page_id uuid not null unique
    references public.gift_pages (id) on delete cascade,
  access_type text not null default 'link'
    check (access_type in ('link', 'password', 'scheduled')),
  password_hash text,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (access_type = 'password' and password_hash is not null)
    or (access_type <> 'password' and password_hash is null)
  )
);

alter table public.gift_pages enable row level security;
alter table public.gift_page_contents enable row level security;
alter table public.published_pages enable row level security;
alter table public.gift_assets enable row level security;
alter table public.page_access enable row level security;

drop policy if exists "owners manage their gift pages" on public.gift_pages;
create policy "owners manage their gift pages"
  on public.gift_pages for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "owners manage their gift content" on public.gift_page_contents;
create policy "owners manage their gift content"
  on public.gift_page_contents for all to authenticated
  using (exists (
    select 1 from public.gift_pages p
    where p.id = gift_page_id and p.owner_id = auth.uid() and p.deleted_at is null
  ))
  with check (exists (
    select 1 from public.gift_pages p
    where p.id = gift_page_id and p.owner_id = auth.uid() and p.deleted_at is null
  ));
drop policy if exists "published gifts are publicly readable while active"
  on public.published_pages;
drop policy if exists "owners manage their publications" on public.published_pages;
create policy "owners manage their publications"
  on public.published_pages for all to authenticated
  using (exists (
    select 1 from public.gift_pages p
    where p.id = gift_page_id and p.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.gift_pages p
    where p.id = gift_page_id and p.owner_id = auth.uid()
  ));
drop policy if exists "owners manage their gift assets" on public.gift_assets;
create policy "owners manage their gift assets"
  on public.gift_assets for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and exists (
    select 1 from public.gift_pages p
    where p.id = gift_page_id and p.owner_id = auth.uid() and p.deleted_at is null
  ));
drop policy if exists "owners manage page access" on public.page_access;
create policy "owners manage page access"
  on public.page_access for all to authenticated
  using (exists (
    select 1 from public.gift_pages p
    where p.id = gift_page_id and p.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.gift_pages p
    where p.id = gift_page_id and p.owner_id = auth.uid()
  ));

create or replace function public.save_gift_draft(
  p_owner_id uuid,
  p_gift_page_id uuid,
  p_content_json jsonb,
  p_expected_version integer
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  updated_page public.gift_pages%rowtype;
begin
  if jsonb_typeof(p_content_json) <> 'object'
     or not (p_content_json ?& array['recipient', 'sender', 'title', 'message', 'photoIds']) then
    raise exception 'invalid gift content' using errcode = '22023';
  end if;

  update public.gift_pages
    set title = coalesce(nullif(left(p_content_json->>'title', 48), ''), title),
        version = version + 1,
        updated_at = now(),
        status = case when status = 'published' then status else 'draft' end
    where id = p_gift_page_id
      and owner_id = p_owner_id
      and deleted_at is null
      and version = p_expected_version
    returning * into updated_page;

  if not found then return null; end if;

  if exists (
    select 1
      from jsonb_array_elements_text(p_content_json->'photoIds') requested(asset_id)
      where not exists (
        select 1 from public.gift_assets a
        where a.id = requested.asset_id::uuid
          and a.owner_id = p_owner_id
          and a.gift_page_id = p_gift_page_id
      )
  ) then
    raise exception 'gift contains an unowned asset' using errcode = '42501';
  end if;

  insert into public.gift_page_contents (gift_page_id, content_json, schema_version, updated_at)
    values (p_gift_page_id, p_content_json, 1, now())
    on conflict (gift_page_id) do update
      set content_json = excluded.content_json,
          schema_version = excluded.schema_version,
          updated_at = excluded.updated_at;

  return jsonb_build_object(
    'gift_page', to_jsonb(updated_page),
    'content_json', p_content_json
  );
end;
$$;

create or replace function public.publish_gift_page(
  p_owner_id uuid,
  p_gift_page_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  gift public.gift_pages%rowtype;
  content jsonb;
  share_slug text;
  page public.published_pages%rowtype;
  snapshot jsonb;
begin
  select * into gift from public.gift_pages
    where id = p_gift_page_id and owner_id = p_owner_id and deleted_at is null
    for update;
  if not found then raise exception 'gift not found' using errcode = 'P0002'; end if;

  select content_json into content from public.gift_page_contents
    where gift_page_id = gift.id;
  if content is null
     or coalesce(trim(content->>'recipient'), '') = ''
     or coalesce(trim(content->>'title'), '') = ''
     or coalesce(trim(content->>'message'), '') = '' then
    raise exception 'gift is incomplete' using errcode = '22023';
  end if;

  if exists (
    select 1
      from jsonb_array_elements_text(content->'photoIds') requested(asset_id)
      where not exists (
        select 1 from public.gift_assets a
        where a.id = requested.asset_id::uuid
          and a.owner_id = p_owner_id and a.gift_page_id = gift.id
      )
  ) then
    raise exception 'gift contains an unavailable asset' using errcode = '42501';
  end if;

  update public.published_pages set revoked_at = now()
    where gift_page_id = gift.id and revoked_at is null;
  share_slug := encode(gen_random_bytes(20), 'hex');
  snapshot := jsonb_build_object(
    'schemaVersion', 1,
    'gift', content || jsonb_build_object(
      'templateId', gift.template_id,
      'title', gift.title,
      'photoIds', coalesce(content->'photoIds', '[]'::jsonb)
    )
  );
  insert into public.published_pages (
    gift_page_id, slug, snapshot_json, published_version, published_at
  ) values (gift.id, share_slug, snapshot, gift.version, now())
  returning * into page;

  update public.gift_pages set status = 'published', slug = share_slug,
      published_at = page.published_at, updated_at = now()
    where id = gift.id;
  return to_jsonb(page);
end;
$$;

create or replace function public.unpublish_gift_page(
  p_owner_id uuid,
  p_gift_page_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected integer;
begin
  update public.published_pages pp set revoked_at = now()
    from public.gift_pages gp
    where pp.gift_page_id = p_gift_page_id and pp.revoked_at is null
      and gp.id = pp.gift_page_id and gp.owner_id = p_owner_id;
  get diagnostics affected = row_count;
  if affected = 0 then return false; end if;
  update public.gift_pages set status = 'unpublished', slug = null, updated_at = now()
    where id = p_gift_page_id and owner_id = p_owner_id and deleted_at is null;
  return true;
end;
$$;

create or replace function public.delete_gift_page(
  p_owner_id uuid,
  p_gift_page_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  affected integer;
begin
  update public.gift_pages set status = 'deleted', deleted_at = now(), updated_at = now(),
      slug = null
    where id = p_gift_page_id and owner_id = p_owner_id and deleted_at is null;
  get diagnostics affected = row_count;
  if affected = 0 then return false; end if;
  update public.published_pages set revoked_at = now()
    where gift_page_id = p_gift_page_id and revoked_at is null;
  return true;
end;
$$;

revoke all on function public.save_gift_draft(uuid, uuid, jsonb, integer) from public, anon, authenticated;
revoke all on function public.publish_gift_page(uuid, uuid) from public, anon, authenticated;
revoke all on function public.unpublish_gift_page(uuid, uuid) from public, anon, authenticated;
revoke all on function public.delete_gift_page(uuid, uuid) from public, anon, authenticated;
grant execute on function public.save_gift_draft(uuid, uuid, jsonb, integer) to service_role;
grant execute on function public.publish_gift_page(uuid, uuid) to service_role;
grant execute on function public.unpublish_gift_page(uuid, uuid) to service_role;
grant execute on function public.delete_gift_page(uuid, uuid) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gift-assets', 'gift-assets', false, 10485760, array['image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['image/webp'];

drop policy if exists "gift assets are private by default" on storage.objects;
create policy "gift assets are private by default"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'gift-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "owners can upload their gift assets" on storage.objects;
create policy "owners can upload their gift assets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'gift-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "owners can delete their gift assets" on storage.objects;
create policy "owners can delete their gift assets"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'gift-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
