-- Closet sharing levels: the owner chooses "view" (see only) or "edit" (full manage) per person.
-- Existing grants stay "edit". Read policies use can_view(); write policies keep can_manage() (edit only).

alter table public.closet_managers add column if not exists access text not null default 'edit';
alter table public.closet_managers drop constraint if exists closet_managers_access_check;
alter table public.closet_managers add constraint closet_managers_access_check check (access in ('view', 'edit'));

-- The owner can switch someone between view and edit.
drop policy if exists closet_managers_update on public.closet_managers;
create policy closet_managers_update on public.closet_managers for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Edit access (unchanged meaning: you, or someone who gave you edit access).
create or replace function public.can_manage(person uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select person = auth.uid()
      or exists (select 1 from public.closet_managers
                 where owner_id = person and manager_id = auth.uid() and access = 'edit');
$$;

-- View access: you, or anyone you've shared your closet with (view or edit).
create or replace function public.can_view(person uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select person = auth.uid()
      or exists (select 1 from public.closet_managers where owner_id = person and manager_id = auth.uid());
$$;

create or replace function public.can_view_folder(folder text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return public.can_view(folder::uuid);
exception when invalid_text_representation then
  return false;
end $$;

-- Items
drop policy if exists items_select on public.items;
create policy items_select on public.items for select to authenticated
  using (public.can_view(owner_id) or public.in_shared_outfit(id));

-- Outfits
drop policy if exists outfits_select on public.outfits;
create policy outfits_select on public.outfits for select to authenticated
  using (public.can_view(owner_id) or shared);

drop policy if exists outfit_items_select on public.outfit_items;
create policy outfit_items_select on public.outfit_items for select to authenticated using (
  exists (select 1 from public.outfits o where o.id = outfit_id and (public.can_view(o.owner_id) or o.shared))
);

-- Wear history (shows "last worn" on items)
drop policy if exists wear_logs_select on public.wear_logs;
create policy wear_logs_select on public.wear_logs for select to authenticated using (public.can_view(owner_id));

-- Photos
drop policy if exists "photos: read own" on storage.objects;
create policy "photos: read own" on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe-photos' and public.can_view_folder((storage.foldername(name))[1]));
